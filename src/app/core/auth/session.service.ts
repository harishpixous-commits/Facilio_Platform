import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { API_BASE_URL, readApiToken, writeApiToken } from '../api/api.config';

/** Signed-in user, as returned by POST /auth/login and GET /auth/me (PascalCase JSON). */
export interface SessionProfile {
  Id: string;
  OrgId: string;
  Email: string;
  FullName: string;
  Title?: string | null;
  Phone?: string | null;
  Status: string;
  Roles: string[];
  Permissions: string[];
  BuildingIds: string[];
}

interface LoginResponse {
  AccessToken: string;
  RefreshToken: string;
  AccessTokenExpiresAt: string;
  RefreshTokenExpiresAt: string;
  Profile: SessionProfile;
}

const REFRESH_KEY = 'facilio.api.refresh';
const PROFILE_KEY = 'facilio.api.profile';

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string | null): void {
  try { value ? localStorage.setItem(key, value) : localStorage.removeItem(key); } catch { /* private mode */ }
}

/**
 * The console session: sign in, keep the 15-minute access token fresh with the
 * 14-day refresh token, sign out. Tokens live in localStorage so a reload keeps
 * the user signed in; the API validates every call.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly router = inject(Router);

  private readonly profileState = signal<SessionProfile | null>(this.storedProfile());
  readonly profile = this.profileState.asReadonly();
  readonly signedIn = computed(() => this.profileState() !== null && !!readApiToken());
  readonly displayName = computed(() => this.profileState()?.FullName ?? '');
  readonly primaryRole = computed(() => this.profileState()?.Roles?.[0] ?? '');

  private refreshing: Observable<string> | null = null;

  login(email: string, password: string, rememberMe: boolean): Observable<SessionProfile> {
    return this.http.post<LoginResponse>(`${this.base}/auth/login`, {
      Email: email.trim(), Password: password, RememberMe: rememberMe, Device: navigator.userAgent.slice(0, 120)
    }).pipe(tap(response => this.store(response)), map(response => response.Profile));
  }

  /** One refresh at a time; concurrent 401s wait for the same call. */
  refresh(): Observable<string> {
    const token = read(REFRESH_KEY);
    if (!token) return throwError(() => new Error('no refresh token'));
    this.refreshing ??= this.http.post<LoginResponse>(`${this.base}/auth/refresh`, { RefreshToken: token }).pipe(
      tap(response => this.store(response)),
      map(response => response.AccessToken),
      finalize(() => (this.refreshing = null)),
      shareReplay(1)
    );
    return this.refreshing;
  }

  /** Reloads roles and permissions (after an admin changes them). */
  reloadProfile(): Observable<SessionProfile> {
    return this.http.get<SessionProfile>(`${this.base}/auth/me`).pipe(tap(profile => {
      write(PROFILE_KEY, JSON.stringify(profile));
      this.profileState.set(profile);
    }));
  }

  /** True when the user holds the permission key (e.g. maintenance.edit). "settings_*.view" matches any settings area. */
  can(key: string): boolean {
    const permissions = this.profileState()?.Permissions ?? [];
    if (key.includes('*')) {
      const [prefix, suffix] = key.split('*');
      return permissions.some(p => p.startsWith(prefix) && p.endsWith(suffix));
    }
    return permissions.includes(key);
  }

  /** True when the user holds at least one of the keys (no keys: allowed). */
  canAny(keys: string | string[] | undefined | null): boolean {
    if (!keys || (Array.isArray(keys) && keys.length === 0)) return true;
    return (Array.isArray(keys) ? keys : [keys]).some(key => this.can(key));
  }

  logout(redirect = true): void {
    const refresh = read(REFRESH_KEY);
    if (refresh) {
      // Revoke the refresh token server-side so it cannot be reused (bug B-011).
      this.http.post(`${this.base}/auth/logout`, { RefreshToken: refresh }).subscribe({ error: () => {} });
    }
    // The offline copy of My work belongs to this person only (owner question 16).
    const userId = this.profileState()?.Id;
    if (userId) { try { localStorage.removeItem('facilio.mywork.' + userId); } catch { /* storage blocked */ } }
    writeApiToken(null);
    write(REFRESH_KEY, null);
    write(PROFILE_KEY, null);
    this.profileState.set(null);
    if (redirect) void this.router.navigate(['/login']);
  }

  private store(response: LoginResponse): void {
    writeApiToken(response.AccessToken);
    write(REFRESH_KEY, response.RefreshToken);
    write(PROFILE_KEY, JSON.stringify(response.Profile));
    this.profileState.set(response.Profile);
  }

  private storedProfile(): SessionProfile | null {
    try {
      const raw = read(PROFILE_KEY);
      return raw && readApiToken() ? (JSON.parse(raw) as SessionProfile) : null;
    } catch {
      return null;
    }
  }
}

/** Console routes need a signed-in user; otherwise go to /login and come back after. */
export const sessionGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionService);
  if (session.signedIn()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { next: state.url } });
};

/**
 * Console pages declare `data: { permission: 'module.view' }` (or a list: any
 * one is enough). Without it the user is sent to the no-access page, so a
 * typed URL never shows a screen whose data the API would refuse.
 */
export const permissionGuard: CanActivateFn = route => {
  const needed = route.data?.['permission'] as string | string[] | undefined;
  if (inject(SessionService).canAny(needed)) return true;
  return inject(Router).createUrlTree(['/app/no-access']);
};

/**
 * On a 401 from the API, refresh the access token once and retry the call.
 * If the refresh fails the session is over: sign out and go to /login.
 */
export const apiRefreshInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/') || /\/auth\/(login|refresh)$/.test(request.url)) return next(request);
  const session = inject(SessionService);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !read(REFRESH_KEY)) return throwError(() => error);
      return session.refresh().pipe(
        catchError(refreshError => {
          // Only a refusal ends the session. A network failure (offline: status 0,
          // or 504 from the service worker) keeps it, so a technician who loses signal is not signed out (B-055).
          if (!(refreshError instanceof HttpErrorResponse) || (refreshError.status !== 0 && refreshError.status !== 504)) session.logout();
          return throwError(() => refreshError);
        }),
        switchMap(token => next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })))
      );
    })
  );
};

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

  /** True when the user holds the permission key (e.g. maintenance.edit). */
  can(key: string): boolean {
    return this.profileState()?.Permissions?.includes(key) ?? false;
  }

  logout(redirect = true): void {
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
          session.logout();
          return throwError(() => refreshError);
        }),
        switchMap(token => next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })))
      );
    })
  );
};

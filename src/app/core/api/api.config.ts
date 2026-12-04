import { HttpInterceptorFn } from '@angular/common/http';
import { InjectionToken } from '@angular/core';

/**
 * Base URL of the Facilio REST API. The API hosts the Angular build in
 * production, so it is same-origin; `ng serve` forwards /api to
 * http://127.0.0.1:5143 through proxy.conf.json.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => '/api/v1'
});

/** Where the console keeps its API access token (shared with the demo admin pages). */
export const API_TOKEN_KEY = 'facilio.api.token';

export function readApiToken(): string | null {
  try {
    return localStorage.getItem(API_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function writeApiToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(API_TOKEN_KEY, token);
    else localStorage.removeItem(API_TOKEN_KEY);
  } catch {
    /* storage unavailable (private mode) */
  }
}

/** Adds the console's bearer token to API calls that do not carry one already. */
export const apiAuthInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/') || request.headers.has('Authorization')) return next(request);
  const token = readApiToken();
  return next(token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request);
};

/** Reads `{ code, message }` (or the PascalCase variant) from an API error body. */
export function apiErrorMessage(error: unknown, fallback = 'Something went wrong. Try again.'): string {
  const response = error as { status?: number; error?: Record<string, unknown> | string | null };
  const body = response?.error;
  if (body && typeof body === 'object') {
    const message = (body['message'] ?? body['Message']) as string | undefined;
    if (message) return message;
  }
  if (response?.status === 0) return 'The Facilio API is not reachable. Check that it is running.';
  return fallback;
}

export function apiFieldErrors(error: unknown): Record<string, string> {
  const body = (error as { error?: Record<string, unknown> | null })?.error;
  if (!body || typeof body !== 'object') return {};
  return ((body['fieldErrors'] ?? body['FieldErrors']) as Record<string, string> | undefined) ?? {};
}

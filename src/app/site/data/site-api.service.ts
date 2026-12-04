import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, tap, throwError } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';
import {
  SiteAssistantReply,
  SiteConfig,
  SitePage,
  SiteSubmission,
  SiteSubmissionResult
} from './site.models';

/** The JSON block the API writes into index.html for the first page (SitePrerender.StateElementId). */
interface SiteState {
  path: string;
  page: SitePage | null;
  config: SiteConfig;
}

/** Result of a page lookup: the page, a 404, or an error the page can retry. */
export type PageLoad =
  | { kind: 'page'; page: SitePage }
  | { kind: 'missing'; path: string }
  | { kind: 'error'; path: string; message: string };

/**
 * Public website data. The first page arrives inside index.html (written by
 * the API), so the first render needs no request; later navigations fetch
 * /api/v1/site/pages and keep recent pages in memory.
 */
@Injectable({ providedIn: 'root' })
export class SiteApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly document = inject(DOCUMENT);

  private state: SiteState | null = this.readState();
  private config$?: Observable<SiteConfig>;
  private readonly pages = new Map<string, SitePage>();
  private static readonly MAX_CACHED = 24;

  config(): Observable<SiteConfig> {
    if (!this.config$) {
      const initial = this.state?.config;
      this.config$ = (initial ? of(initial) : this.http.get<SiteConfig>(`${this.base}/site/config`)).pipe(
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }
    return this.config$;
  }

  page(path: string): Observable<PageLoad> {
    const key = normalizePath(path);
    const state = this.state;
    if (state && normalizePath(state.path) === key) {
      // Only the very first navigation may use the embedded copy.
      this.state = { ...state, path: '\u0000' };
      return of(state.page ? { kind: 'page', page: state.page } : { kind: 'missing', path: key });
    }

    const cached = this.pages.get(key);
    if (cached) return of({ kind: 'page', page: cached });

    return this.http
      .get<SitePage>(`${this.base}/site/pages`, { params: new HttpParams().set('path', key) })
      .pipe(
        tap(page => this.remember(key, page)),
        map(page => ({ kind: 'page', page }) as PageLoad),
        catchError((error: HttpErrorResponse) =>
          of<PageLoad>(
            error.status === 404
              ? { kind: 'missing', path: key }
              : {
                  kind: 'error',
                  path: key,
                  message:
                    error.status === 0
                      ? 'The page could not load. Check your connection and try again.'
                      : 'The page could not load right now. Try again in a moment.'
                }
          )
        )
      );
  }

  submit(form: SiteSubmission): Observable<SiteSubmissionResult> {
    return this.http.post<SiteSubmissionResult>(`${this.base}/site/submissions`, form);
  }

  ask(question: string): Observable<SiteAssistantReply> {
    return this.http
      .post<SiteAssistantReply>(`${this.base}/site/assistant`, { question })
      .pipe(catchError(error => throwError(() => error)));
  }

  private remember(key: string, page: SitePage) {
    if (this.pages.size >= SiteApiService.MAX_CACHED) {
      const oldest = this.pages.keys().next().value;
      if (oldest !== undefined) this.pages.delete(oldest);
    }
    this.pages.set(key, page);
  }

  private readState(): SiteState | null {
    const element = this.document.getElementById('site-state');
    if (!element?.textContent) return null;
    try {
      return JSON.parse(element.textContent) as SiteState;
    } catch {
      return null;
    } finally {
      element.remove();
    }
  }
}

/** "/Product/CMMS-Software/?x#y" → "/product/cmms-software" (matches SitePaths.Normalize). */
export function normalizePath(path: string): string {
  let value = (path || '/').split(/[?#]/)[0];
  try {
    value = decodeURIComponent(value);
  } catch {
    /* keep as typed */
  }
  value = value.toLowerCase().replace(/\/index\.html$/, '').replace(/\/+$/, '');
  return value.startsWith('/') ? value || '/' : `/${value}`;
}

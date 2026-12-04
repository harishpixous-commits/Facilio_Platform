import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_BASE_URL, writeApiToken } from '../../core/api/api.config';
import {
  SiteConfig,
  SiteMediaItem,
  SiteNavItem,
  SitePageAdmin,
  SitePageSummary,
  SitePageUpdate,
  SiteSettings,
  SiteSubmissionPage,
  SiteSubmissionStatus
} from './site.models';

export interface SubmissionQuery {
  kind?: string;
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

/** Settings > Site content: the /api/v1/site/admin endpoints (settings_site.* permissions). */
@Injectable({ providedIn: 'root' })
export class SiteAdminService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly admin = `${this.base}/site/admin`;

  /** Signs in to the API (the console's other screens still run on sample data). */
  login(email: string, password: string): Observable<void> {
    return this.http
      .post<Record<string, unknown>>(`${this.base}/auth/login`, { email, password })
      .pipe(
        map(response => {
          const token = (response['accessToken'] ?? response['AccessToken']) as string | undefined;
          if (!token) throw new Error('The API did not return an access token.');
          writeApiToken(token);
        })
      );
  }

  signOut() {
    writeApiToken(null);
  }

  pages(): Observable<SitePageSummary[]> {
    return this.http.get<SitePageSummary[]>(`${this.admin}/pages`);
  }

  page(id: string): Observable<SitePageAdmin> {
    return this.http.get<SitePageAdmin>(`${this.admin}/pages/${id}`);
  }

  updatePage(id: string, update: SitePageUpdate): Observable<SitePageAdmin> {
    return this.http.put<SitePageAdmin>(`${this.admin}/pages/${id}`, update);
  }

  restorePage(id: string): Observable<SitePageAdmin> {
    return this.http.post<SitePageAdmin>(`${this.admin}/pages/${id}/restore`, {});
  }

  config(): Observable<SiteConfig> {
    return this.http.get<SiteConfig>(`${this.admin}/config`);
  }

  saveSettings(settings: SiteSettings): Observable<SiteConfig> {
    return this.http.put<SiteConfig>(`${this.admin}/settings`, settings);
  }

  saveNavigation(navigation: SiteNavItem[]): Observable<SiteConfig> {
    return this.http.put<SiteConfig>(`${this.admin}/navigation`, navigation);
  }

  media(): Observable<SiteMediaItem[]> {
    return this.http.get<SiteMediaItem[]>(`${this.admin}/media`);
  }

  submissions(query: SubmissionQuery): Observable<SiteSubmissionPage> {
    return this.http.get<SiteSubmissionPage>(`${this.admin}/submissions`, { params: this.params(query) });
  }

  setSubmissionStatus(id: string, status: SiteSubmissionStatus): Observable<unknown> {
    return this.http.post(`${this.admin}/submissions/${id}/status`, { status });
  }

  exportSubmissions(query: SubmissionQuery): Observable<Blob> {
    return this.http.get(`${this.admin}/submissions/export`, { params: this.params(query), responseType: 'blob' });
  }

  private params(query: SubmissionQuery): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    }
    return params;
  }
}

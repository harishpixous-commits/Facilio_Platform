import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export interface ReportRow { [key: string]: string | number | null; }

export interface ReportResult {
  Type: string;
  Title: string;
  Columns: ReportColumn[];
  Rows: ReportRow[];
  Total: number;
  Filters: Record<string, string>;
}

export interface ReportColumn {
  Key: string;
  Label: string;
  Type: 'text' | 'number' | 'currency' | 'date' | 'status';
  Align?: 'left' | 'right' | 'center';
}

export interface SavedReport {
  Id: string;
  Name: string;
  Type: string;
  FiltersJson: string;
  CreatedAt: string;
  CreatedByName: string | null;
}

export interface ExportItem {
  Id: string;
  Type: string;
  Format: string;
  Status: string;
  FileName: string | null;
  DownloadUrl: string | null;
  CreatedAt: string;
  CompletedAt: string | null;
  Error: string | null;
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

export const REPORT_TYPES = [
  { value: 'rooms', label: 'Spaces & Rooms' },
  { value: 'buildings', label: 'Buildings' },
  { value: 'companies', label: 'Companies' },
  { value: 'leads', label: 'Leads' },
  { value: 'payments', label: 'Payments' },
  { value: 'quotations', label: 'Quotations' },
];

@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  run(type: string, filters: Record<string, string> = {}): Observable<ReportResult> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filters)) if (v) params = params.set(k, v);
    return this.http.get<ReportResult>(`${this.base}/reports/${type}`, { params });
  }

  exportInline(type: string, format: string, filters: Record<string, string> = {}): Observable<Blob> {
    let params = new HttpParams().set('format', format);
    for (const [k, v] of Object.entries(filters)) if (v) params = params.set(k, v);
    return this.http.get(`${this.base}/reports/${type}/export`, { params, responseType: 'blob' });
  }

  startExport(body: { Type: string; Format: string; Filters?: Record<string, string> }): Observable<ExportItem> {
    return this.http.post<ExportItem>(`${this.base}/reports/exports`, body);
  }

  listExports(page = 1): Observable<Paged<ExportItem>> {
    return this.http.get<Paged<ExportItem>>(`${this.base}/reports/exports`, { params: new HttpParams().set('page', page) });
  }

  getExport(id: string): Observable<ExportItem> {
    return this.http.get<ExportItem>(`${this.base}/reports/exports/${id}`);
  }

  saved(page = 1): Observable<Paged<SavedReport>> {
    return this.http.get<Paged<SavedReport>>(`${this.base}/reports/saved`, { params: new HttpParams().set('page', page) });
  }

  saveReport(body: { Name: string; Type: string; FiltersJson: string }): Observable<SavedReport> {
    return this.http.post<SavedReport>(`${this.base}/reports/saved`, body);
  }
}

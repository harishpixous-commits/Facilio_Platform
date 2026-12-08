import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';
import type { Paged } from '../maintenance/work-orders.api';

// Shapes of /api/v1/reports/exports (backend ReportService, ExportJobView, V054).

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';
export type ExportStatus = 'queued' | 'running' | 'done' | 'failed' | 'expired';
export type ReportType = 'rooms' | 'buildings' | 'companies' | 'leads' | 'payments' | 'quotations';

export interface ExportJob {
  Id: string;
  ReportType: ReportType;
  Format: ExportFormat;
  Status: ExportStatus;
  RowCount: number | null;
  Error: string | null;
  CreatedAt: string;
  FinishedAt: string | null;
  ExpiresAt: string | null;
  FileName: string | null;
  DownloadUrl: string | null;
}

export interface ExportRequest {
  ReportType: ReportType;
  Format: ExportFormat;
  Filters: Record<string, string>;
}

/** Report types with the status values each one can be filtered by (from the table check constraints). */
export const REPORTS: { key: ReportType; label: string; statusLabel: string; statuses: string[]; byBuilding: boolean }[] = [
  { key: 'rooms', label: 'Rooms', statusLabel: 'Status', statuses: ['available', 'occupied', 'reserved', 'maintenance', 'blocked'], byBuilding: true },
  { key: 'buildings', label: 'Buildings', statusLabel: 'Status', statuses: ['active', 'inactive', 'under_renovation'], byBuilding: true },
  { key: 'companies', label: 'Companies', statusLabel: 'Status', statuses: ['prospect', 'active', 'inactive'], byBuilding: false },
  { key: 'leads', label: 'Leads', statusLabel: 'Stage', statuses: ['new', 'contacted', 'qualified', 'requirement_received', 'quotation_sent', 'negotiation', 'won', 'lost'], byBuilding: false },
  { key: 'payments', label: 'Payments', statusLabel: 'Status', statuses: ['paid', 'pending', 'partial', 'overdue', 'failed'], byBuilding: false },
  { key: 'quotations', label: 'Quotations', statusLabel: 'Status', statuses: ['requested', 'draft', 'sent', 'viewed', 'negotiation', 'ready', 'accepted', 'rejected', 'expired'], byBuilding: false }
];

export const FORMATS: { key: ExportFormat; label: string }[] = [
  { key: 'xlsx', label: 'Excel' }, { key: 'csv', label: 'CSV' }, { key: 'pdf', label: 'PDF' }
];

export const EXPORT_STATUS: Record<ExportStatus, { label: string; tone: string }> = {
  queued: { label: 'Waiting', tone: 'info' },
  running: { label: 'Building', tone: 'info' },
  done: { label: 'Ready', tone: 'success' },
  failed: { label: 'Failed', tone: 'error' },
  expired: { label: 'Expired', tone: 'muted' }
};

/** "under_renovation" -> "Under renovation". */
export function humanise(value: string): string {
  const text = value.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

@Injectable({ providedIn: 'root' })
export class ExportsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  list(page = 1, pageSize = 20): Observable<Paged<ExportJob>> {
    const params = new HttpParams().set('page', page).set('page_size', pageSize);
    return this.http.get<Paged<ExportJob>>(`${this.base}/reports/exports`, { params });
  }

  get(id: string): Observable<ExportJob> {
    return this.http.get<ExportJob>(`${this.base}/reports/exports/${id}`);
  }

  start(request: ExportRequest): Observable<ExportJob> {
    return this.http.post<ExportJob>(`${this.base}/reports/exports`, request);
  }

  /** Signed links are relative to the API host; make them absolute when the API lives elsewhere. */
  downloadHref(job: ExportJob): string | null {
    if (!job.DownloadUrl) return null;
    return /^https?:/.test(job.DownloadUrl) ? job.DownloadUrl : this.base.replace(/\/api\/v1\/?$/, '') + job.DownloadUrl;
  }
}

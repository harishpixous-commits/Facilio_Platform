import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api.config';

// Shapes of /api/v1/maintenance-reports (backend MaintenanceReportDtos.cs, V050).

export interface ReportFilters {
  from?: string;
  to?: string;
  buildingId?: string | null;
  category?: string;
  priority?: string;
}

export interface ReportSummary {
  Created: number;
  Completed: number;
  OpenNow: number;
  OverdueNow: number;
  MttrHours: number | null;
  FirstResponseHours: number | null;
  SlaCompliance: number | null;
  SlaMeasured: number;
  ResponseCompliance: number | null;
  PmCompliance: number | null;
  PmDue: number;
  PmOnTime: number;
  LabourHours: number;
  LabourCost: number;
  PartsCost: number;
  OtherCost: number;
  TotalCost: number;
  AverageRating: number | null;
}

export interface TrendPoint { Bucket: string; Label: string; Created: number; Completed: number; }

export interface BreakdownRow {
  Key: string;
  Name: string;
  WorkOrders: number;
  Completed: number;
  Open: number;
  AvgHours: number | null;
  OnTime: number | null;
  Cost: number;
}

export interface TechnicianRow {
  UserId: string;
  Name: string;
  OpenNow: number;
  OverdueNow: number;
  Completed: number;
  AvgHours: number | null;
  OnTime: number | null;
  LabourHours: number;
}

export interface PartsRow {
  ItemId: string;
  Sku: string;
  Name: string;
  Unit: string | null;
  Quantity: number;
  Cost: number;
  WorkOrders: number;
}

export interface MaintenanceReport {
  From: string;
  To: string;
  Grouping: 'day' | 'week' | 'month';
  AllWork: boolean;
  Summary: ReportSummary;
  Trend: TrendPoint[];
  Categories: BreakdownRow[];
  Buildings: BreakdownRow[];
  Assets: BreakdownRow[];
  Vendors: BreakdownRow[];
  Technicians: TechnicianRow[];
  Parts: PartsRow[];
}

export interface ReportSubscription {
  Subscribed: boolean;
  Frequency: 'weekly' | 'monthly';
  BuildingId: string | null;
  LastSentOn: string | null;
  MailConfigured: boolean;
}

export type ReportSection = 'summary' | 'categories' | 'buildings' | 'assets' | 'vendors' | 'technicians' | 'parts' | 'work-orders';

@Injectable({ providedIn: 'root' })
export class MaintenanceReportsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  private params(f: ReportFilters, extra: Record<string, string> = {}): HttpParams {
    let p = new HttpParams();
    const all: Record<string, string | null | undefined> = { from: f.from, to: f.to, buildingId: f.buildingId, category: f.category, priority: f.priority, ...extra };
    for (const [k, v] of Object.entries(all)) if (v) p = p.set(k, v);
    return p;
  }

  get(f: ReportFilters): Observable<MaintenanceReport> {
    return this.http.get<MaintenanceReport>(`${this.base}/maintenance-reports`, { params: this.params(f) });
  }

  export(f: ReportFilters, section: ReportSection): Observable<Blob> {
    return this.http.get(`${this.base}/maintenance-reports/export`, { params: this.params(f, { section }), responseType: 'blob' });
  }

  subscription(): Observable<ReportSubscription> {
    return this.http.get<ReportSubscription>(`${this.base}/maintenance-reports/subscription`);
  }

  saveSubscription(body: { Subscribed: boolean; Frequency?: string; BuildingId?: string | null }): Observable<ReportSubscription> {
    return this.http.put<ReportSubscription>(`${this.base}/maintenance-reports/subscription`, body);
  }
}

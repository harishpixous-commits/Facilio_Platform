import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

/** Shapes of /api/v1/dashboard (PascalCase JSON). */
export interface DashboardKpi {
  Key: string;
  Label: string;
  Value: number;
  Unit: string | null;
  DeltaPct: number | null;
  Hint: string | null;
  Link: string | null;
}

export interface DashboardAttention {
  Category: string;
  Title: string;
  Detail: string | null;
  Severity: 'high' | 'medium' | 'low';
  EntityType: string | null;
  EntityId: string | null;
  Link: string | null;
}

export interface DashboardActivity {
  Id: string;
  Module: string;
  Action: string;
  Summary: string;
  Actor: string | null;
  OccurredAt: string;
}

export interface DashboardUpcoming {
  Title: string;
  Kind: string;
  At: string;
  Detail: string | null;
  EntityId: string | null;
}

export interface ChartPoint {
  Label: string;
  Value: number;
  Secondary: number | null;
}

export interface DashboardSummary {
  Kpis: DashboardKpi[];
  Attention: DashboardAttention[];
  Activity: DashboardActivity[];
}

@Injectable({ providedIn: 'root' })
export class DashboardApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  summary(buildingId?: string | null): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${this.base}/dashboard/summary`, { params: this.buildingParams(buildingId) });
  }

  upcoming(buildingId?: string | null): Observable<DashboardUpcoming[]> {
    return this.http.get<DashboardUpcoming[]>(`${this.base}/dashboard/upcoming`, { params: this.buildingParams(buildingId) });
  }

  spaceSelling(year: number): Observable<ChartPoint[]> {
    return this.http.get<ChartPoint[]>(`${this.base}/dashboard/space-selling`, {
      params: new HttpParams().set('year', year)
    });
  }

  exportCsv(buildingId?: string | null): Observable<Blob> {
    return this.http.get(`${this.base}/dashboard/export`, { params: this.buildingParams(buildingId), responseType: 'blob' });
  }

  private buildingParams(buildingId?: string | null): HttpParams {
    return buildingId ? new HttpParams().set('building_id', buildingId) : new HttpParams();
  }
}

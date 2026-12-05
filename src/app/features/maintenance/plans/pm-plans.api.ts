import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/api/api.config';
import { Paged, WorkOrderListItem } from '../work-orders.api';

// /api/v1/pm-plans (PascalCase JSON, see backend CmmsDtos.cs).

export interface ChecklistStep { Title: string; Required: boolean; }

export interface PmPlan {
  Id: string;
  Title: string;
  Description: string | null;
  BuildingId: string | null;
  BuildingName: string | null;
  AssetId: string | null;
  AssetName: string | null;
  AssetCode: string | null;
  LocationText: string | null;
  MaintenanceType: string;
  Category: string | null;
  Priority: string;
  FrequencyUnit: 'day' | 'week' | 'month' | 'year';
  FrequencyEvery: number;
  TriggerType: 'time' | 'meter';
  MeterId: string | null;
  MeterName: string | null;
  MeterUnit: string | null;
  MeterInterval: number | null;
  MeterNextAt: number | null;
  MeterLatest: number | null;
  LeadDays: number;
  StartDate: string | null;
  EndDate: string | null;
  NextDue: string | null;
  LastGeneratedDue: string | null;
  LastTaskId: string | null;
  LastTaskNo: string | null;
  LastTaskStatus: string | null;
  DefaultAssignee: string | null;
  AssigneeName: string | null;
  TeamId: string | null;
  TeamName: string | null;
  VendorId: string | null;
  VendorName: string | null;
  EstimatedCost: number | null;
  Active: boolean;
  OpenOrders: number;
  ChecklistCount: number;
}

export interface PmOccurrence { DueDate: string; CreateOn: string; }
export interface PmPlanDetail { Plan: PmPlan; Checklist: ChecklistStep[]; Upcoming: PmOccurrence[]; RecentOrders: WorkOrderListItem[]; }
export interface PmKpis { ActivePlans: number; DueThisWeek: number; GeneratedThisMonth: number; OpenPreventive: number; }

export interface PmPlanBody {
  Title: string;
  Description: string | null;
  BuildingId: string | null;
  AssetId: string | null;
  LocationText: string | null;
  MaintenanceType: string;
  Category: string | null;
  Priority: string;
  FrequencyUnit: string;
  FrequencyEvery: number;
  TriggerType: string;
  MeterId: string | null;
  MeterInterval: number | null;
  LeadDays: number;
  StartDate: string | null;
  EndDate: string | null;
  AssignedTo: string | null;
  TeamId: string | null;
  VendorId: string | null;
  EstimatedCost: number | null;
  Checklist: ChecklistStep[];
  Active: boolean;
}

export interface PmPlanFilters { page?: number; pageSize?: number; search?: string; buildingId?: string; active?: string; due?: string; }

export const UNIT_LABELS: Record<string, [string, string]> = {
  day: ['day', 'days'], week: ['week', 'weeks'], month: ['month', 'months'], year: ['year', 'years']
};

export function frequencyText(unit: string, every: number): string {
  const [one, many] = UNIT_LABELS[unit] ?? [unit, unit + 's'];
  if (every === 1) return unit === 'day' ? 'Daily' : unit === 'week' ? 'Weekly' : unit === 'month' ? 'Monthly' : 'Yearly';
  if (unit === 'month' && every === 3) return 'Quarterly';
  if (unit === 'month' && every === 6) return 'Every 6 months';
  return `Every ${every} ${every === 1 ? one : many}`;
}

@Injectable({ providedIn: 'root' })
export class PmPlansApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  list(filters: PmPlanFilters): Observable<Paged<PmPlan>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters))
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    return this.http.get<Paged<PmPlan>>(`${this.base}/pm-plans`, { params });
  }
  kpis(): Observable<PmKpis> { return this.http.get<PmKpis>(`${this.base}/pm-plans/kpis`); }
  get(id: string): Observable<PmPlanDetail> { return this.http.get<PmPlanDetail>(`${this.base}/pm-plans/${id}`); }
  save(body: PmPlanBody, id?: string): Observable<PmPlanDetail> {
    return id ? this.http.put<PmPlanDetail>(`${this.base}/pm-plans/${id}`, body) : this.http.post<PmPlanDetail>(`${this.base}/pm-plans`, body);
  }
  setActive(id: string, active: boolean): Observable<PmPlanDetail> {
    return this.http.post<PmPlanDetail>(`${this.base}/pm-plans/${id}/${active ? 'resume' : 'pause'}`, {});
  }
  generate(id: string): Observable<PmPlanDetail> { return this.http.post<PmPlanDetail>(`${this.base}/pm-plans/${id}/generate`, {}); }
  remove(id: string): Observable<unknown> { return this.http.delete(`${this.base}/pm-plans/${id}`); }
}

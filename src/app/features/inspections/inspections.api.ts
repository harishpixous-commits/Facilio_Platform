import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';
import { OptionItem, Paged } from '../maintenance/work-orders.api';

// /api/v1/inspection-templates and /api/v1/inspections (PascalCase JSON, see CmmsDtos.cs).

export type InspectionStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
export type FindingResult = 'pending' | 'pass' | 'fail' | 'na';

export interface InspectionTemplateItem { Id: string; SortOrder: number; Title: string; Required: boolean; ExpectedResult: string | null; }
export interface InspectionTemplate {
  Id: string; Name: string; Description: string | null; BuildingId: string | null; BuildingName: string | null; AssetId: string | null;
  AssetName: string | null; LocationText: string | null; Category: string | null; Active: boolean; ItemCount: number; CreatedAt: string;
  RepeatUnit: RepeatUnit | null; RepeatEvery: number | null; RepeatStart: string | null; RepeatEnd: string | null; RepeatTime: string | null;
  LeadDays: number; DefaultInspectorId: string | null; DefaultInspectorName: string | null; NextDue: string | null;
}
export type RepeatUnit = 'day' | 'week' | 'month' | 'year';
export const REPEAT_UNITS: { key: RepeatUnit; one: string; many: string }[] = [
  { key: 'day', one: 'day', many: 'days' }, { key: 'week', one: 'week', many: 'weeks' },
  { key: 'month', one: 'month', many: 'months' }, { key: 'year', one: 'year', many: 'years' }
];
/** "Every week", "Every 2 months". */
export function repeatLabel(unit: RepeatUnit | null, every: number | null): string {
  const u = REPEAT_UNITS.find(x => x.key === unit);
  if (!u) return '';
  return !every || every === 1 ? `Every ${u.one}` : `Every ${every} ${u.many}`;
}
export interface InspectionTemplateItemRequest { Title: string; Required: boolean; ExpectedResult?: string | null; }
export interface InspectionTemplateRequest {
  Name: string; Description: string | null; BuildingId: string | null; AssetId: string | null; LocationText: string | null;
  Category: string | null; Active: boolean; Items: InspectionTemplateItemRequest[];
  RepeatUnit: RepeatUnit | null; RepeatEvery: number | null; RepeatStart: string | null; RepeatEnd: string | null; RepeatTime: string | null;
  LeadDays: number; DefaultInspectorId: string | null;
}

export interface InspectionFinding {
  Id: string; ItemId: string | null; ItemTitle: string; Required: boolean; SortOrder: number; Result: FindingResult; Remark: string | null;
  PhotoFileId: string | null; PhotoUrl: string | null; WorkOrderId: string | null; WorkOrderNo: string | null; WorkOrderStatus: string | null; WorkOrderVisible: boolean;
  CheckedAt: string | null; CreatedAt: string;
}
export interface InspectionRunListItem {
  Id: string; Title: string; TemplateId: string | null; TemplateName: string | null; BuildingId: string | null; BuildingName: string | null;
  AssetId: string | null; AssetName: string | null; LocationText: string | null; Status: InspectionStatus; ScheduledFor: string | null;
  StartedAt: string | null; CompletedAt: string | null; InspectorId: string | null; InspectorName: string | null; FindingsTotal: number;
  PassCount: number; FailCount: number; PendingCount: number; Overdue: boolean; CreatedAt: string;
}
export interface InspectionRunDetail { Summary: InspectionRunListItem; Notes: string | null; Findings: InspectionFinding[]; Actions: string[]; }
export interface InspectionKpis {
  Total: number; Scheduled: number; InProgress: number; Completed: number; Overdue: number; FailedFindings: number; OpenFindings: number; PassRate: number;
}
export interface InspectionOptions { Templates: OptionItem[]; Buildings: OptionItem[]; Assets: OptionItem[]; Inspectors: OptionItem[]; }

export interface InspectionFindingRequest { Id?: string | null; ItemTitle?: string; Result: FindingResult; Remark?: string | null; PhotoFileId?: string | null; }
export interface InspectionRunCreateRequest {
  Title: string; TemplateId: string | null; BuildingId: string | null; AssetId: string | null; LocationText: string | null;
  ScheduledFor: string | null; InspectorId: string | null; Notes: string | null; Findings: { ItemTitle: string; Result: FindingResult }[];
}
export interface RunFilters { page?: number; pageSize?: number; status?: string; buildingId?: string; templateId?: string; inspectorId?: string; search?: string; }

export const STATUS_LABELS: Record<InspectionStatus, string> = { scheduled: 'Scheduled', in_progress: 'In progress', completed: 'Completed', cancelled: 'Cancelled' };
export const STATUS_TONE: Record<InspectionStatus, string> = { scheduled: 'info', in_progress: 'warning', completed: 'success', cancelled: 'muted' };
export const RESULT_LABELS: Record<FindingResult, string> = { pending: 'Not checked', pass: 'Pass', fail: 'Fail', na: 'N/A' };

function params(filters: object): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined && value !== null && value !== '') p = p.set(key, String(value));
  return p;
}

@Injectable({ providedIn: 'root' })
export class InspectionsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  templates(f: { page?: number; pageSize?: number; search?: string; active?: boolean }): Observable<Paged<InspectionTemplate>> {
    return this.http.get<Paged<InspectionTemplate>>(`${this.base}/inspection-templates`, { params: params(f) });
  }
  templateItems(id: string): Observable<InspectionTemplateItem[]> { return this.http.get<InspectionTemplateItem[]>(`${this.base}/inspection-templates/${id}/items`); }
  saveTemplate(body: InspectionTemplateRequest, id?: string): Observable<InspectionTemplate> {
    return id ? this.http.put<InspectionTemplate>(`${this.base}/inspection-templates/${id}`, body) : this.http.post<InspectionTemplate>(`${this.base}/inspection-templates`, body);
  }
  deleteTemplate(id: string): Observable<boolean> { return this.http.delete<boolean>(`${this.base}/inspection-templates/${id}`); }

  runs(f: RunFilters): Observable<Paged<InspectionRunListItem>> { return this.http.get<Paged<InspectionRunListItem>>(`${this.base}/inspections`, { params: params(f) }); }
  kpis(): Observable<InspectionKpis> { return this.http.get<InspectionKpis>(`${this.base}/inspections/kpis`); }
  options(): Observable<InspectionOptions> { return this.http.get<InspectionOptions>(`${this.base}/inspections/options`); }
  run(id: string): Observable<InspectionRunDetail> { return this.http.get<InspectionRunDetail>(`${this.base}/inspections/${id}`); }
  createRun(body: InspectionRunCreateRequest): Observable<InspectionRunDetail> { return this.http.post<InspectionRunDetail>(`${this.base}/inspections`, body); }
  saveFindings(id: string, findings: InspectionFindingRequest[]): Observable<InspectionRunDetail> {
    return this.http.put<InspectionRunDetail>(`${this.base}/inspections/${id}/findings`, { Findings: findings });
  }
  act(id: string, verb: 'start' | 'complete' | 'cancel' | 'reopen', body: { Notes?: string | null; InspectorId?: string | null } = {}): Observable<InspectionRunDetail> {
    return this.http.post<InspectionRunDetail>(`${this.base}/inspections/${id}/${verb}`, body);
  }
}

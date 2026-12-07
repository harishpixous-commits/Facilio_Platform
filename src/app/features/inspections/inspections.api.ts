import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export type InspectionStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface InspectionTemplateItem {
  Id: string;
  SortOrder: number;
  Title: string;
  Required: boolean;
  ExpectedResult: string | null;
}

export interface InspectionTemplate {
  Id: string;
  Name: string;
  Description: string | null;
  BuildingId: string | null;
  BuildingName: string | null;
  AssetId: string | null;
  AssetName: string | null;
  LocationText: string | null;
  Category: string | null;
  Active: boolean;
  ItemCount: number;
  CreatedAt: string;
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

export interface InspectionTemplateQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  buildingId?: string;
  assetId?: string;
  active?: boolean;
}

export interface InspectionTemplateItemRequest { Title: string; Required: boolean; ExpectedResult?: string | null; }

export interface InspectionTemplateRequest {
  Name: string;
  Description?: string | null;
  BuildingId?: string | null;
  AssetId?: string | null;
  LocationText?: string | null;
  Category?: string | null;
  Active: boolean;
  Items: InspectionTemplateItemRequest[];
}

export interface InspectionFinding {
  Id: string;
  ItemId: string | null;
  ItemTitle: string;
  Result: 'pass' | 'fail' | 'na';
  Remark: string | null;
  PhotoFileId: string | null;
  WorkOrderId: string | null;
  WorkOrderNo: string | null;
  CreatedAt: string;
}

export interface InspectionRunListItem {
  Id: string;
  Title: string;
  TemplateId: string | null;
  TemplateName: string | null;
  BuildingId: string | null;
  BuildingName: string | null;
  AssetId: string | null;
  AssetName: string | null;
  LocationText: string | null;
  Status: InspectionStatus;
  ScheduledFor: string | null;
  StartedAt: string | null;
  CompletedAt: string | null;
  InspectorId: string | null;
  InspectorName: string | null;
  FindingsTotal: number;
  PassCount: number;
  FailCount: number;
  CreatedAt: string;
}

export interface InspectionRunDetail {
  Summary: InspectionRunListItem;
  Notes: string | null;
  Findings: InspectionFinding[];
  Actions: string[];
}

export interface InspectionKpis {
  Total: number;
  Scheduled: number;
  InProgress: number;
  Completed: number;
  FailedFindings: number;
}

export interface InspectionRunQuery {
  page?: number;
  pageSize?: number;
  status?: string;
  buildingId?: string;
  assetId?: string;
  templateId?: string;
  search?: string;
}

export interface InspectionFindingRequest {
  ItemId?: string | null;
  ItemTitle: string;
  Result: 'pass' | 'fail' | 'na';
  Remark?: string | null;
  PhotoFileId?: string | null;
}

export interface InspectionRunCreateRequest {
  Title: string;
  TemplateId?: string | null;
  BuildingId?: string | null;
  AssetId?: string | null;
  LocationText?: string | null;
  ScheduledFor?: string | null;
  InspectorId?: string | null;
  Notes?: string | null;
  Findings: InspectionFindingRequest[];
}

export interface OptionItem { Id: string; Name: string; Detail: string | null; }

@Injectable({ providedIn: 'root' })
export class InspectionsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  listTemplates(q: InspectionTemplateQuery = {}): Observable<Paged<InspectionTemplate>> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    return this.http.get<Paged<InspectionTemplate>>(`${this.base}/inspection-templates`, { params });
  }
  getTemplate(id: string): Observable<InspectionTemplate> { return this.http.get<InspectionTemplate>(`${this.base}/inspection-templates/${id}`); }
  templateItems(id: string): Observable<InspectionTemplateItem[]> { return this.http.get<InspectionTemplateItem[]>(`${this.base}/inspection-templates/${id}/items`); }
  createTemplate(body: InspectionTemplateRequest): Observable<InspectionTemplate> { return this.http.post<InspectionTemplate>(`${this.base}/inspection-templates`, body); }
  updateTemplate(id: string, body: InspectionTemplateRequest): Observable<InspectionTemplate> { return this.http.put<InspectionTemplate>(`${this.base}/inspection-templates/${id}`, body); }
  deleteTemplate(id: string): Observable<any> { return this.http.delete(`${this.base}/inspection-templates/${id}`); }

  listRuns(q: InspectionRunQuery = {}): Observable<Paged<InspectionRunListItem>> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    return this.http.get<Paged<InspectionRunListItem>>(`${this.base}/inspections`, { params });
  }
  kpis(): Observable<InspectionKpis> { return this.http.get<InspectionKpis>(`${this.base}/inspections/kpis`); }
  getRun(id: string): Observable<InspectionRunDetail> { return this.http.get<InspectionRunDetail>(`${this.base}/inspections/${id}`); }
  createRun(body: InspectionRunCreateRequest): Observable<InspectionRunDetail> { return this.http.post<InspectionRunDetail>(`${this.base}/inspections`, body); }
  act(id: string, verb: string, body: any = {}): Observable<InspectionRunDetail> { return this.http.post<InspectionRunDetail>(`${this.base}/inspections/${id}/${verb}`, body); }
}
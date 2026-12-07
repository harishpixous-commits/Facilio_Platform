import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export interface PortalCategoryOption { Value: string; Label: string; }

export interface PortalInfo {
  OrgName: string;
  BuildingName: string;
  Address: string | null;
  Categories: PortalCategoryOption[];
}

export interface PortalRequest {
  Category: string;
  Description: string;
  Priority?: string;
  SpaceId?: string | null;
  Name?: string | null;
  Email?: string | null;
  Phone?: string | null;
  AttachmentFileId?: string | null;
  Website?: string | null;
}

export interface PortalResult { Reference: string; Message: string; }
export interface PortalStatus {
  Reference: string; Category: string; Status: 'open' | 'in_progress' | 'resolved' | 'closed'; CreatedAt: string; ResolvedAt: string | null;
  ScheduledFor: string | null; LastUpdate: string | null; LastUpdateAt: string | null;
}

export interface ServiceRequestListItem {
  Id: string;
  ReferenceNo: string | null;
  Category: string;
  Priority: string;
  Status: string;
  Source: string;
  Description: string;
  BuildingId: string | null;
  BuildingName: string | null;
  SpaceId: string | null;
  SpaceCode: string | null;
  RequesterName: string | null;
  RequesterEmail: string | null;
  RequesterPhone: string | null;
  MaintenanceTaskId: string | null;
  WorkOrderNo: string | null;
  WorkOrderStatus: string | null;
  AttachmentFileId: string | null;
  AttachmentUrl: string | null;
  CreatedAt: string;
  ResolvedAt: string | null;
}

export interface ServiceRequestKpis { Total: number; Open: number; InProgress: number; Resolved: number; }

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

export interface ServiceRequestQuery {
  page?: number;
  pageSize?: number;
  status?: string;
  category?: string;
  buildingId?: string;
  search?: string;
}

export interface PortalLink { BuildingId: string; BuildingName: string; Token: string; Path: string; }

@Injectable({ providedIn: 'root' })
export class ServicePortalApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  publicInfo(token: string): Observable<PortalInfo> {
    return this.http.get<PortalInfo>(`${this.base}/public/portal/${token}`);
  }

  submit(token: string, body: PortalRequest): Observable<PortalResult> {
    return this.http.post<PortalResult>(`${this.base}/public/portal/${token}/requests`, body);
  }

  status(token: string, reference: string, contact: string): Observable<PortalStatus> {
    return this.http.get<PortalStatus>(`${this.base}/public/portal/${token}/requests/${encodeURIComponent(reference.trim())}`, { params: { contact: contact.trim() } });
  }

  upload(token: string, file: File): Observable<{ Id: string; Filename: string }> {
    const form = new FormData();
    form.append('file', file);
    return this.http.post<{ Id: string; Filename: string }>(`${this.base}/public/portal/${token}/attachments`, form);
  }

  list(query: ServiceRequestQuery): Observable<Paged<ServiceRequestListItem>> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    return this.http.get<Paged<ServiceRequestListItem>>(`${this.base}/service-requests`, { params });
  }

  kpis(): Observable<ServiceRequestKpis> {
    return this.http.get<ServiceRequestKpis>(`${this.base}/service-requests/kpis`);
  }

  get(id: string): Observable<ServiceRequestListItem> {
    return this.http.get<ServiceRequestListItem>(`${this.base}/service-requests/${id}`);
  }

  setStatus(id: string, status: string): Observable<ServiceRequestListItem> {
    return this.http.put<ServiceRequestListItem>(`${this.base}/service-requests/${id}/status`, { Status: status });
  }

  portalLink(buildingId: string): Observable<PortalLink> {
    return this.http.get<PortalLink>(`${this.base}/buildings/${buildingId}/portal`);
  }
}
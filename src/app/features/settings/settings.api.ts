import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export interface UserListItem {
  Id: string;
  FullName: string;
  Email: string;
  Title: string | null;
  Phone: string | null;
  Status: string;
  Roles: string[];
  BuildingIds: string[];
  CreatedAt: string;
  LastLoginAt: string | null;
}

export interface RoleItem {
  Id: string;
  Name: string;
  Description: string | null;
  IsSystem: boolean;
  UserCount: number;
  Permissions: RolePermission[];
}

export interface RolePermission {
  Key: string;
  Allowed: boolean;
  Scope: 'all' | 'own' | 'assigned' | null;
}

export interface ApprovalRule {
  Id: string;
  Module: string;
  Condition: string;
  Threshold: number;
  ApproverRole: string;
  Active: boolean;
}

export interface SpaceConfig {
  Id: string;
  BuildingId: string;
  BuildingName: string | null;
  SpaceType: string;
  DefaultRatePerSqft: number;
}

export interface BillingConfig {
  Id: string;
  BuildingId: string;
  BuildingName: string | null;
  BillingCycle: string;
  InvoicePrefix: string;
  PaymentDueDays: number;
  LateFeePct: number;
  GstPct: number;
  AutoReminders: boolean;
  RemindBeforeDays: number;
  BillingDay: number;
}

export interface AuditEntry {
  Id: string;
  Module: string;
  Action: string;
  EntityType: string | null;
  EntityId: string | null;
  Detail: string | null;
  UserId: string;
  UserName: string | null;
  CreatedAt: string;
}

export interface ArchivedItem {
  Id: string;
  EntityType: string;
  Name: string;
  DeletedAt: string;
  DeletedByName: string | null;
  CanRestore: boolean;
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

@Injectable({ providedIn: 'root' })
export class SettingsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  // Users
  users(filters: { page?: number; pageSize?: number; search?: string }): Observable<Paged<UserListItem>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    return this.http.get<Paged<UserListItem>>(`${this.base}/users`, { params });
  }

  inviteUser(body: { Email: string; FullName: string; Roles: string[]; BuildingIds?: string[] }): Observable<unknown> {
    return this.http.post(`${this.base}/users/invite`, body);
  }

  updateUser(id: string, body: { FullName?: string; Roles?: string[]; BuildingIds?: string[]; Status?: string }): Observable<unknown> {
    return this.http.put(`${this.base}/users/${id}`, body);
  }

  deactivateUser(id: string): Observable<unknown> {
    return this.http.post(`${this.base}/users/${id}/deactivate`, {});
  }

  resetPassword(id: string): Observable<unknown> {
    return this.http.post(`${this.base}/users/${id}/reset-password`, {});
  }

  // Roles
  roles(): Observable<RoleItem[]> {
    return this.http.get<RoleItem[]>(`${this.base}/roles`);
  }

  saveRole(body: { Name: string; Description?: string; Permissions: { Key: string; Allowed: boolean; Scope?: string }[] }, id?: string): Observable<RoleItem> {
    return id
      ? this.http.put<RoleItem>(`${this.base}/roles/${id}`, body)
      : this.http.post<RoleItem>(`${this.base}/roles`, body);
  }

  // Approvals
  approvals(filters: { page?: number; pageSize?: number; search?: string }): Observable<Paged<{ Id: string; Module: string; EntityType: string; EntityId: string; RequestedByName: string; Status: string; CreatedAt: string }>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    return this.http.get<Paged<any>>(`${this.base}/approvals`, { params });
  }

  decide(id: string, decision: { Approved: boolean; Note?: string }): Observable<unknown> {
    return this.http.post(`${this.base}/approvals/${id}/decide`, decision);
  }

  approvalRules(): Observable<ApprovalRule[]> {
    return this.http.get<ApprovalRule[]>(`${this.base}/approval-rules`);
  }

  saveApprovalRule(body: Partial<ApprovalRule>, id?: string): Observable<ApprovalRule> {
    return id
      ? this.http.put<ApprovalRule>(`${this.base}/approval-rules/${id}`, body)
      : this.http.post<ApprovalRule>(`${this.base}/approval-rules`, body);
  }

  // Space config
  spaceConfigs(buildingId?: string): Observable<SpaceConfig[]> {
    const params = buildingId ? new HttpParams().set('building_id', buildingId) : undefined;
    return this.http.get<SpaceConfig[]>(`${this.base}/space-configs`, { params });
  }

  saveSpaceConfig(body: Partial<SpaceConfig>, id?: string): Observable<SpaceConfig> {
    return id
      ? this.http.put<SpaceConfig>(`${this.base}/space-configs/${id}`, body)
      : this.http.post<SpaceConfig>(`${this.base}/space-configs`, body);
  }

  // Billing config
  billingConfigs(buildingId?: string): Observable<BillingConfig[]> {
    const params = buildingId ? new HttpParams().set('building_id', buildingId) : undefined;
    return this.http.get<BillingConfig[]>(`${this.base}/billing-settings`, { params });
  }

  saveBillingConfig(id: string, body: Partial<BillingConfig>): Observable<BillingConfig> {
    return this.http.put<BillingConfig>(`${this.base}/billing-settings/${id}`, body);
  }

  // Audit
  audit(filters: { page?: number; pageSize?: number; search?: string; module?: string }): Observable<Paged<AuditEntry>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.module) params = params.set('module', filters.module);
    return this.http.get<Paged<AuditEntry>>(`${this.base}/audit`, { params });
  }

  exportAudit(format = 'csv'): Observable<Blob> {
    return this.http.get(`${this.base}/audit/export?format=${format}`, { responseType: 'blob' });
  }

  // Archive
  archived(filters: { page?: number; pageSize?: number; entityType?: string }): Observable<Paged<ArchivedItem>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.entityType) params = params.set('entity_type', filters.entityType);
    return this.http.get<Paged<ArchivedItem>>(`${this.base}/archive`, { params });
  }

  restore(id: string, entityType: string): Observable<unknown> {
    return this.http.post(`${this.base}/archive/${id}/restore`, { EntityType: entityType });
  }

  purge(id: string, entityType: string): Observable<unknown> {
    return this.http.delete(`${this.base}/archive/${id}`, { params: new HttpParams().set('entity_type', entityType) });
  }
}

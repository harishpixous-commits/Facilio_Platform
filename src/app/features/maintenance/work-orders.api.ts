import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';
import type { WorkOrderPart } from '../inventory/inventory.api';

// Shapes of /api/v1/work-orders (PascalCase JSON, see backend CmmsDtos.cs).

export type WorkOrderStatus = 'open' | 'scheduled' | 'assigned' | 'in_progress' | 'on_hold' | 'overdue'
  | 'awaiting_approval' | 'completed' | 'verified' | 'under_amc' | 'cancelled';
export type WorkOrderAction = 'assign' | 'start' | 'hold' | 'resume' | 'complete' | 'verify' | 'reopen' | 'cancel';
export type SlaState = 'on_track' | 'at_risk' | 'breached' | 'met' | 'paused' | 'none';

export interface WorkOrderListItem {
  Id: string;
  TaskNo: string;
  Title: string;
  MaintenanceType: string;
  Category: string | null;
  Source: string;
  Priority: 'low' | 'medium' | 'high' | 'critical';
  Status: WorkOrderStatus;
  BuildingId: string;
  BuildingName: string | null;
  LocationText: string | null;
  AssetId: string | null;
  AssetName: string | null;
  AssetCode: string | null;
  AssignedTo: string | null;
  AssigneeName: string | null;
  TeamId: string | null;
  TeamName: string | null;
  VendorId: string | null;
  VendorName: string | null;
  DueDate: string | null;
  ResponseDueAt: string | null;
  RespondedAt: string | null;
  SlaDueAt: string | null;
  CompletedAt: string | null;
  CreatedAt: string;
  UpdatedAt: string | null;
  SlaState: SlaState;
  Overdue: boolean;
  /** When the SLA clock was paused for the current hold (V056). */
  OnHoldSince: string | null;
  /** Minutes the SLA was paused on earlier holds; the resolve-by time already includes them. */
  HeldMinutes: number;
}
/** Organisation maintenance settings (V056). */
export interface MaintenanceSettings { PauseSlaOnHold: boolean; }

export interface WorkOrderChecklistItem {
  Id: string;
  SortOrder: number;
  Title: string;
  Required: boolean;
  Done: boolean;
  DoneByName: string | null;
  DoneAt: string | null;
  Remark: string | null;
}

export interface WorkOrderLabour {
  Id: string;
  UserId: string;
  UserName: string | null;
  StartedAt: string;
  EndedAt: string | null;
  Minutes: number;
  HourlyRate: number;
  Cost: number;
  Note: string | null;
}

export interface WorkOrderTimelineEntry {
  Id: string;
  Note: string | null;
  StatusAfter: string | null;
  FileId: string | null;
  ByUser: string | null;
  ByName: string | null;
  CreatedAt: string;
}

export interface WorkOrderDetail {
  Summary: WorkOrderListItem;
  Description: string | null;
  RequesterName: string | null;
  RequesterEmail: string | null;
  RequesterPhone: string | null;
  StartedAt: string | null;
  VerifiedAt: string | null;
  Rating: number | null;
  OnHoldReason: string | null;
  EstimatedCost: number | null;
  ActualCost: number | null;
  LabourCost: number;
  /** Parts issued minus returned, at cost (V018). */
  PartsCost: number;
  ApprovalRequestId: string | null;
  PmScheduleId: string | null;
  Checklist: WorkOrderChecklistItem[];
  Labour: WorkOrderLabour[];
  Parts: WorkOrderPart[];
  Timeline: WorkOrderTimelineEntry[];
  Actions: WorkOrderAction[];
}

export interface WorkOrderKpis {
  Active: number;
  Unassigned: number;
  Overdue: number;
  DueToday: number;
  InProgress: number;
  OnHold: number;
  AwaitingApproval: number;
  CompletedThisMonth: number;
  MttrHours: number | null;
  SlaMetPercent: number | null;
  PmCompliancePercent: number | null;
  CostThisMonth: number;
}

export interface OptionItem { Id: string; Name: string; Detail: string | null; ParentId: string | null; }

export interface WorkOrderOptions {
  Buildings: OptionItem[];
  Assets: OptionItem[];
  People: OptionItem[];
  Teams: OptionItem[];
  Vendors: OptionItem[];
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

export interface WorkOrderFilters {
  page?: number;
  pageSize?: number;
  status?: string;
  priority?: string;
  type?: string;
  source?: string;
  buildingId?: string;
  assignedTo?: string;
  teamId?: string;
  /** Only work given to me or my team. */
  mine?: boolean;
  due?: string;
  search?: string;
  sort?: string;
}

export interface WorkOrderCreate {
  Title: string;
  Description?: string | null;
  BuildingId: string;
  AssetId?: string | null;
  LocationText?: string | null;
  MaintenanceType: string;
  Category?: string | null;
  Priority: string;
  Source: string;
  AssignedTo?: string | null;
  TeamId?: string | null;
  VendorId?: string | null;
  DueDate?: string | null;
  EstimatedCost?: number | null;
  RequesterName?: string | null;
  RequesterEmail?: string | null;
  RequesterPhone?: string | null;
  Checklist: string[];
}

export interface WorkOrderActionBody {
  Note?: string | null;
  Reason?: string | null;
  AssignedTo?: string | null;
  TeamId?: string | null;
  VendorId?: string | null;
  DueDate?: string | null;
  ActualCost?: number | null;
  Rating?: number | null;
}

export interface TeamDto { Id: string; Name: string; Description: string | null; Active: boolean; Members: OptionItem[]; LeadId: string | null; }
export interface TeamBody { Name: string; Description?: string | null; Active: boolean; Members: string[]; LeadId?: string | null; }
export interface SlaPolicy { Id: string; Name: string; Priority: string; ResponseMinutes: number; ResolutionMinutes: number; Active: boolean; }
export interface SlaPolicyBody { Name: string; Priority: string; ResponseMinutes: number; ResolutionMinutes: number; Active: boolean; }

export const PRIORITIES = ['critical', 'high', 'medium', 'low'] as const;
export const WORK_TYPES = [
  { value: 'repair', label: 'Repair' },
  { value: 'preventive', label: 'Preventive' },
  { value: 'inspection', label: 'Inspection' },
  { value: 'amc_service', label: 'AMC service' },
  { value: 'cleaning', label: 'Cleaning' }
];
export const SOURCES = [
  { value: 'manual', label: 'Console' }, { value: 'portal', label: 'Service portal' }, { value: 'email', label: 'Email' },
  { value: 'whatsapp', label: 'WhatsApp' }, { value: 'phone', label: 'Phone call' }, { value: 'qr', label: 'QR scan' },
  { value: 'pm', label: 'Preventive plan' }, { value: 'inspection', label: 'Inspection' }, { value: 'ai', label: 'AI agent' },
  { value: 'api', label: 'Integration' }
];
export const STATUS_LABELS: Record<WorkOrderStatus, string> = {
  open: 'Open', scheduled: 'Scheduled', assigned: 'Assigned', in_progress: 'In progress', on_hold: 'On hold',
  overdue: 'Overdue', awaiting_approval: 'Awaiting approval', completed: 'Completed', verified: 'Verified',
  under_amc: 'Under AMC', cancelled: 'Cancelled'
};
export const STATUS_TONE: Record<WorkOrderStatus, 'info' | 'warning' | 'error' | 'success' | 'muted'> = {
  open: 'info', scheduled: 'muted', assigned: 'info', in_progress: 'info', on_hold: 'warning', overdue: 'error',
  awaiting_approval: 'warning', completed: 'success', verified: 'success', under_amc: 'muted', cancelled: 'muted'
};
export const ACTION_LABELS: Record<WorkOrderAction, string> = {
  assign: 'Assign', start: 'Start work', hold: 'Put on hold', resume: 'Resume', complete: 'Complete',
  verify: 'Verify', reopen: 'Reopen', cancel: 'Cancel'
};
export const SLA_LABELS: Record<SlaState, string> = {
  on_track: 'On track', at_risk: 'At risk', breached: 'Breached', met: 'Met', paused: 'Paused', none: 'No SLA'
};

@Injectable({ providedIn: 'root' })
export class WorkOrdersApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  list(filters: WorkOrderFilters): Observable<Paged<WorkOrderListItem>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters))
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    return this.http.get<Paged<WorkOrderListItem>>(`${this.base}/work-orders`, { params });
  }

  /** MNT-09: the filtered list as a CSV file (same filters as the list). */
  exportCsv(filters: WorkOrderFilters): Observable<Blob> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters))
      if (value !== undefined && value !== null && value !== '' && key !== 'page' && key !== 'pageSize') params = params.set(key, String(value));
    return this.http.get(`${this.base}/work-orders/export.csv`, { params, responseType: 'blob' });
  }

  kpis(buildingId?: string): Observable<WorkOrderKpis> {
    const params = buildingId ? new HttpParams().set('building_id', buildingId) : undefined;
    return this.http.get<WorkOrderKpis>(`${this.base}/work-orders/kpis`, { params });
  }

  options(): Observable<WorkOrderOptions> {
    return this.http.get<WorkOrderOptions>(`${this.base}/work-orders/options`);
  }

  get(id: string): Observable<WorkOrderDetail> {
    return this.http.get<WorkOrderDetail>(`${this.base}/work-orders/${id}`);
  }

  create(body: WorkOrderCreate): Observable<WorkOrderDetail> {
    return this.http.post<WorkOrderDetail>(`${this.base}/work-orders`, body);
  }

  act(id: string, action: WorkOrderAction, body: WorkOrderActionBody = {}): Observable<WorkOrderDetail> {
    return this.http.post<WorkOrderDetail>(`${this.base}/work-orders/${id}/${action}`, body);
  }

  comment(id: string, note: string): Observable<WorkOrderDetail> {
    return this.http.post<WorkOrderDetail>(`${this.base}/work-orders/${id}/comments`, { Note: note });
  }

  addChecklistItem(id: string, title: string, required: boolean): Observable<WorkOrderDetail> {
    return this.http.post<WorkOrderDetail>(`${this.base}/work-orders/${id}/checklist`, { Title: title, Required: required });
  }

  toggleChecklistItem(id: string, itemId: string, done: boolean, remark?: string | null): Observable<WorkOrderDetail> {
    return this.http.put<WorkOrderDetail>(`${this.base}/work-orders/${id}/checklist/${itemId}`, { Done: done, Remark: remark ?? null });
  }

  removeChecklistItem(id: string, itemId: string): Observable<WorkOrderDetail> {
    return this.http.delete<WorkOrderDetail>(`${this.base}/work-orders/${id}/checklist/${itemId}`);
  }

  addLabour(id: string, body: { UserId?: string | null; Minutes?: number | null; HourlyRate: number; Note?: string | null; StartedAt?: string | null }): Observable<WorkOrderDetail> {
    return this.http.post<WorkOrderDetail>(`${this.base}/work-orders/${id}/labour`, body);
  }

  stopLabour(id: string, entryId: string): Observable<WorkOrderDetail> {
    return this.http.post<WorkOrderDetail>(`${this.base}/work-orders/${id}/labour/${entryId}/stop`, {});
  }

  teams(): Observable<TeamDto[]> { return this.http.get<TeamDto[]>(`${this.base}/cmms/teams`); }
  saveTeam(body: TeamBody, id?: string): Observable<TeamDto> {
    return id ? this.http.put<TeamDto>(`${this.base}/cmms/teams/${id}`, body) : this.http.post<TeamDto>(`${this.base}/cmms/teams`, body);
  }
  settings(): Observable<MaintenanceSettings> { return this.http.get<MaintenanceSettings>(`${this.base}/cmms/settings`); }
  saveSettings(body: MaintenanceSettings): Observable<MaintenanceSettings> { return this.http.put<MaintenanceSettings>(`${this.base}/cmms/settings`, body); }
  slaPolicies(): Observable<SlaPolicy[]> { return this.http.get<SlaPolicy[]>(`${this.base}/cmms/sla-policies`); }
  saveSlaPolicy(body: SlaPolicyBody, id?: string): Observable<SlaPolicy> {
    return id ? this.http.put<SlaPolicy>(`${this.base}/cmms/sla-policies/${id}`, body) : this.http.post<SlaPolicy>(`${this.base}/cmms/sla-policies`, body);
  }
}

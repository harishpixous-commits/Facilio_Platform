import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export interface PipelineStage { Stage: string; Count: number; Value: number; }
export interface PipelineSummary {
  Stages: PipelineStage[];
  TotalLeads: number;
  NewLeads: number;
  QualifiedLeads: number;
  AwaitingReply: number;
  Negotiations: number;
  Converted: number;
  PipelineValue: number;
  Profit: number;
}

export interface LeadListItem {
  Id: string;
  CompanyName: string;
  ContactName: string;
  Phone: string | null;
  Email: string | null;
  Requirement: string | null;
  EstimatedValue: number;
  Stage: string;
  OwnerId: string | null;
  OwnerName: string | null;
  AiScore: number | null;
  NextFollowUpAt: string | null;
  CreatedAt: string;
  UpdatedAt: string | null;
}

export interface LeadActivity {
  Id: string;
  LeadId: string;
  ActivityType: string;
  Summary: string;
  OccurredAt: string;
  ByName: string | null;
}

export interface CompanyListItem {
  Id: string;
  CustomerNo: string;
  Name: string;
  Industry: string | null;
  Status: string;
  Employees: number | null;
  PaymentStanding: string;
  CreatedAt: string;
}

export interface CompanyDetail {
  Id: string;
  CustomerNo: string;
  Name: string;
  Industry: string | null;
  Status: string;
  Employees: number | null;
  RegistrationId: string | null;
  Gstin: string | null;
  Pan: string | null;
  BillingAddress: string | null;
  RenewalDate: string | null;
  PaymentStanding: string;
  VerificationStatus: string;
  Contacts: CompanyContact[];
  Leases: CompanyLease[];
  Invoices: CompanyInvoice[];
  Payments: CompanyPayment[];
  Allocations: CompanyAllocation[];
  CreatedAt: string;
}

export interface CompanyContact { Id: string; Name: string; Designation: string | null; Email: string | null; Phone: string | null; IsPrimary: boolean; }
export interface CompanyLease { Id: string; LeaseNo: string; Status: string; StartDate: string; EndDate: string; MonthlyRent: number; }
export interface CompanyInvoice { Id: string; InvoiceNo: string; Status: string; GrandTotal: number; BalanceDue: number; DueDate: string; }
export interface CompanyPayment { Id: string; PaymentNo: string; Amount: number; Status: string; PaidOn: string | null; Method: string; }
export interface CompanyAllocation { Id: string; SpaceCode: string; BuildingName: string | null; Status: string; AllocatedAt: string | null; }

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

export const LEAD_STAGES = ['new', 'contacted', 'qualified', 'requirement', 'quotation_sent', 'negotiation', 'won', 'lost'] as const;
export const STAGE_LABELS: Record<string, string> = {
  new: 'New', contacted: 'Contacted', qualified: 'Qualified', requirement: 'Requirement',
  quotation_sent: 'Quotation Sent', negotiation: 'Negotiation', won: 'Won', lost: 'Lost'
};
export const STAGE_TONE: Record<string, string> = {
  new: 'info', contacted: 'info', qualified: 'info', requirement: 'info',
  quotation_sent: 'warning', negotiation: 'warning', won: 'success', lost: 'error'
};

@Injectable({ providedIn: 'root' })
export class BusinessHubApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  pipeline(): Observable<PipelineSummary> {
    return this.http.get<PipelineSummary>(`${this.base}/crm/leads/pipeline`);
  }

  leads(filters: { page?: number; pageSize?: number; search?: string; stage?: string; ownerId?: string }): Observable<Paged<LeadListItem>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.stage) params = params.set('stage', filters.stage);
    if (filters.ownerId) params = params.set('owner_id', filters.ownerId);
    return this.http.get<Paged<LeadListItem>>(`${this.base}/crm/leads`, { params });
  }

  createLead(body: Partial<LeadListItem>): Observable<LeadListItem> {
    return this.http.post<LeadListItem>(`${this.base}/crm/leads`, body);
  }

  updateLead(id: string, body: Partial<LeadListItem>): Observable<LeadListItem> {
    return this.http.put<LeadListItem>(`${this.base}/crm/leads/${id}`, body);
  }

  changeStage(id: string, stage: string, note?: string): Observable<unknown> {
    return this.http.post(`${this.base}/crm/leads/${id}/stage`, { Stage: stage, Note: note });
  }

  addActivity(id: string, type: string, summary: string): Observable<unknown> {
    return this.http.post(`${this.base}/crm/leads/${id}/activities`, { ActivityType: type, Summary: summary });
  }

  addSiteVisit(id: string, body: { SpaceId?: string; ScheduledAt: string; HostUserId?: string; Notes?: string }): Observable<unknown> {
    return this.http.post(`${this.base}/crm/leads/${id}/site-visits`, body);
  }

  companies(filters: { page?: number; pageSize?: number; search?: string }): Observable<Paged<CompanyListItem>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    return this.http.get<Paged<CompanyListItem>>(`${this.base}/crm/companies`, { params });
  }

  getCompany(id: string): Observable<CompanyDetail> {
    return this.http.get<CompanyDetail>(`${this.base}/crm/companies/${id}`);
  }

  createCompany(body: Partial<CompanyListItem>): Observable<CompanyListItem> {
    return this.http.post<CompanyListItem>(`${this.base}/crm/companies`, body);
  }

  updateCompany(id: string, body: Partial<CompanyListItem>): Observable<CompanyListItem> {
    return this.http.put<CompanyListItem>(`${this.base}/crm/companies/${id}`, body);
  }
}

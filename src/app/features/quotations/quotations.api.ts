import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export interface QuotationListItem {
  Id: string;
  QuoteNo: string;
  CustomerId: string;
  CustomerName: string | null;
  Status: string;
  BuildingName: string | null;
  SpaceCode: string | null;
  LeaseTermMonths: number | null;
  Subtotal: number;
  Total: number;
  ValidUntil: string | null;
  OwnerName: string | null;
  SentAt: string | null;
  CreatedAt: string;
}

export interface QuotationDetail {
  Quotation: QuotationFull;
  Items: QuotationItem[];
  CustomerName: string | null;
  SpaceCode: string | null;
}

export interface QuotationFull {
  Id: string;
  QuoteNo: string;
  CustomerId: string;
  LeadId: string | null;
  RequirementId: string | null;
  Status: string;
  BuildingId: string | null;
  SpaceId: string | null;
  LeaseTermMonths: number | null;
  MoveInDate: string | null;
  Subtotal: number;
  DiscountPct: number;
  TaxAmount: number;
  Total: number;
  ValidUntil: string | null;
  OwnerId: string | null;
  SentVia: string | null;
  SentAt: string | null;
  PdfFileId: string | null;
  AiRecommendation: string | null;
  CreatedAt: string;
}

export interface QuotationItem {
  Id: string;
  QuotationId: string;
  ChargeType: string;
  Description: string;
  Quantity: number;
  Rate: number;
  Frequency: string;
  Amount: number;
  SortOrder: number;
}

export interface QuotationSummary {
  TotalQuotations: number;
  Draft: number;
  Sent: number;
  Accepted: number;
  Rejected: number;
  Expired: number;
  TotalValue: number;
  AcceptedValue: number;
}

export interface QuotationFollowup {
  Id: string;
  QuotationId: string;
  QuoteNo: string;
  CustomerName: string | null;
  Action: string;
  DueAt: string;
  DoneAt: string | null;
  Note: string | null;
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

export const QTN_STATUSES = ['draft', 'requested', 'sent', 'viewed', 'accepted', 'rejected', 'expired', 'cancelled'] as const;
export const QTN_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft', requested: 'Awaiting approval', sent: 'Sent', viewed: 'Viewed', accepted: 'Accepted',
  rejected: 'Rejected', expired: 'Expired', cancelled: 'Cancelled'
};
export const QTN_STATUS_TONE: Record<string, string> = {
  draft: 'muted', requested: 'warning', sent: 'info', viewed: 'info', accepted: 'success',
  rejected: 'error', expired: 'warning', cancelled: 'muted'
};

@Injectable({ providedIn: 'root' })
export class QuotationsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  list(filters: { page?: number; pageSize?: number; search?: string; status?: string }): Observable<Paged<QuotationListItem>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.status) params = params.set('status', filters.status);
    return this.http.get<Paged<QuotationListItem>>(`${this.base}/quotations`, { params });
  }

  summary(): Observable<QuotationSummary> {
    return this.http.get<QuotationSummary>(`${this.base}/quotations/summary`);
  }

  followups(page = 1): Observable<Paged<QuotationFollowup>> {
    return this.http.get<Paged<QuotationFollowup>>(`${this.base}/quotations/followups`, { params: new HttpParams().set('page', page) });
  }

  get(id: string): Observable<QuotationDetail> {
    return this.http.get<QuotationDetail>(`${this.base}/quotations/${id}`);
  }

  create(body: {
    CustomerId: string; BuildingId?: string; SpaceId?: string; LeadId?: string;
    RequirementId?: string; LeaseTermMonths?: number; MoveInDate?: string;
    ValidUntil?: string;
    Items: Partial<QuotationItem>[]; DiscountPct?: number; TaxPct?: number;
  }): Observable<QuotationDetail> {
    return this.http.post<QuotationDetail>(`${this.base}/quotations`, body);
  }

  replaceItems(id: string, items: Partial<QuotationItem>[], discountPct: number, taxPct: number): Observable<QuotationDetail> {
    return this.http.put<QuotationDetail>(`${this.base}/quotations/${id}/items`, { Items: items, DiscountPct: discountPct, TaxPct: taxPct });
  }

  send(id: string, body: { Via: string; Email?: string; Note?: string }): Observable<unknown> {
    return this.http.post(`${this.base}/quotations/${id}/send`, body);
  }

  setStatus(id: string, status: string, note?: string): Observable<unknown> {
    return this.http.post(`${this.base}/quotations/${id}/status`, { Status: status, Note: note });
  }

  escalate(id: string, note?: string): Observable<unknown> {
    return this.http.post(`${this.base}/quotations/${id}/escalate`, { Note: note });
  }

  exportCsv(filters: Record<string, string> = {}): Observable<Blob> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filters)) if (v) params = params.set(k, v);
    return this.http.get(`${this.base}/reports/quotations/export?format=csv`, { params, responseType: 'blob' });
  }
}

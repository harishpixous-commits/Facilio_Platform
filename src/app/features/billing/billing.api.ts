import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export interface InvoiceListItem {
  Id: string;
  InvoiceNo: string;
  CustomerId: string;
  CustomerName: string | null;
  BuildingName: string | null;
  Status: string;
  BillDate: string;
  DueDate: string;
  PeriodStart: string | null;
  PeriodEnd: string | null;
  Subtotal: number;
  TaxAmount: number;
  GrandTotal: number;
  AmountPaid: number;
  BalanceDue: number;
  CreatedAt: string;
}

export interface InvoiceDetail {
  Invoice: InvoiceListItem & {
    LeaseId: string | null;
    DiscountPct: number;
    PreviousDue: number;
    NotesInternal: string | null;
    PdfFileId: string | null;
  };
  Items: InvoiceItem[];
  CustomerName: string | null;
  BuildingName: string | null;
}

export interface InvoiceItem {
  Id: string;
  ChargeType: string;
  Description: string;
  Quantity: number;
  Rate: number;
  Frequency: string;
  Amount: number;
  SpaceId: string | null;
  SortOrder: number;
}

export interface PaymentListItem {
  Id: string;
  PaymentNo: string;
  InvoiceId: string | null;
  InvoiceNo: string | null;
  CustomerId: string;
  CustomerName: string | null;
  PaymentFor: string;
  Method: string;
  Amount: number;
  Status: string;
  PaidOn: string | null;
  TransactionRef: string | null;
  CreatedAt: string;
}

export interface PaymentSummary {
  TotalCollected: number;
  TotalOutstanding: number;
  OverdueAmount: number;
  ThisMonthCollected: number;
  PaymentsDue: number;
  OverdueInvoices: number;
}

export interface ReceiptDetail {
  ReceiptNo: string;
  PaymentNo: string;
  CustomerName: string;
  Amount: number;
  Method: string;
  PaidOn: string | null;
  TransactionRef: string | null;
  InvoiceNo: string | null;
  PdfFileId: string | null;
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

export const INV_STATUSES = ['draft', 'sent', 'paid', 'partial', 'overdue', 'cancelled'] as const;
export const INV_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft', sent: 'Sent', paid: 'Paid', partial: 'Partial', overdue: 'Overdue', cancelled: 'Cancelled'
};
export const INV_STATUS_TONE: Record<string, string> = {
  draft: 'muted', sent: 'info', paid: 'success', partial: 'warning', overdue: 'error', cancelled: 'muted'
};
export const PMT_STATUS_TONE: Record<string, string> = {
  pending: 'warning', confirmed: 'success', refunded: 'muted', failed: 'error'
};
export const PAYMENT_METHODS = [
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'online', label: 'Online' },
];

@Injectable({ providedIn: 'root' })
export class BillingApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  invoices(filters: { page?: number; pageSize?: number; search?: string; status?: string }): Observable<Paged<InvoiceListItem>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.status) params = params.set('status', filters.status);
    return this.http.get<Paged<InvoiceListItem>>(`${this.base}/invoices`, { params });
  }

  getInvoice(id: string): Observable<InvoiceDetail> {
    return this.http.get<InvoiceDetail>(`${this.base}/invoices/${id}`);
  }

  createInvoice(body: {
    CustomerId: string; BuildingId: string; LeaseId?: string;
    BillDate: string; DueDate: string; PeriodStart?: string; PeriodEnd?: string;
    Items: Partial<InvoiceItem>[]; DiscountPct?: number; TaxPct?: number;
    PreviousDue?: number; NotesInternal?: string;
  }): Observable<InvoiceDetail> {
    return this.http.post<InvoiceDetail>(`${this.base}/invoices`, body);
  }

  sendInvoice(id: string): Observable<unknown> {
    return this.http.post(`${this.base}/invoices/${id}/send`, {});
  }

  cancelInvoice(id: string): Observable<unknown> {
    return this.http.post(`${this.base}/invoices/${id}/cancel`, {});
  }

  generateInvoices(body: { BuildingId?: string; Month?: string }): Observable<unknown> {
    return this.http.post(`${this.base}/invoices/generate`, body);
  }

  payments(filters: { page?: number; pageSize?: number; search?: string; status?: string }): Observable<Paged<PaymentListItem>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.status) params = params.set('status', filters.status);
    return this.http.get<Paged<PaymentListItem>>(`${this.base}/payments`, { params });
  }

  paymentSummary(): Observable<PaymentSummary> {
    return this.http.get<PaymentSummary>(`${this.base}/payments/summary`);
  }

  recordPayment(body: {
    InvoiceId?: string; CustomerId: string; Amount: number;
    Method: string; PaidOn?: string; TransactionRef?: string;
    PaymentFor?: string; NotesInternal?: string;
  }): Observable<PaymentListItem> {
    return this.http.post<PaymentListItem>(`${this.base}/payments`, body);
  }

  receipt(id: string): Observable<ReceiptDetail> {
    return this.http.get<ReceiptDetail>(`${this.base}/payments/${id}/receipt`);
  }

  refund(id: string, amount: number, reason: string): Observable<unknown> {
    return this.http.post(`${this.base}/payments/${id}/refund`, { Amount: amount, Reason: reason });
  }

  exportCsv(type: 'payments', filters: Record<string, string> = {}): Observable<Blob> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filters)) if (v) params = params.set(k, v);
    return this.http.get(`${this.base}/reports/${type}/export?format=csv`, { params, responseType: 'blob' });
  }
}

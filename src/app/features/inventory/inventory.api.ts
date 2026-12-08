import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';
import { OptionItem, Paged, WorkOrderDetail } from '../maintenance/work-orders.api';

// /api/v1/inventory (PascalCase JSON, see backend InventoryDtos.cs).

export interface ItemListItem {
  Id: string; Sku: string; Name: string; Category: string | null; Unit: string; UnitCost: number; ReorderLevel: number; ReorderQty: number;
  PreferredVendorId: string | null; PreferredVendorName: string | null; OnHand: number; Reserved: number; Available: number; OnOrder: number;
  StockValue: number; Low: boolean; Active: boolean; PhotoFileId: string | null;
}
export interface StockLevel { StoreId: string; StoreName: string; StoreCode: string; OnHand: number; Reserved: number; Available: number; Bin: string | null; }
export type MovementKind = 'receipt' | 'issue' | 'return' | 'adjustment' | 'transfer_out' | 'transfer_in' | 'opening';
export interface Movement {
  Id: string; ItemId: string; Sku: string | null; ItemName: string | null; Unit: string | null; StoreId: string; StoreName: string | null;
  Kind: MovementKind; Quantity: number; UnitCost: number; Balance: number; TaskId: string | null; TaskNo: string | null;
  PoId: string | null; PoNo: string | null; Note: string | null; ByName: string | null; CreatedAt: string;
}
export interface ItemDetail { Item: ItemListItem; Description: string | null; PhotoUrl: string | null; Stock: StockLevel[]; Movements: Movement[]; }
export interface ItemBody {
  Sku: string | null; Name: string; Category: string | null; Unit: string; Description: string | null; UnitCost: number; ReorderLevel: number;
  ReorderQty: number; PreferredVendorId: string | null; PhotoFileId: string | null; Active: boolean; OpeningStoreId?: string | null; OpeningQuantity?: number;
}
export interface StockChange { Kind: 'receipt' | 'count' | 'transfer'; StoreId: string; ToStoreId?: string | null; Quantity: number; UnitCost?: number | null; Bin?: string | null; Note?: string | null; }
export interface Store { Id: string; Code: string; Name: string; BuildingId: string | null; BuildingName: string | null; Location: string | null; Active: boolean; Items: number; StockValue: number; }
export interface StoreBody { Code: string; Name: string; BuildingId: string | null; Location: string | null; Active: boolean; }
export interface InventoryKpis {
  Items: number; LowStock: number; OutOfStock: number; StockValue: number; OpenPurchaseOrders: number; OpenPurchaseValue: number;
  PendingApprovals: number; DraftRequests: number;
}
export interface InventoryOptions { Stores: OptionItem[]; Items: OptionItem[]; Vendors: OptionItem[]; Buildings: OptionItem[]; Categories: string[]; }

export interface WorkOrderPart {
  Id: string; ItemId: string; Sku: string | null; ItemName: string | null; Unit: string | null; StoreId: string; StoreName: string | null;
  Quantity: number; IssuedQty: number; ReturnedQty: number; UnitCost: number; Cost: number; Status: 'reserved' | 'issued' | 'returned' | 'cancelled';
}

export interface PurchaseLineBody { ItemId: string | null; Description: string | null; Quantity: number; Unit: string | null; UnitCost: number; }
export interface PurchaseLine { Id: string; ItemId: string | null; Sku: string | null; Description: string; Quantity: number; Unit: string; UnitCost: number; ReceivedQty: number; Amount: number; }
export type PrStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'ordered' | 'cancelled';
export interface PrListItem {
  Id: string; PrNo: string; Status: PrStatus; Source: 'manual' | 'reorder' | 'work_order'; BuildingId: string | null; BuildingName: string | null;
  StoreId: string | null; StoreName: string | null; TaskId: string | null; TaskNo: string | null; NeededBy: string | null; Reason: string | null;
  TotalEstimate: number; LineCount: number; RequestedBy: string | null; RequestedByName: string | null; ApprovalRequestId: string | null;
  DecidedNote: string | null; PoId: string | null; PoNo: string | null; CreatedAt: string;
}
export interface PrDetail { Request: PrListItem; Lines: PurchaseLine[]; Actions: string[]; }
export interface PrBody { BuildingId: string | null; StoreId: string | null; TaskId: string | null; NeededBy: string | null; Reason: string | null; Lines: PurchaseLineBody[]; }
export type PoStatus = 'draft' | 'sent' | 'partially_received' | 'received' | 'cancelled';
export interface PoListItem {
  Id: string; PoNo: string; Status: PoStatus; VendorId: string; VendorName: string | null; VendorEmail: string | null; StoreId: string; StoreName: string | null;
  PrId: string | null; PrNo: string | null; OrderDate: string | null; ExpectedDate: string | null; TaxPercent: number; Subtotal: number; TaxAmount: number;
  Total: number; Notes: string | null; LineCount: number; Late: boolean; CreatedAt: string;
}
export interface Receipt { Id: string; ReceiptNo: string; ReceivedAt: string; ReceivedByName: string | null; Note: string | null; InvoiceFileId: string | null; InvoiceUrl: string | null; LineCount: number; }
export interface PoDetail {
  Order: PoListItem; Lines: PurchaseLine[]; Receipts: Receipt[]; Actions: string[]; OrgName: string | null; StoreAddress: string | null;
  /** A draft can be emailed to the vendor (mail set up, vendor has an email); otherwise why not. */
  CanEmail: boolean; EmailBlockedReason: string | null;
}
export interface PoBody { VendorId: string; StoreId: string; ExpectedDate: string | null; TaxPercent: number; Notes: string | null; Lines: PurchaseLineBody[]; }

export interface ItemFilters { page?: number; pageSize?: number; search?: string; category?: string; storeId?: string; stock?: string; active?: string; sort?: string; }
export interface PurchaseFilters { page?: number; pageSize?: number; status?: string; vendorId?: string; search?: string; }
export interface MovementFilters { page?: number; pageSize?: number; itemId?: string; storeId?: string; kind?: string; }

export const MOVEMENT_LABELS: Record<MovementKind, string> = {
  receipt: 'Received', issue: 'Issued', return: 'Returned', adjustment: 'Count adjustment', transfer_out: 'Moved out', transfer_in: 'Moved in', opening: 'Opening stock'
};
export const PR_LABELS: Record<PrStatus, string> = {
  draft: 'Draft', submitted: 'Waiting for approval', approved: 'Approved', rejected: 'Rejected', ordered: 'Ordered', cancelled: 'Cancelled'
};
export const PR_TONE: Record<PrStatus, string> = { draft: 'muted', submitted: 'warning', approved: 'success', rejected: 'error', ordered: 'info', cancelled: 'muted' };
export const PO_LABELS: Record<PoStatus, string> = { draft: 'Draft', sent: 'Sent to vendor', partially_received: 'Partly received', received: 'Received', cancelled: 'Cancelled' };
export const PO_TONE: Record<PoStatus, string> = { draft: 'muted', sent: 'info', partially_received: 'warning', received: 'success', cancelled: 'muted' };
export const SOURCE_LABELS: Record<string, string> = { manual: 'Raised by hand', reorder: 'Reorder check', work_order: 'From a work order' };
export const UNITS = ['pcs', 'set', 'box', 'pair', 'm', 'kg', 'l', 'roll', 'can', 'pack'];

function params(filters: object, skip: string[] = []): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined && value !== null && value !== '' && !skip.includes(key)) p = p.set(key, String(value));
  return p;
}

@Injectable({ providedIn: 'root' })
export class InventoryApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private get url(): string { return `${this.base}/inventory`; }

  kpis(): Observable<InventoryKpis> { return this.http.get<InventoryKpis>(`${this.url}/kpis`); }
  options(): Observable<InventoryOptions> { return this.http.get<InventoryOptions>(`${this.url}/options`); }

  items(f: ItemFilters): Observable<Paged<ItemListItem>> { return this.http.get<Paged<ItemListItem>>(`${this.url}/items`, { params: params(f) }); }
  exportItems(f: ItemFilters): Observable<Blob> { return this.http.get(`${this.url}/items/export.csv`, { params: params(f, ['page', 'pageSize']), responseType: 'blob' }); }
  item(id: string): Observable<ItemDetail> { return this.http.get<ItemDetail>(`${this.url}/items/${id}`); }
  saveItem(body: ItemBody, id?: string): Observable<ItemDetail> {
    return id ? this.http.put<ItemDetail>(`${this.url}/items/${id}`, body) : this.http.post<ItemDetail>(`${this.url}/items`, body);
  }
  changeStock(id: string, body: StockChange): Observable<ItemDetail> { return this.http.post<ItemDetail>(`${this.url}/items/${id}/stock`, body); }
  movements(f: MovementFilters): Observable<Paged<Movement>> { return this.http.get<Paged<Movement>>(`${this.url}/movements`, { params: params(f) }); }

  stores(): Observable<Store[]> { return this.http.get<Store[]>(`${this.url}/stores`); }
  saveStore(body: StoreBody, id?: string): Observable<Store> {
    return id ? this.http.put<Store>(`${this.url}/stores/${id}`, body) : this.http.post<Store>(`${this.url}/stores`, body);
  }

  requests(f: PurchaseFilters): Observable<Paged<PrListItem>> { return this.http.get<Paged<PrListItem>>(`${this.url}/purchase-requests`, { params: params(f) }); }
  request(id: string): Observable<PrDetail> { return this.http.get<PrDetail>(`${this.url}/purchase-requests/${id}`); }
  saveRequest(body: PrBody, id?: string): Observable<PrDetail> {
    return id ? this.http.put<PrDetail>(`${this.url}/purchase-requests/${id}`, body) : this.http.post<PrDetail>(`${this.url}/purchase-requests`, body);
  }
  requestStep(id: string, step: 'submit' | 'cancel'): Observable<PrDetail> { return this.http.post<PrDetail>(`${this.url}/purchase-requests/${id}/${step}`, {}); }
  decide(id: string, decision: 'approved' | 'rejected', note: string | null): Observable<PrDetail> {
    return this.http.post<PrDetail>(`${this.url}/purchase-requests/${id}/decide`, { Decision: decision, Note: note });
  }
  order(id: string, body: { VendorId: string; StoreId: string | null; ExpectedDate: string | null; TaxPercent: number }): Observable<PoDetail> {
    return this.http.post<PoDetail>(`${this.url}/purchase-requests/${id}/order`, body);
  }

  orders(f: PurchaseFilters): Observable<Paged<PoListItem>> { return this.http.get<Paged<PoListItem>>(`${this.url}/purchase-orders`, { params: params(f) }); }
  exportOrders(f: PurchaseFilters): Observable<Blob> { return this.http.get(`${this.url}/purchase-orders/export.csv`, { params: params(f, ['page', 'pageSize']), responseType: 'blob' }); }
  purchaseOrder(id: string): Observable<PoDetail> { return this.http.get<PoDetail>(`${this.url}/purchase-orders/${id}`); }
  saveOrder(body: PoBody, id?: string): Observable<PoDetail> {
    return id ? this.http.put<PoDetail>(`${this.url}/purchase-orders/${id}`, body) : this.http.post<PoDetail>(`${this.url}/purchase-orders`, body);
  }
  orderStep(id: string, step: 'send' | 'cancel'): Observable<PoDetail> { return this.http.post<PoDetail>(`${this.url}/purchase-orders/${id}/${step}`, {}); }
  /** Emails the draft order to the vendor, then marks it sent (owner question 12). */
  emailOrder(id: string): Observable<PoDetail> { return this.http.post<PoDetail>(`${this.url}/purchase-orders/${id}/send`, { Email: true }); }
  receive(id: string, body: { Lines: { PoLineId: string; Quantity: number }[]; Note: string | null; InvoiceFileId: string | null }): Observable<PoDetail> {
    return this.http.post<PoDetail>(`${this.url}/purchase-orders/${id}/receive`, body);
  }

  // Parts on a work order (WorkOrdersController)
  addPart(taskId: string, body: { ItemId: string; StoreId: string; Quantity: number }): Observable<WorkOrderDetail> {
    return this.http.post<WorkOrderDetail>(`${this.base}/work-orders/${taskId}/parts`, body);
  }
  movePart(taskId: string, partId: string, step: 'issue' | 'return', quantity: number | null): Observable<WorkOrderDetail> {
    return this.http.post<WorkOrderDetail>(`${this.base}/work-orders/${taskId}/parts/${partId}/${step}`, { Quantity: quantity });
  }
  removePart(taskId: string, partId: string): Observable<WorkOrderDetail> { return this.http.delete<WorkOrderDetail>(`${this.base}/work-orders/${taskId}/parts/${partId}`); }
}

/** "12.5" without trailing zeros, Indian grouping. */
export function qty(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) return '—';
  return value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

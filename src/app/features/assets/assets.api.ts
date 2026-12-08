import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';
import { OptionItem, Paged, WorkOrderListItem } from '../maintenance/work-orders.api';
import { PmPlan } from '../maintenance/plans/pm-plans.api';

// /api/v1/assets (PascalCase JSON, see backend AssetDtos.cs).

export type AssetStatus = 'active' | 'maintenance' | 'pending' | 'inactive' | 'retired';
export type MaintenanceState = 'overdue' | 'service_due' | 'due_soon' | 'up_to_date' | 'none';

export interface AssetListItem {
  Id: string; AssetCode: string; Name: string; ParentId: string | null; ParentName: string | null; ChildCount: number;
  CategoryId: string | null; CategoryName: string | null; BuildingId: string; BuildingName: string | null;
  FloorId: string | null; FloorLabel: string | null; LocationText: string | null; PinX: number | null; PinY: number | null;
  BrandModel: string | null; SerialNo: string | null; Status: AssetStatus; Criticality: string;
  AssignedTo: string | null; AssigneeName: string | null; TeamId: string | null; TeamName: string | null;
  PurchaseDate: string | null; PurchaseValue: number | null; WarrantyUntil: string | null; NextServiceDue: string | null;
  AmcId: string | null; AmcNo: string | null; AmcEnds: string | null; PhotoFileId: string | null;
  OpenWorkOrders: number; PendingPayment: number; MaintenanceState: MaintenanceState; UpdatedAt: string;
}

export interface AssetKpis {
  Total: number; Categories: number; Active: number; UnderService: number; WarrantyExpiring30: number;
  ServiceOverdue: number; AssetValue: number; PaymentPending: number;
}

export interface MeterReading { Id: string; Value: number; ReadAt: string; Source: string; ByName: string | null; Note: string | null; }
export interface MeterPlan { Id: string; Title: string; MeterInterval: number | null; MeterNextAt: number | null; Active: boolean; }
export interface AssetMeter {
  Id: string; Name: string; Unit: string; ReadingType: 'cumulative' | 'gauge'; LatestValue: number | null; LatestReadAt: string | null;
  Active: boolean; Recent: MeterReading[]; Plans: MeterPlan[];
}
export interface AssetDocument {
  Id: string; FileId: string; Kind: string; Title: string; ExpiresOn: string | null; Filename: string; MimeType: string;
  SizeBytes: number; CreatedAt: string; Url: string | null;
}
export interface AssetPurchase {
  Id: string; AssetId: string; AssetCode: string | null; AssetName: string | null; VendorId: string | null; VendorName: string | null;
  Amount: number; PaymentStatus: 'pending' | 'paid'; PaidOn: string | null; InvoiceFileId: string | null; InvoiceUrl: string | null; CreatedAt: string;
}
export interface AssetCost { Purchase: number; Maintenance: number; Labour: number; WorkOrders: number; OpenWorkOrders: number; Total: number; }
export interface AssetDetail {
  Asset: AssetListItem; Notes: string | null; SpaceId: string | null; QrToken: string; PhotoUrl: string | null;
  Path: OptionItem[]; Children: AssetListItem[]; Meters: AssetMeter[]; Documents: AssetDocument[]; Purchases: AssetPurchase[];
  WorkOrders: WorkOrderListItem[]; Plans: PmPlan[]; Cost: AssetCost; Parts: AssetPartUsed[];
}
/** Spare parts used on the asset's work orders, issued minus returned (owner question 9). */
export interface AssetPartUsed { ItemId: string; Sku: string; Name: string; Unit: string; Quantity: number; Cost: number; WorkOrders: number; LastUsedAt: string; }
export interface AssetBody {
  AssetCode: string | null; Name: string; ParentId: string | null; CategoryId: string | null; BuildingId: string; FloorId: string | null;
  SpaceId: string | null; LocationText: string | null; PinX: number | null; PinY: number | null; BrandModel: string | null; SerialNo: string | null;
  Status: AssetStatus; Criticality: string; AssignedTo: string | null; TeamId: string | null; PurchaseDate: string | null;
  PurchaseValue: number | null; WarrantyUntil: string | null; AmcId: string | null; PhotoFileId: string | null; Notes: string | null;
}
export interface AssetOptions {
  Buildings: OptionItem[]; Floors: OptionItem[]; Categories: OptionItem[]; People: OptionItem[]; Teams: OptionItem[];
  Vendors: OptionItem[]; Amcs: OptionItem[]; Assets: OptionItem[];
}
export interface FloorPlan { FloorId: string; Label: string; BuildingId: string; PlanFileId: string | null; PlanUrl: string | null; Assets: AssetListItem[]; }
export interface AssetFilters {
  page?: number; pageSize?: number; search?: string; buildingId?: string; floorId?: string; categoryId?: string; status?: string;
  maintenance?: string; payment?: string; warranty?: string; parent?: string; criticality?: string; sort?: string;
}
export interface PurchaseFilters { page?: number; pageSize?: number; payment?: string; vendorId?: string; buildingId?: string; search?: string; }
export interface ReadingResult { Meter: AssetMeter; RaisedWorkOrders: string[]; }
export interface PublicAssetInfo { Name: string; AssetCode: string; BuildingName: string | null; FloorLabel: string | null; LocationText: string | null; OpenRequests: number; OrgName: string; }

export const ASSET_STATUS_LABELS: Record<AssetStatus, string> = {
  active: 'Active', maintenance: 'Under service', pending: 'Not installed yet', inactive: 'Inactive', retired: 'Retired'
};
export const ASSET_STATUS_TONE: Record<AssetStatus, string> = {
  active: 'success', maintenance: 'warning', pending: 'info', inactive: 'muted', retired: 'muted'
};
export const MAINTENANCE_LABELS: Record<MaintenanceState, string> = {
  overdue: 'Service overdue', service_due: 'Service due', due_soon: 'Due soon', up_to_date: 'Up to date', none: 'No schedule'
};
export const MAINTENANCE_TONE: Record<MaintenanceState, string> = {
  overdue: 'error', service_due: 'warning', due_soon: 'info', up_to_date: 'success', none: 'muted'
};
export const DOCUMENT_KINDS = [
  { value: 'manual', label: 'Manual' }, { value: 'warranty', label: 'Warranty card' }, { value: 'invoice', label: 'Invoice' },
  { value: 'certificate', label: 'Certificate' }, { value: 'photo', label: 'Photo' }, { value: 'drawing', label: 'Drawing' },
  { value: 'other', label: 'Other' }
];

function params(filters: object, skip: string[] = []): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined && value !== null && value !== '' && !skip.includes(key)) p = p.set(key, String(value));
  return p;
}

@Injectable({ providedIn: 'root' })
export class AssetsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  list(filters: AssetFilters): Observable<Paged<AssetListItem>> { return this.http.get<Paged<AssetListItem>>(`${this.base}/assets`, { params: params(filters) }); }
  kpis(buildingId?: string): Observable<AssetKpis> {
    return this.http.get<AssetKpis>(`${this.base}/assets/kpis`, { params: buildingId ? new HttpParams().set('building_id', buildingId) : undefined });
  }
  options(): Observable<AssetOptions> { return this.http.get<AssetOptions>(`${this.base}/assets/options`); }
  exportCsv(filters: AssetFilters): Observable<Blob> {
    return this.http.get(`${this.base}/assets/export.csv`, { params: params(filters, ['page', 'pageSize']), responseType: 'blob' });
  }
  get(id: string): Observable<AssetDetail> { return this.http.get<AssetDetail>(`${this.base}/assets/${id}`); }
  save(body: AssetBody, id?: string): Observable<AssetDetail> {
    return id ? this.http.put<AssetDetail>(`${this.base}/assets/${id}`, body) : this.http.post<AssetDetail>(`${this.base}/assets`, body);
  }
  remove(id: string): Observable<unknown> { return this.http.delete(`${this.base}/assets/${id}`); }
  newQr(id: string): Observable<AssetDetail> { return this.http.post<AssetDetail>(`${this.base}/assets/${id}/qr`, {}); }
  scan(token: string): Observable<{ AssetId: string }> { return this.http.get<{ AssetId: string }>(`${this.base}/assets/scan/${token}`); }

  saveMeter(assetId: string, body: { Name: string; Unit: string; ReadingType: string; Active: boolean }, meterId?: string): Observable<AssetDetail> {
    return meterId ? this.http.put<AssetDetail>(`${this.base}/assets/${assetId}/meters/${meterId}`, body)
      : this.http.post<AssetDetail>(`${this.base}/assets/${assetId}/meters`, body);
  }
  removeMeter(assetId: string, meterId: string): Observable<AssetDetail> { return this.http.delete<AssetDetail>(`${this.base}/assets/${assetId}/meters/${meterId}`); }
  reading(meterId: string, body: { Value: number; ReadAt?: string | null; Note?: string | null }): Observable<ReadingResult> {
    return this.http.post<ReadingResult>(`${this.base}/meters/${meterId}/readings`, body);
  }
  addDocument(assetId: string, body: { FileId: string; Kind: string; Title?: string | null; ExpiresOn?: string | null }): Observable<AssetDetail> {
    return this.http.post<AssetDetail>(`${this.base}/assets/${assetId}/documents`, body);
  }
  removeDocument(assetId: string, documentId: string): Observable<AssetDetail> { return this.http.delete<AssetDetail>(`${this.base}/assets/${assetId}/documents/${documentId}`); }

  purchases(filters: PurchaseFilters): Observable<Paged<AssetPurchase>> { return this.http.get<Paged<AssetPurchase>>(`${this.base}/asset-purchases`, { params: params(filters) }); }
  savePurchase(body: { AssetId: string; VendorId: string | null; Amount: number; PaymentStatus: string; PaidOn?: string | null; InvoiceFileId?: string | null }, id?: string): Observable<AssetPurchase> {
    return id ? this.http.put<AssetPurchase>(`${this.base}/asset-purchases/${id}`, body) : this.http.post<AssetPurchase>(`${this.base}/asset-purchases`, body);
  }

  floorPlan(floorId: string): Observable<FloorPlan> { return this.http.get<FloorPlan>(`${this.base}/floors/${floorId}/plan`); }
  setFloorPlan(floorId: string, fileId: string): Observable<FloorPlan> { return this.http.put<FloorPlan>(`${this.base}/floors/${floorId}/plan`, { FileId: fileId }); }

  publicInfo(token: string): Observable<PublicAssetInfo> { return this.http.get<PublicAssetInfo>(`${this.base}/public/assets/${token}`); }
  publicRequest(token: string, body: { Description: string; Name?: string; Email?: string; Phone?: string; Website?: string }): Observable<{ Reference: string; Message: string }> {
    return this.http.post<{ Reference: string; Message: string }>(`${this.base}/public/assets/${token}/requests`, body);
  }
}

/** Address printed in a QR label. */
export function qrUrl(token: string): string { return `${location.origin}/q/${token}`; }

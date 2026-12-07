import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';
import { OptionItem, Paged } from '../maintenance/work-orders.api';

// /api/v1/vendors and /api/v1/contracts (PascalCase JSON, see VendorDtos.cs).

export interface VendorListItem {
  Id: string; Name: string; ServiceType: string | null; ContactName: string | null; Phone: string | null; Email: string | null; City: string | null;
  Status: 'active' | 'inactive'; OpenWorkOrders: number; CompletedWorkOrders: number; OnTimeRate: number | null; AverageRating: number | null;
  Spend: number; ActiveContracts: number; NextContractEnd: string | null;
}
export interface VendorBody {
  Name: string; ServiceType: string | null; ContactName: string | null; Phone: string | null; Email: string | null; Gstin: string | null;
  Address: string | null; City: string | null; PaymentTerms: number | null; Notes: string | null; Status: 'active' | 'inactive';
}
export interface VendorScorecard {
  WorkOrders: number; Open: number; Completed: number; Overdue: number; OnTimeRate: number | null; AverageRating: number | null; Ratings: number;
  AverageHours: number | null; WorkOrderSpend: number; PurchaseSpend: number; ContractValue: number;
}
export interface VendorWorkOrder {
  Id: string; TaskNo: string; Title: string; Status: string; Priority: string; BuildingName: string | null; DueDate: string | null;
  CompletedAt: string | null; OnTime: boolean | null; Rating: number | null; ActualCost: number | null;
}
export interface VendorDetail extends VendorBody {
  Id: string; CreatedAt: string; Score: VendorScorecard; Contracts: Contract[]; WorkOrders: VendorWorkOrder[];
  PurchaseOrders: { Id: string; PoNo: string; Status: string; OrderDate: string | null; Total: number }[]; Assets: OptionItem[];
}
export type ContractType = 'amc' | 'service' | 'supply' | 'other';
export type ContractState = 'upcoming' | 'active' | 'expiring' | 'expired' | 'renewed';
export interface Contract {
  Id: string; VendorId: string; VendorName: string | null; ContractNo: string | null; Title: string | null; ContractType: ContractType;
  BuildingId: string | null; BuildingName: string | null; StartDate: string; EndDate: string; AnnualCost: number; VisitsPerYear: number | null;
  NoticeDays: number; AutoRenew: boolean; Terms: string | null; FileId: string | null; FileUrl: string | null; State: ContractState;
  DaysLeft: number; NoticeBy: string; AssetCount: number;
}
export interface ContractBody {
  VendorId: string; ContractNo: string | null; Title: string; ContractType: ContractType; BuildingId: string | null; StartDate: string; EndDate: string;
  AnnualCost: number; VisitsPerYear: number | null; NoticeDays: number; AutoRenew: boolean; Terms: string | null; FileId: string | null; AssetIds: string[];
}
export interface VendorKpis {
  Active: number; ActiveContracts: number; ExpiringContracts: number; ExpiredContracts: number; ContractValue: number; Spend: number; OpenWorkOrders: number;
}

export const CONTRACT_TYPES: Record<ContractType, string> = { amc: 'AMC', service: 'Service', supply: 'Supply', other: 'Other' };
export const CONTRACT_STATE: Record<ContractState, string> = { upcoming: 'Starts later', active: 'Active', expiring: 'Ending soon', expired: 'Ended', renewed: 'Renewed' };
export const CONTRACT_TONE: Record<ContractState, string> = { upcoming: 'info', active: 'success', expiring: 'warning', expired: 'muted', renewed: 'muted' };

function params(filters: object): HttpParams {
  let p = new HttpParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined && value !== null && value !== '') p = p.set(key, String(value));
  return p;
}

@Injectable({ providedIn: 'root' })
export class VendorsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  list(f: { page?: number; pageSize?: number; search?: string; status?: string; serviceType?: string; sort?: string }): Observable<Paged<VendorListItem>> {
    return this.http.get<Paged<VendorListItem>>(`${this.base}/vendors`, { params: params(f) });
  }
  kpis(): Observable<VendorKpis> { return this.http.get<VendorKpis>(`${this.base}/vendors/kpis`); }
  serviceTypes(): Observable<string[]> { return this.http.get<string[]>(`${this.base}/vendors/service-types`); }
  get(id: string): Observable<VendorDetail> { return this.http.get<VendorDetail>(`${this.base}/vendors/${id}`); }
  save(body: VendorBody, id?: string): Observable<VendorDetail> {
    return id ? this.http.put<VendorDetail>(`${this.base}/vendors/${id}`, body) : this.http.post<VendorDetail>(`${this.base}/vendors`, body);
  }
  remove(id: string): Observable<boolean> { return this.http.delete<boolean>(`${this.base}/vendors/${id}`); }

  contracts(f: { page?: number; pageSize?: number; vendorId?: string; buildingId?: string; type?: string; state?: string; search?: string }): Observable<Paged<Contract>> {
    return this.http.get<Paged<Contract>>(`${this.base}/contracts`, { params: params(f) });
  }
  contractAssets(id: string): Observable<string[]> { return this.http.get<string[]>(`${this.base}/contracts/${id}/assets`); }
  saveContract(body: ContractBody, id?: string): Observable<Contract> {
    return id ? this.http.put<Contract>(`${this.base}/contracts/${id}`, body) : this.http.post<Contract>(`${this.base}/contracts`, body);
  }
  renew(id: string, body: { EndDate: string; AnnualCost: number | null; FileId: string | null }): Observable<Contract> {
    return this.http.post<Contract>(`${this.base}/contracts/${id}/renew`, body);
  }
  removeContract(id: string): Observable<boolean> { return this.http.delete<boolean>(`${this.base}/contracts/${id}`); }
}

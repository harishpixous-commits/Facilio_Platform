import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export interface BuildingListItem {
  Id: string;
  Name: string;
  Code: string | null;
  Address: string | null;
  City: string | null;
  TotalFloors: number;
  TotalSpaces: number;
  OccupiedSpaces: number;
  AvailableSpaces: number;
  MaintenanceOpen: number;
  Status: string;
  CreatedAt: string;
}

export interface BuildingDetail {
  Id: string;
  Name: string;
  Code: string | null;
  Type: string | null;
  Address: string | null;
  City: string | null;
  State: string | null;
  Pincode: string | null;
  GstNo: string | null;
  ContactName: string | null;
  ContactPhone: string | null;
  ContactEmail: string | null;
  TotalFloors: number;
  TotalSpaces: number;
  OccupiedSpaces: number;
  AvailableSpaces: number;
  TotalAreaSqft: number;
  OccupiedAreaSqft: number;
  MaintenanceOpen: number;
  Status: string;
  CreatedAt: string;
}

export interface FloorItem {
  Id: string;
  BuildingId: string;
  LevelNo: number;
  Label: string;
  TotalRooms: number;
  OccupiedRooms: number;
  AvailableRooms: number;
  MaintenanceCount: number;
  Status: string;
}

export interface SpaceListItem {
  Id: string;
  Code: string;
  BuildingId: string;
  BuildingName: string | null;
  FloorId: string | null;
  FloorLabel: string | null;
  SpaceType: string | null;
  AreaSqft: number;
  BaseRent: number;
  Status: string;
  CurrentCustomerName: string | null;
  LeaseEndDate: string | null;
  VacantSince: string | null;
}

export interface SpaceKpis {
  Total: number;
  Occupied: number;
  Available: number;
  Reserved: number;
  Maintenance: number;
  TotalAreaSqft: number;
  OccupiedAreaSqft: number;
  OccupancyPercent: number;
  MonthlyRevenue: number;
}

/** A ranked available-space suggestion from GET /allocations/matches. */
export interface AllocationMatch {
  Id: string;
  Code: string;
  BuildingId: string;
  AreaSqft: number;
  BaseRent: number;
  Status: string;
  Score: number;
  Reason: string | null;
}

/** Space allocation draft/confirmation as returned by POST /allocations. */
export interface SpaceAllocationResult {
  Id: string;
  CustomerId: string;
  SpaceId: string;
  QuotationId: string | null;
  RequirementId: string | null;
  ApprovalRequestId: string | null;
  Status: string;
  AllocatedAt: string | null;
}

export interface AllocationSummary {
  TotalAllocations: number;
  Active: number;
  Draft: number;
  Cancelled: number;
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

export interface BuildingKpis {
  TotalFloors: number;
  OccupiedSpaces: number;
  AvailableSpaces: number;
  StaffPresent: number;
  MaintenanceOpen: number;
  TicketsOpen: number;
}

@Injectable({ providedIn: 'root' })
export class BuildingsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  list(filters: { page?: number; pageSize?: number; search?: string }): Observable<Paged<BuildingListItem>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    return this.http.get<Paged<BuildingListItem>>(`${this.base}/buildings`, { params });
  }

  get(id: string): Observable<BuildingDetail> {
    return this.http.get<BuildingDetail>(`${this.base}/buildings/${id}`);
  }

  create(body: Partial<BuildingDetail>): Observable<BuildingDetail> {
    return this.http.post<BuildingDetail>(`${this.base}/buildings`, body);
  }

  update(id: string, body: Partial<BuildingDetail>): Observable<BuildingDetail> {
    return this.http.put<BuildingDetail>(`${this.base}/buildings/${id}`, body);
  }

  // Spaces
  spaces(filters: { page?: number; pageSize?: number; search?: string; buildingId?: string; status?: string }): Observable<Paged<SpaceListItem>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.search) params = params.set('search', filters.search);
    if (filters.buildingId) params = params.set('building_id', filters.buildingId);
    if (filters.status) params = params.set('status', filters.status);
    return this.http.get<Paged<SpaceListItem>>(`${this.base}/spaces`, { params });
  }

  getSpace(id: string): Observable<SpaceListItem> {
    return this.http.get<SpaceListItem>(`${this.base}/spaces/${id}`);
  }

  createSpace(body: Record<string, unknown>): Observable<SpaceListItem> {
    return this.http.post<SpaceListItem>(`${this.base}/spaces`, body);
  }

  updateSpace(id: string, body: Record<string, unknown>): Observable<SpaceListItem> {
    return this.http.put<SpaceListItem>(`${this.base}/spaces/${id}`, body);
  }

  // Allocations
  allocationSummary(): Observable<AllocationSummary> {
    return this.http.get<AllocationSummary>(`${this.base}/allocations`);
  }

  allocationMatches(filters: { area?: number; spaceTypeId?: string; floorId?: string; buildingId?: string }): Observable<AllocationMatch[]> {
    let params = new HttpParams();
    if (filters.area) params = params.set('area', filters.area);
    if (filters.spaceTypeId) params = params.set('space_type_id', filters.spaceTypeId);
    if (filters.floorId) params = params.set('floor_id', filters.floorId);
    if (filters.buildingId) params = params.set('building_id', filters.buildingId);
    return this.http.get<AllocationMatch[]>(`${this.base}/allocations/matches`, { params });
  }

  createAllocation(body: { CustomerId: string; SpaceId: string; QuotationId?: string; RequirementId?: string }): Observable<SpaceAllocationResult> {
    return this.http.post<SpaceAllocationResult>(`${this.base}/allocations`, body);
  }

  confirmAllocation(id: string, body: {
    CreateLease: boolean; LeaseTermMonths: number; StartDate?: string;
    MonthlyRent: number; SecurityDeposit: number;
  }): Observable<SpaceAllocationResult> {
    return this.http.post<SpaceAllocationResult>(`${this.base}/allocations/${id}/confirm`, body);
  }

  cancelAllocation(id: string): Observable<unknown> {
    return this.http.post(`${this.base}/allocations/${id}/cancel`, {});
  }

  exportCsv(type: 'buildings' | 'spaces', filters: Record<string, string> = {}): Observable<Blob> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filters)) if (v) params = params.set(k, v);
    return this.http.get(`${this.base}/reports/${type}/export?format=csv`, { params, responseType: 'blob' });
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export interface ParkingZone {
  Id: string;
  BuildingId: string;
  BuildingName: string | null;
  ZoneCode: string;
  LevelLabel: string | null;
  TotalSlots: number;
  OccupiedSlots: number;
  AvailableSlots: number;
  EvSlots: number;
}

export interface ParkingSlot {
  Id: string;
  ZoneId: string;
  ZoneCode: string | null;
  SlotNo: string;
  VehicleType: string;
  IsEv: boolean;
  IsVip: boolean;
  Status: string;
  HourlyRate: number;
  AllocatedTo: string | null;
  VehicleNo: string | null;
}

export interface ParkingAllocation {
  Id: string;
  SlotId: string;
  SlotNo: string | null;
  ZoneCode: string | null;
  CustomerId: string | null;
  CustomerName: string | null;
  LeaseId: string | null;
  PersonName: string | null;
  VehicleNo: string | null;
  Status: string;
  StartDate: string | null;
  EndDate: string | null;
  PaymentStatus: string;
}

export interface ParkingKpis {
  TotalSlots: number;
  Occupied: number;
  Available: number;
  Reserved: number;
  EvSlots: number;
  OccupancyPercent: number;
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

@Injectable({ providedIn: 'root' })
export class ParkingApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  zones(buildingId?: string): Observable<ParkingZone[]> {
    const params = buildingId ? new HttpParams().set('building_id', buildingId) : undefined;
    return this.http.get<ParkingZone[]>(`${this.base}/parking/zones`, { params });
  }

  slots(filters: { page?: number; pageSize?: number; zoneId?: string; status?: string; buildingId?: string }): Observable<Paged<ParkingSlot>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.zoneId) params = params.set('zone_id', filters.zoneId);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.buildingId) params = params.set('building_id', filters.buildingId);
    return this.http.get<Paged<ParkingSlot>>(`${this.base}/parking/slots`, { params });
  }

  kpis(buildingId?: string): Observable<ParkingKpis> {
    const params = buildingId ? new HttpParams().set('building_id', buildingId) : undefined;
    return this.http.get<ParkingKpis>(`${this.base}/parking/kpis`, { params });
  }

  allocations(filters: { page?: number; pageSize?: number; buildingId?: string; status?: string }): Observable<Paged<ParkingAllocation>> {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', filters.page);
    if (filters.pageSize) params = params.set('page_size', filters.pageSize);
    if (filters.buildingId) params = params.set('building_id', filters.buildingId);
    if (filters.status) params = params.set('status', filters.status);
    return this.http.get<Paged<ParkingAllocation>>(`${this.base}/parking/allocations`, { params });
  }

  createAllocation(body: {
    SlotId: string; CustomerId?: string; LeaseId?: string;
    PersonName?: string; VehicleNo?: string; StartDate?: string; EndDate?: string;
  }): Observable<ParkingAllocation> {
    return this.http.post<ParkingAllocation>(`${this.base}/parking/allocations`, body);
  }

  cancelAllocation(id: string): Observable<unknown> {
    return this.http.post(`${this.base}/parking/allocations/${id}/cancel`, {});
  }
}

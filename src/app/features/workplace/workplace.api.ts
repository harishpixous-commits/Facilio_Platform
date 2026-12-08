import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';
import type { OptionItem, Paged } from '../maintenance/work-orders.api';

// Shapes of /api/v1/visitors, /api/v1/bookings and /api/v1/booking-resources (backend WorkplaceDtos.cs, V051).

export type VisitorStatus = 'expected' | 'checked_in' | 'checked_out' | 'cancelled' | 'no_show';
export type VisitorAction = 'check_in' | 'check_out' | 'cancel';
export type VisitorView = 'today' | 'upcoming' | 'onsite' | 'history';

export const VISITOR_STATUS: Record<VisitorStatus, string> = {
  expected: 'Expected', checked_in: 'On site', checked_out: 'Checked out', cancelled: 'Cancelled', no_show: 'No-show'
};
export const VISITOR_TONE: Record<VisitorStatus, string> = {
  expected: 'info', checked_in: 'success', checked_out: 'muted', cancelled: 'muted', no_show: 'warning'
};
export const PURPOSES: { key: string; label: string }[] = [
  { key: 'meeting', label: 'Meeting' }, { key: 'interview', label: 'Interview' }, { key: 'delivery', label: 'Delivery' },
  { key: 'contractor', label: 'Contractor' }, { key: 'vendor', label: 'Vendor' }, { key: 'guest', label: 'Guest' }, { key: 'other', label: 'Other' }
];

export interface Visitor {
  Id: string;
  VisitorNo: string;
  BuildingId: string;
  BuildingName: string | null;
  FullName: string;
  Phone: string | null;
  Email: string | null;
  CompanyName: string | null;
  Purpose: string;
  HostUserId: string | null;
  HostCustomerId: string | null;
  HostLabel: string | null;
  ExpectedAt: string;
  ExpectedUntil: string | null;
  Status: VisitorStatus;
  VehicleNo: string | null;
  Notes: string | null;
  CheckedInAt: string | null;
  CheckedOutAt: string | null;
  CancelReason: string | null;
  Overstaying: boolean;
  Late: boolean;
  BadgeToken: string;
  Actions: VisitorAction[];
}

export interface VisitorKpis { ExpectedToday: number; OnSite: number; CheckedOutToday: number; Overstaying: number; NoShowsThisWeek: number; }
export interface VisitorOptions { Buildings: OptionItem[]; Hosts: OptionItem[]; Companies: OptionItem[]; }

export interface VisitorFilters { view?: VisitorView; buildingId?: string | null; status?: string; search?: string; from?: string; to?: string; page?: number; }

export interface VisitorCreate {
  BuildingId: string | null;
  FullName: string;
  Phone?: string | null;
  Email?: string | null;
  CompanyName?: string | null;
  Purpose: string;
  HostUserId?: string | null;
  HostCustomerId?: string | null;
  HostName?: string | null;
  ExpectedAt?: string | null;
  ExpectedUntil?: string | null;
  VehicleNo?: string | null;
  Notes?: string | null;
  CheckInNow: boolean;
  SendPass: boolean;
}

export interface VisitorPass {
  Id: string; VisitorNo: string; FullName: string; CompanyName: string | null; HostLabel: string | null; BuildingName: string | null;
  OrgName: string | null; ExpectedAt: string; ExpectedUntil: string | null; Status: VisitorStatus; BadgeToken: string;
  LogoUrl: string | null; AccentColor: string;
}

export type ResourceKind = 'meeting_room' | 'desk' | 'amenity';
export const KIND_LABEL: Record<ResourceKind, string> = { meeting_room: 'Meeting room', desk: 'Desk', amenity: 'Amenity' };

export interface Resource {
  Id: string; BuildingId: string; BuildingName: string | null; FloorId: string | null; FloorLabel: string | null;
  Name: string; Kind: ResourceKind; Capacity: number; Amenities: string | null; OpenFrom: string; OpenTo: string; MaxHours: number; Active: boolean;
}
export interface ResourceSave {
  BuildingId: string | null; Name: string; Kind: ResourceKind; Capacity: number; Amenities: string | null;
  OpenFrom: string; OpenTo: string; MaxHours: number; Active: boolean;
}

export interface Booking {
  Id: string; BookingNo: string; ResourceId: string; ResourceName: string; BuildingName: string | null; Title: string;
  BookedBy: string; BookedByName: string | null; CustomerId: string | null; CustomerName: string | null;
  StartsAt: string; EndsAt: string; Attendees: number; Notes: string | null; Status: 'confirmed' | 'cancelled'; CancelReason: string | null; CanCancel: boolean;
}
export interface BookingDay { Date: string; DayStartUtc: string; DayEndUtc: string; Resources: Resource[]; Bookings: Booking[]; }
export interface BookingKpis { BookingsToday: number; RoomsFreeNow: number; RoomsTotal: number; MyUpcoming: number; UtilisationToday: number; }
export interface BookingCreate { ResourceId: string; Title: string; StartsAt: string; EndsAt: string; Attendees: number; CustomerId?: string | null; Notes?: string | null; }

@Injectable({ providedIn: 'root' })
export class WorkplaceApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  private params(values: Record<string, string | number | boolean | null | undefined>): HttpParams {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(values)) if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
    return p;
  }

  // visitors
  visitors(f: VisitorFilters): Observable<Paged<Visitor>> {
    return this.http.get<Paged<Visitor>>(`${this.base}/visitors`, { params: this.params({ ...f, pageSize: 50 }) });
  }
  visitorKpis(buildingId?: string | null): Observable<VisitorKpis> {
    return this.http.get<VisitorKpis>(`${this.base}/visitors/kpis`, { params: this.params({ buildingId }) });
  }
  visitorOptions(): Observable<VisitorOptions> { return this.http.get<VisitorOptions>(`${this.base}/visitors/options`); }
  visitor(id: string): Observable<Visitor> { return this.http.get<Visitor>(`${this.base}/visitors/${id}`); }
  register(body: VisitorCreate): Observable<Visitor> { return this.http.post<Visitor>(`${this.base}/visitors`, body); }
  act(id: string, action: VisitorAction, reason?: string): Observable<Visitor> {
    return this.http.post<Visitor>(`${this.base}/visitors/${id}/${action.replace('_', '-')}`, { Reason: reason ?? null });
  }
  exportVisitors(f: VisitorFilters): Observable<Blob> {
    return this.http.get(`${this.base}/visitors/export`, { params: this.params({ ...f }), responseType: 'blob' });
  }
  pass(token: string): Observable<VisitorPass> { return this.http.get<VisitorPass>(`${this.base}/public/visit/${token}`); }

  // bookings
  resources(buildingId?: string | null, all = false): Observable<Resource[]> {
    return this.http.get<Resource[]>(`${this.base}/booking-resources`, { params: this.params({ buildingId, all }) });
  }
  saveResource(id: string | null, body: ResourceSave): Observable<Resource> {
    return id ? this.http.put<Resource>(`${this.base}/booking-resources/${id}`, body) : this.http.post<Resource>(`${this.base}/booking-resources`, body);
  }
  day(date: string, buildingId?: string | null, kind?: string | null): Observable<BookingDay> {
    return this.http.get<BookingDay>(`${this.base}/bookings`, { params: this.params({ date, buildingId, kind }) });
  }
  mine(): Observable<Booking[]> { return this.http.get<Booking[]>(`${this.base}/bookings`, { params: this.params({ mine: true }) }); }
  bookingKpis(buildingId?: string | null): Observable<BookingKpis> {
    return this.http.get<BookingKpis>(`${this.base}/bookings/kpis`, { params: this.params({ buildingId }) });
  }
  book(body: BookingCreate): Observable<Booking> { return this.http.post<Booking>(`${this.base}/bookings`, body); }
  cancelBooking(id: string, reason?: string): Observable<Booking> {
    return this.http.post<Booking>(`${this.base}/bookings/${id}/cancel`, { Reason: reason ?? null });
  }
}

import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../core/api/api.config';

export interface Vendor {
  Id: string;
  Name: string;
  ServiceType: string | null;
  ContactName: string | null;
  Phone: string | null;
  Email: string | null;
  Gstin: string | null;
  Status: string;
  CreatedAt: string;
  UpdatedAt: string;
}

export interface VendorBody {
  Name: string;
  ServiceType: string | null;
  ContactName: string | null;
  Phone: string | null;
  Email: string | null;
  Gstin: string | null;
  Status: string;
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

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

  list(page = 1, pageSize = 20, search = ''): Observable<Paged<Vendor>> {
    return this.http.get<Paged<Vendor>>(`${this.base}/vendors`, { params: params({ page, page_size: pageSize, search }) });
  }
  get(id: string): Observable<Vendor> { return this.http.get<Vendor>(`${this.base}/vendors/${id}`); }
  save(body: VendorBody, id?: string): Observable<Vendor> {
    return id ? this.http.put<Vendor>(`${this.base}/vendors/${id}`, body) : this.http.post<Vendor>(`${this.base}/vendors`, body);
  }
  remove(id: string): Observable<unknown> { return this.http.delete(`${this.base}/vendors/${id}`); }
}

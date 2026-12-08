import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';

// Settings › Organisation (/api/v1/organisation, backend OrgAdminDtos.cs, V053).

export interface OrgModule { Key: string; Label: string; Covers: string; Enabled: boolean; }
export interface NumberFormat {
  DocType: string; Label: string; Prefix: string; Pad: number; Yearly: boolean; Custom: boolean; Example: string; LastIssued: string | null;
}
export interface Branding {
  DisplayName: string; LegalName: string | null; Gstin: string | null; Address: string | null; SupportEmail: string | null;
  SupportPhone: string | null; Website: string | null; LogoFileId: string | null; LogoUrl: string | null; AccentColor: string; EmailFooter: string | null;
}
export type BrandingSave = Omit<Branding, 'LogoUrl'> & { RemoveLogo?: boolean };

@Injectable({ providedIn: 'root' })
export class OrgApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  /** The organisation's name and logo for the console chrome; loaded once, refreshed after a save. */
  readonly brand = signal<Branding | null>(null);
  private requested = false;

  loadBrand(): void {
    if (this.requested) return;
    this.requested = true;
    this.branding().subscribe({ error: () => { this.requested = false; } });
  }

  modules(): Observable<OrgModule[]> { return this.http.get<OrgModule[]>(`${this.base}/organisation/modules`); }
  saveModules(items: { Key: string; Enabled: boolean }[]): Observable<OrgModule[]> {
    return this.http.put<OrgModule[]>(`${this.base}/organisation/modules`, { Items: items });
  }
  numbering(): Observable<NumberFormat[]> { return this.http.get<NumberFormat[]>(`${this.base}/organisation/numbering`); }
  saveNumbering(body: { DocType: string; Prefix?: string; Pad?: number; Yearly?: boolean; Reset?: boolean }): Observable<NumberFormat[]> {
    return this.http.put<NumberFormat[]>(`${this.base}/organisation/numbering`, body);
  }
  branding(): Observable<Branding> {
    return this.http.get<Branding>(`${this.base}/organisation/branding`).pipe(tap(b => this.brand.set(b)));
  }
  saveBranding(body: BrandingSave): Observable<Branding> {
    return this.http.put<Branding>(`${this.base}/organisation/branding`, body).pipe(tap(b => this.brand.set(b)));
  }
}

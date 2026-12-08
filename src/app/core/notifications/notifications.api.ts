import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, Subject, tap } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';

/** Shapes of /api/v1/notifications (PascalCase JSON). */
export type NotificationCategory = 'payments' | 'maintenance' | 'leads' | 'quotations' | 'operations' | 'documents' | 'companies';
export type DigestFrequency = 'realtime' | 'daily' | 'weekly';

export interface NotificationRow {
  Id: string;
  Category: NotificationCategory;
  Title: string;
  Body: string | null;
  EntityType: string | null;
  EntityId: string | null;
  ReadAt: string | null;
  CreatedAt: string;
}

export interface Paged<T> { Items: T[]; Total: number; Page: number; PageSize: number; Pages: number; }

export interface NotificationSetting { Id: string; Digest: DigestFrequency; }

export interface NotificationPreference {
  Category: NotificationCategory;
  Email: boolean;
  Sms: boolean;
  Push: boolean;
  InApp: boolean;
}

export const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  payments: 'Payments',
  maintenance: 'Maintenance',
  leads: 'Leads',
  quotations: 'Quotations',
  operations: 'Operations',
  documents: 'Documents',
  companies: 'Companies'
};

export const DIGEST_LABELS: Record<DigestFrequency, string> = {
  realtime: 'Real-time',
  daily: 'Daily',
  weekly: 'Weekly'
};

@Injectable({ providedIn: 'root' })
export class NotificationsApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  /** Fires after notifications are marked read, so the top bar badge refreshes at once. */
  readonly changed = new Subject<void>();

  list(page = 1, pageSize = 20): Observable<Paged<NotificationRow>> {
    const params = new HttpParams().set('page', page).set('page_size', pageSize);
    return this.http.get<Paged<NotificationRow>>(`${this.base}/notifications`, { params });
  }

  unreadCount(): Observable<{ Count: number }> {
    return this.http.get<{ Count: number }>(`${this.base}/notifications/unread-count`);
  }

  markRead(ids: string[]): Observable<{ updated: number }> {
    return this.http.post<{ updated: number }>(`${this.base}/notifications/read`, { Ids: ids }).pipe(tap(() => this.changed.next()));
  }

  markAllRead(): Observable<{ updated: number }> {
    return this.http.post<{ updated: number }>(`${this.base}/notifications/read-all`, {}).pipe(tap(() => this.changed.next()));
  }

  setting(): Observable<NotificationSetting> {
    return this.http.get<NotificationSetting>(`${this.base}/notifications/settings`);
  }

  saveDigest(digest: DigestFrequency): Observable<NotificationSetting> {
    return this.http.put<NotificationSetting>(`${this.base}/notifications/settings`, { Digest: digest });
  }

  preferences(): Observable<NotificationPreference[]> {
    return this.http.get<NotificationPreference[]>(`${this.base}/notifications/preferences`);
  }

  savePreferences(items: NotificationPreference[]): Observable<NotificationPreference[]> {
    return this.http.put<NotificationPreference[]>(`${this.base}/notifications/preferences`, { Items: items });
  }
}

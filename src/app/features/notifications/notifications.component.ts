import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { catchError, of } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { formatDateTime, relativeTime } from '../../core/format/format';
import {
  CATEGORY_LABELS, NotificationCategory, NotificationRow, NotificationsApi
} from '../../core/notifications/notifications.api';

interface ViewRow extends NotificationRow {
  time: string;
  when: string;
  group: 'Today' | 'Yesterday' | 'Older';
  icon: string;
  iconBg: string;
  link: string;
}

const ICONS: Record<NotificationCategory, { icon: string; iconBg: string }> = {
  payments: { icon: 'pi-credit-card', iconBg: '#ecfdf5' },
  maintenance: { icon: 'pi-wrench', iconBg: '#fff8e8' },
  leads: { icon: 'pi-users', iconBg: '#eff6ff' },
  quotations: { icon: 'pi-file', iconBg: '#eff6ff' },
  operations: { icon: 'pi-check-circle', iconBg: '#ecfdf5' },
  documents: { icon: 'pi-shield', iconBg: '#fef2f2' },
  companies: { icon: 'pi-building', iconBg: '#eff6ff' }
};

/** Where each kind of notification opens; ':id' becomes the record's id (B-037). */
const LINKS: Record<string, string> = {
  maintenance_tasks: '/app/maintenance/:id',
  inspection_runs: '/app/inspections/:id',
  assets: '/app/assets/:id',
  asset_documents: '/app/assets',
  amc_contracts: '/app/vendors',
  vendors: '/app/vendors/:id',
  invoices: '/app/billing',
  payments: '/app/payments',
  quotations: '/app/quotations',
  leads: '/app/business-hub',
  space_allocations: '/app/spaces',
  tenant_requests: '/app/service-requests',
  purchase_orders: '/app/inventory',
  purchase_requests: '/app/inventory',
  visitors: '/app/visitors',
  bookings: '/app/bookings',
  export_jobs: '/app/exports'
};

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="notifications-page">
      <div class="page-header">
        <h1>Notifications</h1>
        <div class="header-actions">
          <a class="btn-link" routerLink="/app/settings/channels"><i class="pi pi-cog"></i> Notification settings</a>
          <button class="btn-link" [disabled]="markingAll() || unread() === 0" (click)="markAllRead()">
            <i class="pi pi-check-circle"></i> Mark all as read
          </button>
        </div>
      </div>

      @if (error()) { <div class="banner err">{{ error() }}</div> }

      <div class="notif-tabs">
        @for (tab of tabs(); track tab.key) {
          <button class="notif-tab" [class.active]="activeTab() === tab.key" (click)="activeTab.set(tab.key)">
            {{ tab.label }}
            @if (tab.count > 0) { <span class="tab-badge">{{ tab.count }}</span> }
          </button>
        }
      </div>

      @if (loading()) {
        <div class="notif-list">
          @for (i of [1, 2, 3, 4]; track i) {
            <div class="notif-item skeleton-row">
              <div class="notif-icon skeleton"></div>
              <div class="notif-body">
                <div class="skeleton skeleton-line"></div>
                <div class="skeleton skeleton-line short"></div>
              </div>
            </div>
          }
        </div>
      } @else {
        <div class="notif-list">
          @for (group of groups(); track group.label) {
            <div class="notif-group-label">{{ group.label }}</div>
            @for (n of group.items; track n.Id) {
              <a class="notif-item" [class.unread]="!n.ReadAt" [routerLink]="n.link" (click)="markRead(n)">
                <div class="notif-icon" [style.background]="n.iconBg"><i class="pi" [class]="n.icon"></i></div>
                <div class="notif-body">
                  <div class="notif-title">{{ n.Title }}</div>
                  <div class="notif-text">{{ n.Body || categoryLabel(n.Category) }}</div>
                </div>
                <div class="notif-time" [title]="n.when">{{ n.time }}</div>
                @if (!n.ReadAt) { <div class="notif-dot"></div> }
              </a>
            }
          }

          @if (visible().length === 0) {
            <div class="empty-state">
              <div class="empty-icon"><i class="pi pi-bell-slash"></i></div>
              <div class="empty-title">{{ activeTab() === 'unread' ? 'No unread notifications' : 'You are all caught up' }}</div>
              <div class="empty-text">New alerts about work orders, invoices, leads and quotations appear here.</div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styleUrl: './notifications.component.scss'
})
export class NotificationsComponent {
  private readonly api = inject(NotificationsApi);

  readonly activeTab = signal<'all' | 'unread' | 'read'>('all');
  readonly loading = signal(true);
  readonly error = signal('');
  readonly markingAll = signal(false);

  private readonly rows = signal<ViewRow[]>([]);

  readonly unread = computed(() => this.rows().filter(r => !r.ReadAt).length);
  readonly visible = computed(() => {
    const tab = this.activeTab();
    if (tab === 'unread') return this.rows().filter(r => !r.ReadAt);
    if (tab === 'read') return this.rows().filter(r => !!r.ReadAt);
    return this.rows();
  });
  readonly tabs = computed(() => [
    { key: 'all' as const, label: 'All', count: this.rows().length },
    { key: 'unread' as const, label: 'Unread', count: this.unread() },
    { key: 'read' as const, label: 'Read', count: this.rows().length - this.unread() }
  ]);
  readonly groups = computed(() => {
    const groups: { label: string; items: ViewRow[] }[] = [];
    for (const label of ['Today', 'Yesterday', 'Older'] as const) {
      const items = this.visible().filter(r => r.group === label);
      if (items.length) groups.push({ label, items });
    }
    return groups;
  });

  constructor() {
    this.load();
  }

  categoryLabel(category: NotificationCategory): string {
    return CATEGORY_LABELS[category] ?? category;
  }

  markRead(row: ViewRow): void {
    if (row.ReadAt) return;
    this.api.markRead([row.Id]).subscribe({
      next: () => this.rows.update(rows => rows.map(r =>
        r.Id === row.Id ? { ...r, ReadAt: new Date().toISOString() } : r)),
      error: () => { /* the inbox still opens; the badge catches up on the next load */ }
    });
  }

  markAllRead(): void {
    if (this.unread() === 0) return;
    this.markingAll.set(true);
    this.api.markAllRead().subscribe({
      next: () => {
        this.markingAll.set(false);
        const now = new Date().toISOString();
        this.rows.update(rows => rows.map(r => r.ReadAt ? r : { ...r, ReadAt: now }));
      },
      error: err => {
        this.markingAll.set(false);
        this.error.set(apiErrorMessage(err, 'Could not mark notifications as read.'));
      }
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');
    this.api.list(1, 50).pipe(
      catchError(err => {
        this.error.set(apiErrorMessage(err, 'Could not load notifications.'));
        return of(null);
      })
    ).subscribe(page => {
      this.loading.set(false);
      this.rows.set((page?.Items ?? []).map(row => this.toView(row)));
    });
  }

  private toView(row: NotificationRow): ViewRow {
    const icon = ICONS[row.Category] ?? ICONS.operations;
        const pattern = (row.EntityType && LINKS[row.EntityType]) || '/app/notifications';
    const link = pattern.includes(':id') ? (row.EntityId ? pattern.replace(':id', row.EntityId) : pattern.replace('/:id', '')) : pattern;
    return {
      ...row,
      ...icon,
      link,
      time: relativeTime(row.CreatedAt),
      when: formatDateTime(row.CreatedAt),
      group: this.groupOf(row.CreatedAt)
    };
  }

  private groupOf(value: string): 'Today' | 'Yesterday' | 'Older' {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Older';
    const today = new Date();
    const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diff = Math.round((startOf(today) - startOf(date)) / 86_400_000);
    if (diff <= 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    return 'Older';
  }
}

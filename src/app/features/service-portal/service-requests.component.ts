import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subject, catchError, forkJoin, of, switchMap, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate, formatNumber } from '../../core/format/format';
import { OptionItem, WorkOrdersApi } from '../maintenance/work-orders.api';
import {
  PortalLink, Paged, ServicePortalApi, ServiceRequestKpis, ServiceRequestListItem, ServiceRequestQuery
} from './service-portal.api';

@Component({
  selector: 'app-service-requests',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './service-requests.component.html',
  styleUrl: './service-requests.component.scss'
})
export class ServiceRequestsComponent {
  private readonly api = inject(ServicePortalApi);
  private readonly workOrders = inject(WorkOrdersApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly session = inject(SessionService);

  readonly statuses = ['open', 'in_progress', 'resolved', 'closed'] as const;
  readonly fmtDate = formatDate;
  readonly fmtNumber = formatNumber;

  readonly filters = signal<ServiceRequestQuery>({ page: 1, pageSize: 20 });
  readonly page = signal<Paged<ServiceRequestListItem> | null>(null);
  readonly kpis = signal<ServiceRequestKpis | null>(null);
  readonly buildings = signal<OptionItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly searchText = signal('');
  readonly selectedBuilding = signal('');
  readonly link = signal<PortalLink | null>(null);
  readonly linkBusy = signal(false);
  readonly copied = signal(false);

  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<string>();

  readonly canEdit = computed(() => this.session.can('maintenance.edit'));

  constructor() {
    this.reload$.pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap(() => forkJoin({
        page: this.api.list(this.filters()),
        kpis: this.api.kpis()
      }).pipe(catchError(err => { this.error.set(apiErrorMessage(err, 'Could not load service requests.')); return of(null); }))),
      takeUntilDestroyed()
    ).subscribe(result => {
      this.loading.set(false);
      if (!result) return;
      this.page.set(result.page);
      this.kpis.set(result.kpis);
    });

    this.search$.pipe(takeUntilDestroyed()).subscribe(text => {
      this.filters.update(f => ({ ...f, search: text.trim() || undefined, page: 1 }));
      this.reload$.next();
    });

    this.workOrders.options().pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: o => this.buildings.set(o.Buildings), error: () => this.buildings.set([]) });

    this.reload$.next();
  }

  onSearch(text: string): void { this.search$.next(text); }
  setStatus(status: string): void { this.filters.update(f => ({ ...f, status: status || undefined, page: 1 })); this.reload$.next(); }
  refresh(): void { this.reload$.next(); }

  goToPage(p: number): void {
    const total = this.page()?.Pages ?? 1;
    if (p < 1 || p > total) return;
    this.filters.update(f => ({ ...f, page: p }));
    this.reload$.next();
  }

  changeStatus(row: ServiceRequestListItem, status: string): void {
    this.api.setStatus(row.Id, status).subscribe({
      next: () => this.reload$.next(),
      error: err => this.error.set(apiErrorMessage(err, 'Could not update the request.'))
    });
  }

  loadLink(): void {
    const buildingId = this.selectedBuilding();
    if (!buildingId) { this.link.set(null); return; }
    this.linkBusy.set(true); this.copied.set(false);
    this.api.portalLink(buildingId).subscribe({
      next: l => { this.link.set(l); this.linkBusy.set(false); },
      error: err => { this.linkBusy.set(false); this.error.set(apiErrorMessage(err, 'Could not create the portal link.')); }
    });
  }

  async copyLink(): Promise<void> {
    const l = this.link();
    if (!l) return;
    const url = `${location.origin}${l.Path}`;
    try { await navigator.clipboard.writeText(url); this.copied.set(true); }
    catch { this.error.set(`Copy failed. The link is ${url}`); }
  }

  fullLink(): string {
    const l = this.link();
    return l ? `${location.origin}${l.Path}` : '';
  }

  statusTone(s: string): string {
    return s === 'resolved' || s === 'closed' ? 'success' : s === 'in_progress' ? 'info' : 'warning';
  }

  categoryLabel(c: string): string {
    return c.replace(/_/g, ' ').replace(/\b\w/g, m => m.toUpperCase());
  }

  showingRange(): string {
    const p = this.page();
    if (!p || !p.Total) return 'No service requests';
    const from = (p.Page - 1) * p.PageSize + 1;
    const to = Math.min(p.Total, p.Page * p.PageSize);
    return `Showing ${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(p.Total)}`;
  }
}
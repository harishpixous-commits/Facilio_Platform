import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime } from 'rxjs';
import QRCode from 'qrcode';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { formatDate, formatDateTime, formatNumber } from '../../core/format/format';
import { OptionItem, WorkOrdersApi } from '../maintenance/work-orders.api';
import { Paged, PortalLink, ServicePortalApi, ServiceRequestKpis, ServiceRequestListItem } from './service-portal.api';

const CATEGORY: Record<string, string> = {
  water: 'Water / plumbing', electrical: 'Electrical', hvac: 'Air conditioning', noise: 'Noise', parking: 'Parking',
  additional_space: 'Additional space', other: 'Something else'
};
const STATUS: Record<string, string> = { open: 'New', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed' };
const TONE: Record<string, string> = { open: 'warning', in_progress: 'info', resolved: 'success', closed: 'muted' };
const PRIORITY: Record<string, string> = { low: 'Low', medium: 'Normal', high: 'High', critical: 'Urgent' };

/** Requests raised by tenants through a building's public portal, and the portal link (with a printable QR poster). */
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
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly scope = inject(BuildingScope);
  private readonly session = inject(SessionService);
  readonly category = CATEGORY;
  readonly status = STATUS;
  readonly tone = TONE;
  readonly priority = PRIORITY;
  readonly categories = Object.keys(CATEGORY);
  readonly fmtDate = formatDate;
  readonly fmtDateTime = formatDateTime;

  readonly qp = signal<Record<string, string>>({});
  readonly page = signal<Paged<ServiceRequestListItem> | null>(null);
  readonly kpis = signal<ServiceRequestKpis | null>(null);
  readonly buildings = signal<OptionItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly open = signal<ServiceRequestListItem | null>(null);
  readonly busy = signal(false);
  readonly canEdit = computed(() => this.session.can('maintenance.edit'));
  readonly hasFilters = computed(() => Object.entries(this.qp()).some(([k, v]) => k !== 'page' && !!v));
  readonly kpiCards = computed(() => {
    const k = this.kpis();
    if (!k) return [];
    return [
      { key: 'open', label: 'New', value: formatNumber(k.Open), sub: 'waiting to be picked up', go: { status: 'open' } as Record<string, string> },
      { key: 'prog', label: 'In progress', value: formatNumber(k.InProgress), sub: 'work order being worked', go: { status: 'in_progress' } },
      { key: 'done', label: 'Resolved', value: formatNumber(k.Resolved), sub: `of ${formatNumber(k.Total)} requests`, go: { status: 'resolved' } },
      { key: 'all', label: 'All requests', value: formatNumber(k.Total), sub: 'from the building portals', go: {} }
    ];
  });

  // Portal link and poster
  readonly linkBuilding = signal('');
  readonly link = signal<PortalLink | null>(null);
  readonly qr = signal('');
  readonly linkBusy = signal(false);
  readonly copied = signal(false);
  readonly fullLink = computed(() => { const l = this.link(); return l ? `${location.origin}${l.Path}` : ''; });

  searchText = '';
  private readonly search$ = new Subject<string>();

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(map => {
      const values: Record<string, string> = {};
      for (const key of map.keys) values[key] = map.get(key) ?? '';
      this.qp.set(values); this.searchText = values['search'] ?? '';
      this.load();
    });
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(text => this.setFilter({ search: text.trim() }));
    this.workOrders.options().subscribe({ next: o => this.buildings.set(o.Buildings), error: () => {} });
    this.loadKpis();

    // Building scope from the top bar (bug B-010).
    const scopeBuilding = this.scope.selectedId();
    if (scopeBuilding && !this.qp()['buildingId']) this.setFilter({ buildingId: scopeBuilding });
    this.scope.changes.pipe(takeUntilDestroyed()).subscribe(id => this.setFilter({ buildingId: id }));
  }

  loadKpis(): void { this.api.kpis().subscribe({ next: k => this.kpis.set(k), error: () => {} }); }
  load(): void {
    const f = this.qp();
    this.loading.set(true); this.error.set('');
    this.api.list({ page: Number(f['page']) || 1, pageSize: 20, status: f['status'], category: f['category'], buildingId: f['buildingId'], search: f['search'] }).subscribe({
      next: p => { this.page.set(p); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load service requests.')); }
    });
  }
  f(key: string): string { return this.qp()[key] ?? ''; }
  setFilter(patch: Record<string, string | number | null>): void {
    const next: Record<string, string | number | null> = {};
    for (const [k, v] of Object.entries({ ...this.qp(), ...patch })) next[k] = v === '' ? null : v;
    if (!('page' in patch)) next['page'] = null;
    void this.router.navigate([], { relativeTo: this.route, queryParams: next, replaceUrl: true });
  }
  go(params: Record<string, string>): void { void this.router.navigate([], { relativeTo: this.route, queryParams: params, replaceUrl: true }); }
  clearFilters(): void { this.go({}); }
  onSearch(text: string): void { this.search$.next(text); }
  requester(r: ServiceRequestListItem): string { return r.RequesterName || r.RequesterEmail || r.RequesterPhone || 'Anonymous'; }
  showing(p: Paged<unknown> | null): string {
    if (!p || !p.Total) return 'Nothing to show';
    return `Showing ${formatNumber((p.Page - 1) * p.PageSize + 1)}–${formatNumber(Math.min(p.Total, p.Page * p.PageSize))} of ${formatNumber(p.Total)}`;
  }

  setStatus(r: ServiceRequestListItem, status: string): void {
    this.busy.set(true);
    this.api.setStatus(r.Id, status).subscribe({
      next: updated => { this.busy.set(false); this.open.set(updated); this.notice.set(`${updated.ReferenceNo ?? 'Request'} marked ${STATUS[status].toLowerCase()}.`); this.load(); this.loadKpis(); },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not update the request.')); }
    });
  }

  loadLink(buildingId: string): void {
    this.linkBuilding.set(buildingId); this.link.set(null); this.qr.set(''); this.copied.set(false);
    if (!buildingId) return;
    this.linkBusy.set(true);
    this.api.portalLink(buildingId).subscribe({
      next: l => {
        this.link.set(l); this.linkBusy.set(false);
        QRCode.toDataURL(`${location.origin}${l.Path}`, { margin: 1, width: 480, errorCorrectionLevel: 'M' }).then(u => this.qr.set(u)).catch(() => this.qr.set(''));
      },
      error: e => { this.linkBusy.set(false); this.error.set(apiErrorMessage(e, 'Could not create the portal link.')); }
    });
  }
  async copyLink(): Promise<void> {
    try { await navigator.clipboard.writeText(this.fullLink()); this.copied.set(true); }
    catch { this.error.set(`Copy failed. The link is ${this.fullLink()}`); }
  }
  printPoster(): void { window.print(); }
}

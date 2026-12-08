import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subject, debounceTime, forkJoin, switchMap, catchError, of, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { FilesApi } from '../../core/files/files.api';
import { formatDate, formatInr, formatNumber, titleCase } from '../../core/format/format';
import { Paged } from '../maintenance/work-orders.api';
import {
  ASSET_STATUS_LABELS, ASSET_STATUS_TONE, AssetFilters, AssetKpis, AssetListItem, AssetOptions, AssetPurchase, AssetsApi,
  AssetStatus, MAINTENANCE_LABELS, MAINTENANCE_TONE, PurchaseFilters
} from './assets.api';

type Tab = 'register' | 'purchases';
const KEYS = ['search', 'buildingId', 'floorId', 'categoryId', 'status', 'maintenance', 'payment', 'warranty', 'criticality', 'sort'] as const;

/** Asset register (AST-03/04/05): live KPIs, filters, list, purchases and payments. */
@Component({
  selector: 'app-assets',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './assets.component.html',
  styleUrl: './assets.component.scss'
})
export class AssetsComponent {
  private readonly api = inject(AssetsApi);
  private readonly scope = inject(BuildingScope);
  private readonly filesApi = inject(FilesApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly session = inject(SessionService);

  readonly statusLabels = ASSET_STATUS_LABELS;
  readonly statusTone = ASSET_STATUS_TONE;
  readonly maintLabels = MAINTENANCE_LABELS;
  readonly maintTone = MAINTENANCE_TONE;
  readonly statuses = Object.keys(ASSET_STATUS_LABELS) as AssetStatus[];
  readonly fmtDate = formatDate;
  readonly inr = formatInr;
  readonly titleCase = titleCase;

  readonly tab = signal<Tab>('register');
  readonly filters = signal<AssetFilters>({ page: 1, pageSize: 20 });
  readonly page = signal<Paged<AssetListItem> | null>(null);
  readonly kpis = signal<AssetKpis | null>(null);
  readonly options = signal<AssetOptions | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly selected = signal<Set<string>>(new Set());
  readonly exporting = signal(false);

  readonly purchaseFilters = signal<PurchaseFilters>({ page: 1, pageSize: 20, payment: 'pending' });
  readonly purchasePage = signal<Paged<AssetPurchase> | null>(null);
  readonly purchaseLoading = signal(false);
  readonly paying = signal<string | null>(null);

  readonly canCreate = computed(() => this.session.can('assets.create'));
  readonly canPay = computed(() => this.session.can('assets.edit') || this.session.can('payments.edit'));
  readonly canPlan = computed(() => this.session.can('maintenance.create'));
  readonly floors = computed(() => {
    const all = this.options()?.Floors ?? [];
    const b = this.filters().buildingId;
    return b ? all.filter(f => f.ParentId === b) : all;
  });
  readonly hasFilters = computed(() => KEYS.some(k => k !== 'sort' && !!this.filters()[k]));
  readonly kpiCards = computed(() => {
    const k = this.kpis();
    if (!k) return [];
    return [
      { key: 'total', label: 'Total assets', value: formatNumber(k.Total), sub: `across ${k.Categories} categor${k.Categories === 1 ? 'y' : 'ies'}`, filter: {} as Partial<AssetFilters> },
      { key: 'active', label: 'Active', value: formatNumber(k.Active), sub: 'in use', filter: { status: 'active' } },
      { key: 'service', label: 'Under service', value: formatNumber(k.UnderService), sub: `${k.ServiceOverdue} service overdue`, filter: { status: 'maintenance' } },
      { key: 'warranty', label: 'Warranty expiring', value: formatNumber(k.WarrantyExpiring30), sub: 'in the next 30 days', filter: { warranty: 'warranty_30' } },
      { key: 'value', label: 'Asset value', value: formatInr(k.AssetValue), sub: 'purchase value', filter: null },
      { key: 'pending', label: 'Payment pending', value: formatInr(k.PaymentPending), sub: 'to vendors', filter: null, tab: 'purchases' as Tab }
    ];
  });

  searchText = '';
  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<string>();

  constructor() {
    this.reload$.pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap(() => forkJoin({ page: this.api.list(this.filters()), kpis: this.api.kpis(this.filters().buildingId) })
        .pipe(catchError(e => { this.error.set(apiErrorMessage(e, 'Could not load assets.')); return of(null); }))),
      takeUntilDestroyed()
    ).subscribe(r => { this.loading.set(false); if (r) { this.page.set(r.page); this.kpis.set(r.kpis); } });

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(map => {
      const f: AssetFilters = { page: Number(map.get('page')) || 1, pageSize: Number(map.get('pageSize')) || 20 };
      for (const key of KEYS) f[key] = map.get(key) ?? undefined;
      this.searchText = f.search ?? '';
      this.filters.set(f);
      const tab = (map.get('tab') as Tab) || 'register';
      this.tab.set(tab);
      if (tab === 'purchases') this.loadPurchases(); else this.reload$.next();
    });
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(text => this.setFilter({ search: text.trim() || undefined }));
    this.api.options().pipe(takeUntilDestroyed()).subscribe({ next: o => this.options.set(o), error: () => {} });

    // Building scope from the top bar (bug B-010): apply the saved choice, then follow changes.
    const scopeBuilding = this.scope.selectedId();
    if (scopeBuilding && this.filters().buildingId !== scopeBuilding) this.setFilter({ buildingId: scopeBuilding });
    this.scope.changes.pipe(takeUntilDestroyed()).subscribe(id => this.setFilter({ buildingId: id ?? undefined }));
  }

  setFilter(patch: Partial<AssetFilters>): void {
    const next = { ...this.filters(), ...patch };
    if (!('page' in patch)) next.page = 1;
    if ('buildingId' in patch) next.floorId = undefined;
    const qp: Record<string, string | number | null> = { tab: this.tab() === 'register' ? null : this.tab() };
    for (const key of KEYS) qp[key] = (next[key] as string | undefined) || null;
    qp['page'] = next.page && next.page > 1 ? next.page : null;
    qp['pageSize'] = next.pageSize && next.pageSize !== 20 ? next.pageSize : null;
    void this.router.navigate([], { relativeTo: this.route, queryParams: qp, replaceUrl: true });
  }

  setTab(tab: Tab): void { void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'register' ? null : tab }, queryParamsHandling: 'merge', replaceUrl: true }); }
  clearFilters(): void { void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true }); }
  onSearch(text: string): void { this.search$.next(text); }
  open(a: AssetListItem): void { void this.router.navigate(['/app/assets', a.Id]); }

  applyKpi(card: { filter: Partial<AssetFilters> | null; tab?: Tab }): void {
    if (card.tab) { this.setTab(card.tab); return; }
    if (card.filter) {
      const reset: Partial<AssetFilters> = {};
      for (const key of KEYS) if (key !== 'sort') reset[key] = undefined;
      this.setFilter({ ...reset, ...card.filter });
    }
  }

  toggle(id: string, on: boolean): void {
    this.selected.update(set => { const next = new Set(set); on ? next.add(id) : next.delete(id); return next; });
  }
  toggleAll(on: boolean): void { this.selected.set(on ? new Set((this.page()?.Items ?? []).map(a => a.Id)) : new Set()); }
  allSelected(): boolean { const items = this.page()?.Items ?? []; return items.length > 0 && items.every(a => this.selected().has(a.Id)); }
  printLabels(): void { void this.router.navigate(['/app/assets/labels'], { queryParams: { ids: [...this.selected()].join(',') } }); }

  schedule(a: AssetListItem, event: Event): void {
    event.stopPropagation();
    void this.router.navigate(['/app/maintenance/plans/new'], { queryParams: { asset: a.Id } });
  }
  payVendor(a: AssetListItem, event: Event): void {
    event.stopPropagation();
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: 'purchases', search: a.AssetCode } });
  }

  exportCsv(): void {
    this.exporting.set(true);
    this.api.exportCsv(this.filters()).subscribe({
      next: blob => { download(blob, `assets-${new Date().toISOString().slice(0, 10)}.csv`); this.exporting.set(false); },
      error: e => { this.exporting.set(false); this.error.set(apiErrorMessage(e, 'Could not export.')); }
    });
  }

  where(a: AssetListItem): string { return [a.BuildingName, a.FloorLabel, a.LocationText].filter(Boolean).join(', ') || '—'; }
  owner(a: AssetListItem): string { return a.AssigneeName ?? (a.TeamName ? `Team: ${a.TeamName}` : '—'); }
  showing(p: Paged<unknown> | null): string {
    if (!p || !p.Total) return 'Nothing to show';
    return `Showing ${formatNumber((p.Page - 1) * p.PageSize + 1)}–${formatNumber(Math.min(p.Total, p.Page * p.PageSize))} of ${formatNumber(p.Total)}`;
  }

  // ---------------- purchases tab (AST-05)
  loadPurchases(): void {
    const f = { ...this.purchaseFilters(), search: this.filters().search ?? this.purchaseFilters().search };
    this.purchaseLoading.set(true);
    this.api.purchases(f).subscribe({
      next: p => { this.purchasePage.set(p); this.purchaseLoading.set(false); },
      error: e => { this.purchaseLoading.set(false); this.error.set(apiErrorMessage(e, 'Could not load purchases.')); }
    });
  }
  setPurchaseFilter(patch: Partial<PurchaseFilters>): void {
    this.purchaseFilters.update(f => ({ ...f, ...patch, page: 'page' in patch ? patch.page : 1 }));
    this.loadPurchases();
  }
  markPaid(p: AssetPurchase): void {
    this.paying.set(p.Id); this.notice.set('');
    this.api.savePurchase({ AssetId: p.AssetId, VendorId: p.VendorId, Amount: p.Amount, PaymentStatus: 'paid', PaidOn: new Date().toISOString().slice(0, 10), InvoiceFileId: p.InvoiceFileId }, p.Id)
      .subscribe({
        next: () => { this.paying.set(null); this.notice.set(`${this.inr(p.Amount)} to ${p.VendorName ?? 'the vendor'} marked paid.`); this.loadPurchases(); },
        error: e => { this.paying.set(null); this.error.set(apiErrorMessage(e, 'Could not update the payment.')); }
      });
  }
}

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

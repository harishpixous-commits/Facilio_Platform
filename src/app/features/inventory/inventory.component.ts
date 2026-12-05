import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate, formatDateTime, formatInr, formatNumber } from '../../core/format/format';
import { Paged } from '../maintenance/work-orders.api';
import { download } from '../assets/assets.component';
import {
  InventoryApi, InventoryKpis, InventoryOptions, ItemListItem, MOVEMENT_LABELS, Movement, MovementKind, PO_LABELS, PO_TONE, PR_LABELS, PR_TONE,
  PoListItem, PrListItem, SOURCE_LABELS, Store, StoreBody, qty
} from './inventory.api';

type Tab = 'items' | 'movements' | 'requests' | 'orders' | 'stores';
const TABS: Tab[] = ['items', 'movements', 'requests', 'orders', 'stores'];

/** Inventory and purchasing: stock by item and store, the movement ledger, purchase requests and orders. */
@Component({
  selector: 'app-inventory',
  standalone: true,
  imports: [FormsModule, RouterModule, NgTemplateOutlet],
  templateUrl: './inventory.component.html',
  styleUrl: './inventory.component.scss'
})
export class InventoryComponent {
  private readonly api = inject(InventoryApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly session = inject(SessionService);

  readonly inr = formatInr;
  readonly num = formatNumber;
  readonly q = qty;
  readonly fmtDate = formatDate;
  readonly fmtDateTime = formatDateTime;
  readonly moveLabels = MOVEMENT_LABELS;
  readonly prLabels = PR_LABELS;
  readonly prTone = PR_TONE;
  readonly poLabels = PO_LABELS;
  readonly poTone = PO_TONE;
  readonly sourceLabels = SOURCE_LABELS;
  readonly moveKinds = Object.keys(MOVEMENT_LABELS) as MovementKind[];

  readonly tab = signal<Tab>('items');
  readonly kpis = signal<InventoryKpis | null>(null);
  readonly options = signal<InventoryOptions | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly exporting = signal(false);
  /** Current query string values (filters for the open tab). */
  readonly qp = signal<Record<string, string>>({});

  readonly items = signal<Paged<ItemListItem> | null>(null);
  readonly movements = signal<Paged<Movement> | null>(null);
  readonly requests = signal<Paged<PrListItem> | null>(null);
  readonly orders = signal<Paged<PoListItem> | null>(null);
  readonly stores = signal<Store[] | null>(null);

  readonly storeDialog = signal<Store | 'new' | null>(null);
  storeForm: StoreBody = { Code: '', Name: '', BuildingId: null, Location: null, Active: true };
  readonly storeError = signal('');
  readonly saving = signal(false);

  readonly canCreate = computed(() => this.session.can('inventory.create'));
  readonly canEdit = computed(() => this.session.can('inventory.edit'));
  readonly canApprove = computed(() => this.session.can('inventory.approve'));
  readonly canExport = computed(() => this.session.can('inventory.export'));
  readonly hasFilters = computed(() => Object.entries(this.qp()).some(([k, v]) => k !== 'tab' && k !== 'page' && !!v));
  readonly kpiCards = computed(() => {
    const k = this.kpis();
    if (!k) return [];
    return [
      { key: 'items', label: 'Items in stock', value: formatNumber(k.Items), sub: 'active items', go: { tab: 'items' } as Record<string, string> },
      { key: 'low', label: 'Low stock', value: formatNumber(k.LowStock), sub: `${k.OutOfStock} out of stock`, go: { tab: 'items', stock: 'low' } },
      { key: 'value', label: 'Stock value', value: formatInr(k.StockValue), sub: 'at average cost', go: { tab: 'stores' } },
      { key: 'approve', label: 'Waiting for approval', value: formatNumber(k.PendingApprovals), sub: `${k.DraftRequests} draft request${k.DraftRequests === 1 ? '' : 's'}`, go: { tab: 'requests', status: 'submitted' } },
      { key: 'po', label: 'Open purchase orders', value: formatNumber(k.OpenPurchaseOrders), sub: `${formatInr(k.OpenPurchaseValue)} on order`, go: { tab: 'orders', status: 'draft,sent,partially_received' } }
    ];
  });

  searchText = '';
  private readonly search$ = new Subject<string>();

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(map => {
      const values: Record<string, string> = {};
      for (const key of map.keys) values[key] = map.get(key) ?? '';
      const tab = TABS.includes(values['tab'] as Tab) ? values['tab'] as Tab : 'items';
      this.qp.set(values);
      this.tab.set(tab);
      this.searchText = values['search'] ?? '';
      this.load();
    });
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(text => this.setFilter({ search: text.trim() }));
    this.api.options().pipe(takeUntilDestroyed()).subscribe({ next: o => this.options.set(o), error: () => {} });
    this.loadKpis();
  }

  loadKpis(): void { this.api.kpis().subscribe({ next: k => this.kpis.set(k), error: () => {} }); }

  load(): void {
    const f = this.qp();
    const page = Number(f['page']) || 1;
    this.loading.set(true); this.error.set('');
    const fail = (e: unknown) => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load inventory.')); };
    switch (this.tab()) {
      case 'items':
        this.api.items({ page, search: f['search'], category: f['category'], storeId: f['storeId'], stock: f['stock'], active: f['active'] || 'true', sort: f['sort'] })
          .subscribe({ next: p => { this.items.set(p); this.loading.set(false); }, error: fail });
        break;
      case 'movements':
        this.api.movements({ page, pageSize: 50, storeId: f['storeId'], kind: f['kind'] })
          .subscribe({ next: p => { this.movements.set(p); this.loading.set(false); }, error: fail });
        break;
      case 'requests':
        this.api.requests({ page, status: f['status'], search: f['search'] })
          .subscribe({ next: p => { this.requests.set(p); this.loading.set(false); }, error: fail });
        break;
      case 'orders':
        this.api.orders({ page, status: f['status'], vendorId: f['vendorId'], search: f['search'] })
          .subscribe({ next: p => { this.orders.set(p); this.loading.set(false); }, error: fail });
        break;
      case 'stores':
        this.api.stores().subscribe({ next: s => { this.stores.set(s); this.loading.set(false); }, error: fail });
        break;
    }
  }

  setTab(tab: Tab): void { void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'items' ? null : tab }, replaceUrl: true }); }
  setFilter(patch: Record<string, string | number | null | undefined>): void {
    const next: Record<string, string | number | null> = {};
    for (const [k, v] of Object.entries({ ...this.qp(), ...patch })) next[k] = v === '' || v === undefined ? null : v;
    if (!('page' in patch)) next['page'] = null;
    void this.router.navigate([], { relativeTo: this.route, queryParams: next, replaceUrl: true });
  }
  clearFilters(): void { this.setTab(this.tab()); }
  go(params: Record<string, string>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { ...params, tab: params['tab'] === 'items' ? null : params['tab'] }, replaceUrl: true });
  }
  onSearch(text: string): void { this.search$.next(text); }
  f(key: string): string { return this.qp()[key] ?? ''; }

  openItem(i: ItemListItem): void { void this.router.navigate(['/app/inventory/items', i.Id]); }
  openRequest(r: PrListItem): void { void this.router.navigate(['/app/inventory/requests', r.Id]); }
  openOrder(o: PoListItem): void { void this.router.navigate(['/app/inventory/orders', o.Id]); }

  exportCsv(): void {
    const f = this.qp();
    this.exporting.set(true);
    const call = this.tab() === 'orders'
      ? this.api.exportOrders({ status: f['status'], vendorId: f['vendorId'], search: f['search'] })
      : this.api.exportItems({ search: f['search'], category: f['category'], storeId: f['storeId'], stock: f['stock'], active: f['active'] || 'true' });
    call.subscribe({
      next: blob => { download(blob, `${this.tab() === 'orders' ? 'purchase-orders' : 'inventory'}-${new Date().toISOString().slice(0, 10)}.csv`); this.exporting.set(false); },
      error: e => { this.exporting.set(false); this.error.set(apiErrorMessage(e, 'Could not export.')); }
    });
  }

  // ---------------- stores
  editStore(s: Store | 'new'): void {
    this.storeError.set('');
    this.storeForm = s === 'new' ? { Code: '', Name: '', BuildingId: null, Location: null, Active: true }
      : { Code: s.Code, Name: s.Name, BuildingId: s.BuildingId, Location: s.Location, Active: s.Active };
    this.storeDialog.set(s);
  }
  saveStore(): void {
    const s = this.storeDialog();
    if (!s) return;
    if (!this.storeForm.Code.trim() || !this.storeForm.Name.trim()) { this.storeError.set('Enter a short code and a name.'); return; }
    this.saving.set(true); this.storeError.set('');
    const body = { ...this.storeForm, BuildingId: this.storeForm.BuildingId || null, Location: this.storeForm.Location?.trim() || null };
    this.api.saveStore(body, s === 'new' ? undefined : s.Id).subscribe({
      next: saved => {
        this.saving.set(false); this.storeDialog.set(null);
        this.notice.set(`Store ${saved.Code} saved.`);
        this.load(); this.api.options().subscribe({ next: o => this.options.set(o), error: () => {} });
      },
      error: e => { this.saving.set(false); this.storeError.set(apiErrorMessage(e, 'Could not save the store.')); }
    });
  }

  stockTone(i: ItemListItem): string { return i.Available <= 0 ? 'error' : i.Low ? 'warning' : 'success'; }
  stockLabel(i: ItemListItem): string { return i.Available <= 0 ? 'Out of stock' : i.Low ? 'Low' : 'In stock'; }
  moveTone(m: Movement): string { return m.Quantity > 0 ? 'success' : 'warning'; }
  showing(p: Paged<unknown> | null): string {
    if (!p || !p.Total) return 'Nothing to show';
    return `Showing ${formatNumber((p.Page - 1) * p.PageSize + 1)}–${formatNumber(Math.min(p.Total, p.Page * p.PageSize))} of ${formatNumber(p.Total)}`;
  }
}

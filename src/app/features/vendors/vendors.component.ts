import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate, formatInr, formatNumber } from '../../core/format/format';
import { Paged } from '../maintenance/work-orders.api';
import { ContractDialogComponent } from './contract-dialog.component';
import { VendorFormComponent } from './vendor-form.component';
import { CONTRACT_STATE, CONTRACT_TONE, CONTRACT_TYPES, Contract, ContractType, VendorKpis, VendorListItem, VendorsApi } from './vendors.api';

type Tab = 'vendors' | 'contracts';

/** Vendors with their scorecards, and the contract register (AMC, service, supply). */
@Component({
  selector: 'app-vendors',
  standalone: true,
  imports: [FormsModule, RouterModule, NgTemplateOutlet, ContractDialogComponent, VendorFormComponent],
  templateUrl: './vendors.component.html',
  styleUrl: './vendors.component.scss'
})
export class VendorsComponent {
  private readonly api = inject(VendorsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  readonly inr = formatInr;
  readonly fmtDate = formatDate;
  readonly typeLabels = CONTRACT_TYPES;
  readonly contractTypes = Object.keys(CONTRACT_TYPES) as ContractType[];
  readonly stateLabels = CONTRACT_STATE;
  readonly stateTone = CONTRACT_TONE;

  readonly tab = signal<Tab>('vendors');
  readonly qp = signal<Record<string, string>>({});
  readonly kpis = signal<VendorKpis | null>(null);
  readonly vendors = signal<Paged<VendorListItem> | null>(null);
  readonly contracts = signal<Paged<Contract> | null>(null);
  readonly serviceTypes = signal<string[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly creatingVendor = signal(false);
  readonly contractDialog = signal<{ contract: Contract | null; mode: 'edit' | 'renew' } | null>(null);
  readonly canCreate = computed(() => this.session.can('assets.create'));
  readonly canEdit = computed(() => this.session.can('assets.edit'));
  readonly hasFilters = computed(() => Object.entries(this.qp()).some(([k, v]) => !['tab', 'page'].includes(k) && !!v));
  readonly kpiCards = computed(() => {
    const k = this.kpis();
    if (!k) return [];
    return [
      { key: 'active', label: 'Active vendors', value: formatNumber(k.Active), sub: `${k.OpenWorkOrders} open work order${k.OpenWorkOrders === 1 ? '' : 's'} with them`, go: { status: 'active' } as Record<string, string> },
      { key: 'contracts', label: 'Active contracts', value: formatNumber(k.ActiveContracts), sub: `${formatInr(k.ContractValue)} a year`, go: { tab: 'contracts', state: 'active' } },
      { key: 'expiring', label: 'Ending in 60 days', value: formatNumber(k.ExpiringContracts), sub: 'renew or give notice', go: { tab: 'contracts', state: 'expiring' } },
      { key: 'lapsed', label: 'Lapsed', value: formatNumber(k.ExpiredContracts), sub: 'ended and not renewed', go: { tab: 'contracts', state: 'expired' } },
      { key: 'spend', label: 'Spend, 12 months', value: formatInr(k.Spend), sub: 'work orders and purchase orders', go: { sort: 'spend' } }
    ];
  });

  searchText = '';
  private readonly search$ = new Subject<string>();

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(map => {
      const values: Record<string, string> = {};
      for (const key of map.keys) values[key] = map.get(key) ?? '';
      this.qp.set(values); this.tab.set(values['tab'] === 'contracts' ? 'contracts' : 'vendors'); this.searchText = values['search'] ?? '';
      this.load();
    });
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(text => this.setFilter({ search: text.trim() }));
    this.api.serviceTypes().subscribe({ next: t => this.serviceTypes.set(t), error: () => {} });
    this.loadKpis();
  }

  loadKpis(): void { this.api.kpis().subscribe({ next: k => this.kpis.set(k), error: () => {} }); }
  load(): void {
    const f = this.qp(); const page = Number(f['page']) || 1;
    this.loading.set(true); this.error.set('');
    const fail = (e: unknown) => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load vendors.')); };
    if (this.tab() === 'contracts')
      this.api.contracts({ page, state: f['state'], type: f['type'], search: f['search'] }).subscribe({ next: p => { this.contracts.set(p); this.loading.set(false); }, error: fail });
    else
      this.api.list({ page, status: f['status'], serviceType: f['serviceType'], sort: f['sort'], search: f['search'] }).subscribe({ next: p => { this.vendors.set(p); this.loading.set(false); }, error: fail });
  }
  f(key: string): string { return this.qp()[key] ?? ''; }
  setTab(tab: Tab): void { void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'contracts' ? tab : null }, replaceUrl: true }); }
  setFilter(patch: Record<string, string | number | null>): void {
    const next: Record<string, string | number | null> = {};
    for (const [k, v] of Object.entries({ ...this.qp(), ...patch })) next[k] = v === '' ? null : v;
    if (!('page' in patch)) next['page'] = null;
    void this.router.navigate([], { relativeTo: this.route, queryParams: next, replaceUrl: true });
  }
  go(params: Record<string, string>): void { void this.router.navigate([], { relativeTo: this.route, queryParams: params, replaceUrl: true }); }
  clearFilters(): void { this.setTab(this.tab()); }
  onSearch(text: string): void { this.search$.next(text); }
  open(v: VendorListItem): void { void this.router.navigate(['/app/vendors', v.Id]); }
  pct(v: number | null): string { return v === null || v === undefined ? '—' : `${v}%`; }
  scoreTone(v: number | null): string { return v === null ? 'muted' : v >= 90 ? 'success' : v >= 70 ? 'warning' : 'error'; }
  showing(p: Paged<unknown> | null): string {
    if (!p || !p.Total) return 'Nothing to show';
    return `Showing ${formatNumber((p.Page - 1) * p.PageSize + 1)}–${formatNumber(Math.min(p.Total, p.Page * p.PageSize))} of ${formatNumber(p.Total)}`;
  }
  vendorCreated(id: string): void { this.creatingVendor.set(false); void this.router.navigate(['/app/vendors', id], { queryParams: { created: 1 } }); }
  contractSaved(message: string): void { this.contractDialog.set(null); this.notice.set(message); this.load(); this.loadKpis(); }
}

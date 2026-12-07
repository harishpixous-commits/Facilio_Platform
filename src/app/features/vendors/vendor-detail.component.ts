import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate, formatInr } from '../../core/format/format';
import { ContractDialogComponent } from './contract-dialog.component';
import { VendorFormComponent } from './vendor-form.component';
import { STATUS_LABELS } from '../maintenance/work-orders.api';
import { PO_LABELS } from '../inventory/inventory.api';
import { CONTRACT_STATE, CONTRACT_TONE, CONTRACT_TYPES, Contract, VendorDetail, VendorsApi } from './vendors.api';

/** One vendor: contact details, scorecard from real work orders and purchase orders, contracts and recent work. */
@Component({
  selector: 'app-vendor-detail',
  standalone: true,
  imports: [RouterModule, ContractDialogComponent, VendorFormComponent],
  template: `
    <div class="page">
      <div class="breadcrumb"><a routerLink="/app/vendors">Vendors</a><i class="pi pi-angle-right"></i><span>{{ d()?.Name ?? 'Vendor' }}</span></div>
      @if (error()) { <div class="notice error" role="alert"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status"><i class="pi pi-check-circle"></i> {{ notice() }}</div> }
      @if (d(); as v) {
        <div class="page-header">
          <div>
            <h1>{{ v.Name }} <span class="pill" [class]="v.Status === 'active' ? 'tone-success' : 'tone-muted'">{{ v.Status === 'active' ? 'Active' : 'Inactive' }}</span></h1>
            <p class="page-subtitle">{{ v.ServiceType ?? 'Vendor' }}{{ v.City ? ' · ' + v.City : '' }} · since {{ fmtDate(v.CreatedAt) }}</p>
          </div>
          <div class="header-actions">
            @if (canEdit()) {
              <button type="button" class="btn-text-danger" (click)="remove()">Delete</button>
              <button type="button" class="btn-outline" (click)="editing.set(true)"><i class="pi pi-pencil"></i> Edit</button>
            }
            @if (canCreate()) { <button type="button" class="btn-primary" (click)="contract.set({ contract: null, mode: 'edit' })"><i class="pi pi-plus"></i> Add contract</button> }
          </div>
        </div>

        <div class="kpi-row">
          <div class="kpi-card static"><span class="kpi-label">On time</span><span class="kpi-value" [class]="'v-' + tone(v.Score.OnTimeRate)">{{ v.Score.OnTimeRate === null ? '—' : v.Score.OnTimeRate + '%' }}</span>
            <span class="kpi-sub">completed within the SLA</span></div>
          <div class="kpi-card static"><span class="kpi-label">Rating</span><span class="kpi-value">{{ v.Score.AverageRating ?? '—' }}@if (v.Score.AverageRating) { <small> / 5</small> }</span>
            <span class="kpi-sub">from {{ v.Score.Ratings }} verified job{{ v.Score.Ratings === 1 ? '' : 's' }}</span></div>
          <div class="kpi-card static"><span class="kpi-label">Work orders</span><span class="kpi-value">{{ v.Score.Open }}<small> open</small></span>
            <span class="kpi-sub">{{ v.Score.Completed }} done · {{ v.Score.Overdue }} overdue{{ v.Score.AverageHours !== null ? ' · ' + v.Score.AverageHours + ' h average' : '' }}</span></div>
          <div class="kpi-card static"><span class="kpi-label">Spend, 12 months</span><span class="kpi-value">{{ inr(v.Score.WorkOrderSpend + v.Score.PurchaseSpend) }}</span>
            <span class="kpi-sub">{{ inr(v.Score.WorkOrderSpend) }} work · {{ inr(v.Score.PurchaseSpend) }} orders</span></div>
          <div class="kpi-card static"><span class="kpi-label">Contracts</span><span class="kpi-value">{{ inr(v.Score.ContractValue) }}</span>
            <span class="kpi-sub">active yearly value</span></div>
        </div>

        <div class="cols">
          <div class="col-main">
            <section class="card">
              <h3>Contracts</h3>
              @if (v.Contracts.length) {
                <table class="mini-table">
                  <thead><tr><th>Contract</th><th>Period</th><th class="right">Yearly</th><th class="right">Assets</th><th>State</th><th></th></tr></thead>
                  <tbody>@for (c of v.Contracts; track c.Id) {
                    <tr><td><strong>{{ c.Title }}</strong><div class="td-sub">{{ typeLabels[c.ContractType] }}{{ c.ContractNo ? ' · ' + c.ContractNo : '' }}{{ c.BuildingName ? ' · ' + c.BuildingName : '' }}@if (c.FileUrl) { · <a [href]="c.FileUrl" target="_blank" rel="noopener">signed copy</a> }</div></td>
                      <td>{{ fmtDate(c.StartDate) }} – {{ fmtDate(c.EndDate) }}@if (c.State === 'expiring') { <div class="td-sub late">{{ c.DaysLeft }} days left · notice by {{ fmtDate(c.NoticeBy) }}</div> }</td>
                      <td class="right">{{ inr(c.AnnualCost) }}</td><td class="right">{{ c.AssetCount || '—' }}</td>
                      <td><span class="pill" [class]="'tone-' + stateTone[c.State]">{{ stateLabels[c.State] }}</span></td>
                      <td class="right nowrap">@if (canEdit()) {
                        @if (c.State === 'expiring' || c.State === 'expired') { <button type="button" class="action-btn" (click)="contract.set({ contract: c, mode: 'renew' })">Renew</button> }
                        <button type="button" class="action-btn" (click)="contract.set({ contract: c, mode: 'edit' })">Edit</button> }</td></tr>
                  }</tbody>
                </table>
              } @else { <p class="empty-line">No contracts recorded.</p> }
            </section>
            <section class="card">
              <h3>Work orders</h3>
              @if (v.WorkOrders.length) {
                <table class="mini-table">
                  <thead><tr><th>Work order</th><th>Building</th><th>Status</th><th>Due</th><th>On time</th><th class="right">Rating</th><th class="right">Cost</th></tr></thead>
                  <tbody>@for (w of v.WorkOrders; track w.Id) {
                    <tr><td><a [routerLink]="['/app/maintenance', w.Id]">{{ w.TaskNo }}</a><div class="td-sub">{{ w.Title }}</div></td><td>{{ w.BuildingName ?? '—' }}</td>
                      <td>{{ woStatus[$any(w.Status)] ?? w.Status }}</td><td>{{ fmtDate(w.DueDate) }}</td>
                      <td>@if (w.OnTime === true) { <span class="ok">Yes</span> } @else if (w.OnTime === false) { <span class="late">Late</span> } @else { — }</td>
                      <td class="right">{{ w.Rating ?? '—' }}</td><td class="right">{{ w.ActualCost === null ? '—' : inr(w.ActualCost) }}</td></tr>
                  }</tbody>
                </table>
              } @else { <p class="empty-line">No work orders given to this vendor yet.</p> }
            </section>
            @if (v.PurchaseOrders.length) {
              <section class="card">
                <h3>Purchase orders</h3>
                <table class="mini-table">
                  <thead><tr><th>Order</th><th>Date</th><th>Status</th><th class="right">Total</th></tr></thead>
                  <tbody>@for (o of v.PurchaseOrders; track o.Id) {
                    <tr><td><a [routerLink]="['/app/inventory/orders', o.Id]">{{ o.PoNo }}</a></td><td>{{ fmtDate(o.OrderDate) }}</td><td>{{ poStatus[$any(o.Status)] ?? o.Status }}</td><td class="right">{{ inr(o.Total) }}</td></tr>
                  }</tbody>
                </table>
              </section>
            }
          </div>
          <aside class="col-side">
            <section class="card">
              <h3>Contact</h3>
              <dl class="facts">
                <dt>Person</dt><dd>{{ v.ContactName ?? '—' }}</dd>
                <dt>Phone</dt><dd>@if (v.Phone) { <a [href]="'tel:' + v.Phone">{{ v.Phone }}</a> } @else { — }</dd>
                <dt>Email</dt><dd>@if (v.Email) { <a [href]="'mailto:' + v.Email">{{ v.Email }}</a> } @else { — }</dd>
                <dt>GSTIN</dt><dd>{{ v.Gstin ?? '—' }}</dd>
                <dt>Address</dt><dd>{{ v.Address ?? '—' }}</dd>
                <dt>Pays in</dt><dd>{{ v.PaymentTerms === null ? '—' : v.PaymentTerms + ' days' }}</dd>
              </dl>
              @if (v.Notes) { <p class="notes">{{ v.Notes }}</p> }
            </section>
            @if (v.Assets.length) {
              <section class="card">
                <h3>Assets under contract</h3>
                <ul class="asset-list">@for (a of v.Assets; track a.Id) { <li><a [routerLink]="['/app/assets', a.Id]">{{ a.Name }}</a><span class="td-sub">{{ a.Detail }}</span></li> }</ul>
              </section>
            }
          </aside>
        </div>
      } @else if (loading()) { <div class="card"><div class="row-skeleton"></div></div> }
    </div>
    @if (editing() && d()) { <app-vendor-form [vendor]="d()" (closed)="editing.set(false)" (saved)="afterSave('Vendor saved.')" /> }
    @if (contract(); as c) { <app-contract-dialog [contract]="c.contract" [mode]="c.mode" [vendorId]="id()" (closed)="contract.set(null)" (saved)="afterSave($event)" /> }
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @use "scss/mixins" as m;
    @include c.blocks;
    .breadcrumb a { color: t.$color-primary; text-decoration: none; font-weight: 600; }
    h1 .pill { vertical-align: middle; margin-left: 8px; }
    .kpi-card.static { cursor: default; small { font-size: 13px; font-weight: 500; color: t.$color-text-muted; } }
    .v-success { color: t.$color-success; } .v-warning { color: t.$color-warning; } .v-error { color: t.$color-error; }
    .cols { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: start; @include m.tablet { grid-template-columns: 1fr; } }
    .col-main, .col-side { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
    .card { overflow-x: auto; }
    .mini-table { width: 100%; border-collapse: collapse; font-size: 13px;
      th { text-align: left; font-size: 11.5px; text-transform: uppercase; letter-spacing: .03em; color: t.$color-text-muted; padding: 6px 8px; border-bottom: 1px solid t.$color-border; }
      td { padding: 8px; border-bottom: 1px solid t.$color-border; vertical-align: top; } .right { text-align: right; } .nowrap { white-space: nowrap; } }
    a { color: t.$color-primary; text-decoration: none; font-weight: 600; }
    .late { color: t.$color-error; } .ok { color: t.$color-success; }
    .notes { font-size: 13px; white-space: pre-line; color: t.$color-text-body; margin: 12px 0 0; }
    .asset-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; font-size: 13px; li { display: flex; flex-direction: column; } }
  `]
})
export class VendorDetailComponent {
  readonly id = input.required<string>();
  private readonly api = inject(VendorsApi);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  readonly inr = formatInr;
  readonly fmtDate = formatDate;
  readonly typeLabels = CONTRACT_TYPES;
  readonly stateLabels = CONTRACT_STATE;
  readonly stateTone = CONTRACT_TONE;
  readonly woStatus: Record<string, string> = STATUS_LABELS;
  readonly poStatus: Record<string, string> = PO_LABELS;
  readonly d = signal<VendorDetail | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal(inject(ActivatedRoute).snapshot.queryParamMap.has('created') ? 'Vendor added.' : '');
  readonly editing = signal(false);
  readonly contract = signal<{ contract: Contract | null; mode: 'edit' | 'renew' } | null>(null);
  readonly canEdit = computed(() => this.session.can('assets.edit'));
  readonly canCreate = computed(() => this.session.can('assets.create'));

  constructor() { effect(() => this.load(this.id())); }

  load(id: string): void {
    this.api.get(id).subscribe({
      next: v => { this.d.set(v); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(e?.status === 404 ? 'This vendor does not exist.' : apiErrorMessage(e, 'Could not load the vendor.')); }
    });
  }
  tone(rate: number | null): string { return rate === null ? 'muted' : rate >= 90 ? 'success' : rate >= 70 ? 'warning' : 'error'; }
  afterSave(message: string): void { this.editing.set(false); this.contract.set(null); this.notice.set(message); this.error.set(''); this.load(this.id()); }
  remove(): void {
    const v = this.d();
    if (!v || !confirm(`Delete ${v.Name}?`)) return;
    this.api.remove(v.Id).subscribe({
      next: () => void this.router.navigate(['/app/vendors']),
      error: e => this.error.set(apiErrorMessage(e, 'Could not delete the vendor.'))
    });
  }
}

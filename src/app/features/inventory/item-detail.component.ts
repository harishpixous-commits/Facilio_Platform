import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDateTime, formatInr } from '../../core/format/format';
import { InventoryApi, InventoryOptions, ItemDetail, MOVEMENT_LABELS, Movement, StockChange, qty } from './inventory.api';

type Change = StockChange['Kind'];

/** One item: stock in each store, the movement ledger and stock changes (receive, count, move). */
@Component({
  selector: 'app-item-detail',
  standalone: true,
  imports: [FormsModule, RouterModule],
  template: `
    <div class="page">
      <div class="breadcrumb"><a routerLink="/app/inventory">Inventory</a><i class="pi pi-angle-right"></i><span>{{ d()?.Item?.Name ?? 'Item' }}</span></div>
      @if (error()) { <div class="notice error" role="alert"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status"><i class="pi pi-check-circle"></i> {{ notice() }}</div> }
      @if (d(); as d) {
        <div class="page-header">
          <div class="title-row">
            @if (d.PhotoUrl) { <img class="photo" [src]="d.PhotoUrl" alt="" /> }
            <div>
              <h1>{{ d.Item.Name }}</h1>
              <p class="page-subtitle">{{ d.Item.Sku }}{{ d.Item.Category ? ' · ' + d.Item.Category : '' }} · {{ d.Item.Unit }}
                @if (!d.Item.Active) { <span class="pill tone-muted">Inactive</span> }
                @else if (d.Item.Available <= 0) { <span class="pill tone-error">Out of stock</span> }
                @else if (d.Item.Low) { <span class="pill tone-warning">Low stock</span> }
              </p>
            </div>
          </div>
          <div class="header-actions">
            @if (canEdit()) {
              <button type="button" class="btn-outline" (click)="openChange('receipt')"><i class="pi pi-download"></i> Receive</button>
              <button type="button" class="btn-outline" (click)="openChange('transfer')" [disabled]="!d.Stock.length"><i class="pi pi-arrow-right-arrow-left"></i> Move</button>
              <button type="button" class="btn-outline" (click)="openChange('count')"><i class="pi pi-check-square"></i> Count</button>
              <a class="btn-outline" [routerLink]="['/app/inventory/items', d.Item.Id, 'edit']"><i class="pi pi-pencil"></i> Edit</a>
            }
            @if (canBuy()) { <a class="btn-primary" routerLink="/app/inventory/requests/new" [queryParams]="{ item: d.Item.Id }"><i class="pi pi-shopping-cart"></i> Request purchase</a> }
          </div>
        </div>

        <div class="kpi-row">
          <div class="kpi-card static"><span class="kpi-label">On hand</span><span class="kpi-value">{{ q(d.Item.OnHand) }}</span><span class="kpi-sub">{{ d.Item.Unit }} in {{ d.Stock.length }} store{{ d.Stock.length === 1 ? '' : 's' }}</span></div>
          <div class="kpi-card static"><span class="kpi-label">Available</span><span class="kpi-value">{{ q(d.Item.Available) }}</span><span class="kpi-sub">{{ q(d.Item.Reserved) }} reserved for work orders</span></div>
          <div class="kpi-card static"><span class="kpi-label">On order</span><span class="kpi-value">{{ q(d.Item.OnOrder) }}</span><span class="kpi-sub">on open purchase orders</span></div>
          <div class="kpi-card static"><span class="kpi-label">Average cost</span><span class="kpi-value">{{ inr(d.Item.UnitCost) }}</span><span class="kpi-sub">stock value {{ inr(d.Item.StockValue) }}</span></div>
        </div>

        <div class="cols">
          <div class="col-main">
            <section class="card">
              <h3>Stock by store</h3>
              @if (d.Stock.length) {
                <table class="mini-table">
                  <thead><tr><th>Store</th><th>Bin</th><th class="right">On hand</th><th class="right">Reserved</th><th class="right">Available</th></tr></thead>
                  <tbody>@for (s of d.Stock; track s.StoreId) {
                    <tr><td>{{ s.StoreName }} <span class="td-sub">{{ s.StoreCode }}</span></td><td>{{ s.Bin ?? '—' }}</td>
                      <td class="right">{{ q(s.OnHand) }}</td><td class="right">{{ s.Reserved ? q(s.Reserved) : '—' }}</td><td class="right strong">{{ q(s.Available) }}</td></tr>
                  }</tbody>
                </table>
              } @else { <p class="empty-line">Not stocked in any store yet. Use Receive to add stock.</p> }
            </section>
            <section class="card">
              <div class="card-head"><h3>Movements</h3><a class="btn-text" routerLink="/app/inventory" [queryParams]="{ tab: 'movements' }">All movements</a></div>
              @if (d.Movements.length) {
                <table class="mini-table">
                  <thead><tr><th>When</th><th>Store</th><th>Movement</th><th class="right">Change</th><th class="right">Balance</th><th>For</th></tr></thead>
                  <tbody>@for (m of d.Movements; track m.Id) {
                    <tr>
                      <td class="nowrap">{{ fmtDateTime(m.CreatedAt) }}<div class="td-sub">{{ m.ByName ?? 'System' }}</div></td>
                      <td>{{ m.StoreName }}</td>
                      <td>{{ labels[m.Kind] }}@if (m.Note) { <div class="td-sub">{{ m.Note }}</div> }</td>
                      <td class="right"><span [class]="m.Quantity > 0 ? 'plus' : 'minus'">{{ m.Quantity > 0 ? '+' : '' }}{{ q(m.Quantity) }}</span></td>
                      <td class="right">{{ q(m.Balance) }}</td>
                      <td>@if (m.TaskId) { <a [routerLink]="['/app/maintenance', m.TaskId]">{{ m.TaskNo }}</a> } @else if (m.PoId) { <a [routerLink]="['/app/inventory/orders', m.PoId]">{{ m.PoNo }}</a> } @else { — }</td>
                    </tr>
                  }</tbody>
                </table>
              } @else { <p class="empty-line">No movements yet.</p> }
            </section>
          </div>
          <aside class="col-side">
            <section class="card">
              <h3>Details</h3>
              <dl class="facts">
                <dt>Code</dt><dd>{{ d.Item.Sku }}</dd>
                <dt>Unit</dt><dd>{{ d.Item.Unit }}</dd>
                <dt>Reorder at</dt><dd>{{ d.Item.ReorderLevel ? q(d.Item.ReorderLevel) : 'Never' }}</dd>
                <dt>Order qty</dt><dd>{{ d.Item.ReorderQty ? q(d.Item.ReorderQty) : (d.Item.ReorderLevel ? 'Up to ' + q(d.Item.ReorderLevel * 2) : '—') }}</dd>
                <dt>Vendor</dt><dd>{{ d.Item.PreferredVendorName ?? '—' }}</dd>
              </dl>
              @if (d.Description) { <p class="desc">{{ d.Description }}</p> }
            </section>
          </aside>
        </div>
      } @else if (loading()) { <div class="card"><div class="row-skeleton"></div></div> }
    </div>

    @if (change(); as kind) {
      <div class="dialog-backdrop" (click)="change.set(null)"></div>
      <div class="dialog" role="dialog" aria-modal="true" [attr.aria-label]="titles[kind]">
        <h3>{{ titles[kind] }}</h3>
        <form (ngSubmit)="saveChange()">
          <label>{{ kind === 'transfer' ? 'From store' : 'Store' }}
            <select name="store" class="input" [(ngModel)]="form.StoreId" (ngModelChange)="prefillCount()">
              @for (s of options()?.Stores ?? []; track s.Id) { <option [value]="s.Id">{{ s.Name }} ({{ q(onHand(s.Id)) }} on hand)</option> }
            </select>
          </label>
          @if (kind === 'transfer') {
            <label>To store
              <select name="to" class="input" [(ngModel)]="form.ToStoreId">
                <option [ngValue]="null">Choose…</option>
                @for (s of options()?.Stores ?? []; track s.Id) { @if (s.Id !== form.StoreId) { <option [ngValue]="s.Id">{{ s.Name }}</option> } }
              </select>
            </label>
          }
          <label>{{ kind === 'count' ? 'Counted on the shelf' : 'Quantity' }} ({{ d()?.Item?.Unit }})
            <input name="qty" class="input" type="number" min="0" step="any" [(ngModel)]="form.Quantity" />
          </label>
          @if (kind === 'count') { <p class="hint">The difference from {{ q(onHand(form.StoreId)) }} is written to the ledger as a count adjustment.</p> }
          @if (kind === 'receipt') { <label>Price paid per unit (₹) <input name="cost" class="input" type="number" min="0" step="0.01" [(ngModel)]="form.UnitCost" /></label>
            <p class="hint">For goods bought on a purchase order, receive them on the order instead.</p> }
          @if (kind !== 'transfer') { <label>Bin <input name="bin" class="input" maxlength="40" placeholder="Shelf or bin" [(ngModel)]="form.Bin" /></label> }
          <label>Note <input name="note" class="input" maxlength="400" [(ngModel)]="form.Note" /></label>
          @if (changeError()) { <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ changeError() }}</div> }
          <div class="dialog-actions">
            <button type="button" class="btn-outline" (click)="change.set(null)">Cancel</button>
            <button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Saving…' : titles[kind] }}</button>
          </div>
        </form>
      </div>
    }
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @use "scss/mixins" as m;
    @include c.blocks;
    .breadcrumb a { color: t.$color-primary; text-decoration: none; font-weight: 600; }
    .title-row { display: flex; gap: 14px; align-items: center; .pill { margin-left: 6px; } }
    .photo { width: 56px; height: 56px; border-radius: 8px; object-fit: cover; border: 1px solid t.$color-border; }
    .kpi-card.static { cursor: default; }
    .cols { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 16px; align-items: start; @include m.tablet { grid-template-columns: 1fr; } }
    .col-main, .col-side { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
    .mini-table { width: 100%; border-collapse: collapse; font-size: 13px;
      th { text-align: left; font-size: 11.5px; text-transform: uppercase; letter-spacing: .03em; color: t.$color-text-muted; padding: 6px 8px; border-bottom: 1px solid t.$color-border; }
      td { padding: 8px; border-bottom: 1px solid t.$color-border; vertical-align: top; }
      .right { text-align: right; } .nowrap { white-space: nowrap; }
      a { color: t.$color-primary; text-decoration: none; font-weight: 600; } }
    .card { overflow-x: auto; }
    .strong { font-weight: 700; }
    .plus { color: t.$color-success; font-weight: 600; } .minus { color: t.$color-warning; font-weight: 600; }
    .desc { font-size: 13px; color: t.$color-text-body; margin: 12px 0 0; white-space: pre-line; }
    .dialog form { display: flex; flex-direction: column; gap: 12px; > label { display: block; font-size: 13px; font-weight: 600; > .input { margin-top: 6px; } } }
  `]
})
export class ItemDetailComponent {
  readonly id = input.required<string>();
  private readonly api = inject(InventoryApi);
  private readonly session = inject(SessionService);
  readonly labels = MOVEMENT_LABELS;
  readonly q = qty;
  readonly inr = formatInr;
  readonly fmtDateTime = formatDateTime;
  readonly titles: Record<Change, string> = { receipt: 'Receive stock', transfer: 'Move stock', count: 'Record a count' };

  readonly d = signal<ItemDetail | null>(null);
  readonly options = signal<InventoryOptions | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal(inject(ActivatedRoute).snapshot.queryParamMap.has('created') ? 'Item added.' : '');
  readonly change = signal<Change | null>(null);
  readonly changeError = signal('');
  readonly saving = signal(false);
  readonly canEdit = computed(() => this.session.can('inventory.edit'));
  readonly canBuy = computed(() => this.session.can('inventory.create'));

  form: StockChange = { Kind: 'receipt', StoreId: '', Quantity: 0 };

  constructor() {
    effect(() => this.load(this.id()));
    this.api.options().subscribe({ next: o => this.options.set(o), error: () => {} });
  }

  load(id: string): void {
    this.api.item(id).subscribe({
      next: d => { this.d.set(d); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(e?.status === 404 ? 'This item does not exist.' : apiErrorMessage(e, 'Could not load the item.')); }
    });
  }

  onHand(storeId: string | null | undefined): number { return this.d()?.Stock.find(s => s.StoreId === storeId)?.OnHand ?? 0; }

  openChange(kind: Change): void {
    const stocked = this.d()?.Stock.find(s => s.OnHand > 0)?.StoreId;
    const store = (kind === 'receipt' ? null : stocked) ?? this.d()?.Stock[0]?.StoreId ?? this.options()?.Stores[0]?.Id ?? '';
    this.form = { Kind: kind, StoreId: store, ToStoreId: null, Quantity: kind === 'count' ? this.onHand(store) : 0,
      UnitCost: kind === 'receipt' ? this.d()?.Item.UnitCost ?? 0 : null, Bin: this.d()?.Stock.find(s => s.StoreId === store)?.Bin ?? null, Note: null };
    this.changeError.set('');
    this.change.set(kind);
  }

  prefillCount(): void {
    if (this.form.Kind === 'count') this.form.Quantity = this.onHand(this.form.StoreId);
    this.form.Bin = this.d()?.Stock.find(s => s.StoreId === this.form.StoreId)?.Bin ?? null;
  }

  saveChange(): void {
    const f = this.form;
    if (!f.StoreId) { this.changeError.set('Choose a store.'); return; }
    if (f.Kind !== 'count' && !(Number(f.Quantity) > 0)) { this.changeError.set('Enter a quantity.'); return; }
    if (f.Kind === 'transfer' && !f.ToStoreId) { this.changeError.set('Choose the store to move it to.'); return; }
    this.saving.set(true); this.changeError.set('');
    this.api.changeStock(this.id(), { ...f, Quantity: Number(f.Quantity), Bin: f.Kind === 'transfer' ? null : (f.Bin ?? '').trim(), Note: f.Note?.trim() || null }).subscribe({
      next: d => {
        this.d.set(d); this.saving.set(false); this.change.set(null);
        this.notice.set({ receipt: 'Stock received.', transfer: 'Stock moved.', count: 'Count recorded.' }[f.Kind]);
      },
      error: e => { this.saving.set(false); this.changeError.set(apiErrorMessage(e, 'Could not change the stock.')); }
    });
  }

  movementFor(m: Movement): string { return m.TaskNo ?? m.PoNo ?? ''; }
}

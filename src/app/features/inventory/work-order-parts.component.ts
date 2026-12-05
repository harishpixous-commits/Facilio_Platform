import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatInr } from '../../core/format/format';
import { WorkOrderDetail } from '../maintenance/work-orders.api';
import { InventoryApi, InventoryOptions, WorkOrderPart, qty } from './inventory.api';

const CLOSED = ['completed', 'verified', 'cancelled', 'awaiting_approval'];

/**
 * Parts on a work order: reserve from a store, issue what was used, return
 * what was not. Every step changes stock through the inventory ledger.
 */
@Component({
  selector: 'app-work-order-parts',
  standalone: true,
  imports: [FormsModule, RouterModule],
  template: `
    <section class="card">
      <div class="card-head">
        <h3>Parts</h3>
        <span class="progress-text">{{ inr(detail().PartsCost) }}</span>
      </div>
      @if (detail().Parts.length) {
        <table class="mini-table">
          <thead><tr><th>Item</th><th>Store</th><th class="right">Planned</th><th class="right">Used</th><th class="right">Cost</th><th>Status</th><th></th></tr></thead>
          <tbody>
            @for (p of detail().Parts; track p.Id) {
              <tr>
                <td>@if (canSeeStock()) { <a [routerLink]="['/app/inventory/items', p.ItemId]">{{ p.ItemName }}</a> } @else { {{ p.ItemName }} }<div class="td-sub">{{ p.Sku }}</div></td>
                <td>{{ p.StoreName }}</td>
                <td class="right">{{ q(p.Quantity) }} {{ p.Unit }}</td>
                <td class="right">{{ p.Status === 'reserved' ? '—' : q(p.IssuedQty - p.ReturnedQty) }}</td>
                <td class="right">{{ p.Status === 'reserved' ? '—' : inr(p.Cost) }}</td>
                <td><span class="pill" [class]="'tone-' + tone(p)">{{ label(p) }}</span></td>
                <td class="right nowrap">
                  @if (canEdit()) {
                    @if (p.Status === 'reserved' && open()) {
                      <button type="button" class="action-btn" [disabled]="busy()" (click)="ask(p, 'issue')">Issue</button>
                      <button type="button" class="btn-text-danger" [disabled]="busy()" [attr.aria-label]="'Remove ' + p.ItemName" (click)="remove(p)">Remove</button>
                    }
                    @if (p.Status === 'issued') { <button type="button" class="action-btn" [disabled]="busy()" (click)="ask(p, 'return')">Return</button> }
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      } @else if (!canAdd()) { <p class="empty-line">No parts used.</p> }

      @if (canAdd()) {
        <form class="part-form" (ngSubmit)="add()">
          <select name="item" class="input" aria-label="Item" [(ngModel)]="itemId" (ngModelChange)="checkStock()">
            <option value="">Choose a part…</option>
            @for (i of options()?.Items ?? []; track i.Id) { <option [value]="i.Id">{{ i.Name }} — {{ i.Detail }}</option> }
          </select>
          <select name="store" class="input narrow-select" aria-label="Store" [(ngModel)]="storeId" (ngModelChange)="checkStock()">
            @for (s of options()?.Stores ?? []; track s.Id) { <option [value]="s.Id">{{ s.Name }}</option> }
          </select>
          <input name="qty" class="input narrow" type="number" min="0.01" step="any" aria-label="Quantity" placeholder="Qty" [(ngModel)]="quantity" />
          <button class="btn-outline" type="submit" [disabled]="busy() || !itemId || !storeId || !quantity">Reserve</button>
          @if (available() !== null) { <span class="hint stock-hint" [class.short]="(quantity ?? 0) > (available() ?? 0)">{{ q(available()) }} free in this store</span> }
        </form>
        @if (!(options()?.Items ?? []).length && options()) { <p class="hint">No items in the stores yet.@if (canSeeStock()) { <a routerLink="/app/inventory/items/new"> Add one.</a> }</p> }
      }
      @if (error()) { <div class="notice error" role="alert"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
    </section>

    @if (asking(); as a) {
      <div class="dialog-backdrop" (click)="asking.set(null)"></div>
      <div class="dialog" role="dialog" aria-modal="true" [attr.aria-label]="a.step === 'issue' ? 'Issue part' : 'Return part'">
        <h3>{{ a.step === 'issue' ? 'Issue' : 'Return' }} {{ a.part.ItemName }}</h3>
        <form (ngSubmit)="confirm()">
          <label>{{ a.step === 'issue' ? 'How many were used?' : 'How many came back?' }}
            <input name="q" class="input" type="number" min="0.01" step="any" [(ngModel)]="stepQuantity" />
          </label>
          <p class="hint">{{ a.step === 'issue'
            ? 'Planned ' + q(a.part.Quantity) + ' ' + a.part.Unit + '. Anything not used goes back to free stock.'
            : 'Up to ' + q(a.part.IssuedQty - a.part.ReturnedQty) + ' ' + a.part.Unit + ' can come back to ' + a.part.StoreName + '.' }}</p>
          @if (error()) { <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
          <div class="dialog-actions">
            <button type="button" class="btn-outline" (click)="asking.set(null)">Back</button>
            <button type="submit" class="btn-primary" [disabled]="busy() || !stepQuantity">{{ busy() ? 'Saving…' : (a.step === 'issue' ? 'Issue' : 'Return') }}</button>
          </div>
        </form>
      </div>
    }
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @include c.blocks;
    .progress-text { font-size: 12.5px; color: t.$color-text-muted; font-weight: 600; }
    .mini-table { width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 10px;
      th { text-align: left; font-size: 11.5px; text-transform: uppercase; letter-spacing: .03em; color: t.$color-text-muted; padding: 6px 8px; border-bottom: 1px solid t.$color-border; }
      td { padding: 8px; border-bottom: 1px solid t.$color-border; vertical-align: top; }
      a { color: t.$color-primary; text-decoration: none; font-weight: 600; }
      .action-btn + .btn-text-danger { margin-left: 4px; } }
    .part-form { display: flex; gap: 8px; flex-wrap: wrap; align-items: center;
      > select:first-child { flex: 1 1 220px; } .narrow-select { flex: 0 1 170px; } .narrow { width: 90px; } }
    .stock-hint { flex-basis: 100%; &.short { color: t.$color-error; } }
    .notice { margin-top: 10px; }
  `]
})
export class WorkOrderPartsComponent {
  readonly detail = input.required<WorkOrderDetail>();
  readonly changed = output<WorkOrderDetail>();

  private readonly api = inject(InventoryApi);
  private readonly session = inject(SessionService);
  readonly inr = formatInr;
  readonly q = qty;

  readonly options = signal<InventoryOptions | null>(null);
  readonly available = signal<number | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly asking = signal<{ part: WorkOrderPart; step: 'issue' | 'return' } | null>(null);

  itemId = '';
  storeId = '';
  quantity: number | null = 1;
  stepQuantity: number | null = null;

  readonly canEdit = computed(() => this.session.can('maintenance.edit'));
  readonly canSeeStock = computed(() => this.session.can('inventory.view'));
  readonly open = computed(() => !CLOSED.includes(this.detail().Summary.Status));
  readonly canAdd = computed(() => this.canEdit() && this.open());

  constructor() {
    if (this.session.can('maintenance.edit') || this.session.can('inventory.view'))
      this.api.options().subscribe({
        next: o => { this.options.set(o); this.storeId = o.Stores[0]?.Id ?? ''; },
        error: () => this.options.set(null)
      });
  }

  checkStock(): void {
    this.available.set(null);
    if (!this.itemId || !this.storeId) return;
    const sku = (this.options()?.Items.find(i => i.Id === this.itemId)?.Detail ?? '').split(' · ')[0];
    this.api.items({ storeId: this.storeId, search: sku, pageSize: 5 }).subscribe({
      next: page => this.available.set(page.Items.find(i => i.Id === this.itemId)?.Available ?? 0),
      error: () => this.available.set(null)
    });
  }

  add(): void {
    if (!this.itemId || !this.storeId || !this.quantity || this.quantity <= 0) { this.error.set('Choose a part, a store and how many.'); return; }
    this.run(this.api.addPart(this.detail().Summary.Id, { ItemId: this.itemId, StoreId: this.storeId, Quantity: this.quantity }), () => {
      this.itemId = ''; this.quantity = 1; this.available.set(null);
    });
  }

  ask(part: WorkOrderPart, step: 'issue' | 'return'): void {
    this.error.set('');
    this.stepQuantity = step === 'issue' ? part.Quantity : part.IssuedQty - part.ReturnedQty;
    this.asking.set({ part, step });
  }

  confirm(): void {
    const a = this.asking();
    if (!a || !this.stepQuantity || this.stepQuantity <= 0) { this.error.set('Enter a quantity.'); return; }
    this.run(this.api.movePart(this.detail().Summary.Id, a.part.Id, a.step, this.stepQuantity), () => this.asking.set(null));
  }

  remove(part: WorkOrderPart): void { this.run(this.api.removePart(this.detail().Summary.Id, part.Id)); }

  label(p: WorkOrderPart): string {
    return { reserved: 'Reserved', issued: p.ReturnedQty > 0 ? 'Partly returned' : 'Issued', returned: 'Returned', cancelled: 'Cancelled' }[p.Status];
  }
  tone(p: WorkOrderPart): string { return { reserved: 'info', issued: 'success', returned: 'muted', cancelled: 'muted' }[p.Status]; }

  private run(call: Observable<WorkOrderDetail>, done?: () => void): void {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    call.subscribe({
      next: d => { this.busy.set(false); this.changed.emit(d); done?.(); if (this.itemId) this.checkStock(); },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'That did not work. Try again.')); }
    });
  }
}

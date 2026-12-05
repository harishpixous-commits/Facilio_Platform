import { Component, computed, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { formatInr } from '../../core/format/format';
import { OptionItem } from '../maintenance/work-orders.api';
import { InventoryApi, PurchaseLineBody, UNITS } from './inventory.api';

/** Editable lines of a purchase request or order: a stocked item, or free text for services and one-off goods. */
@Component({
  selector: 'app-purchase-lines',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="lines">
      <table class="lines-table">
        <thead><tr><th>Item or description</th><th class="qty">Qty</th><th class="unit">Unit</th><th class="cost">{{ priceLabel() }} (₹)</th><th class="amt">Amount</th><th></th></tr></thead>
        <tbody>
          @for (l of lines(); track $index; let i = $index) {
            <tr>
              <td>
                <select class="input" [attr.aria-label]="'Item for line ' + (i + 1)" [ngModel]="l.ItemId" (ngModelChange)="pick(i, $event)" [ngModelOptions]="{ standalone: true }">
                  <option [ngValue]="null">Not a stocked item (type below)</option>
                  @for (it of items(); track it.Id) { <option [ngValue]="it.Id">{{ it.Name }} — {{ it.Detail }}</option> }
                </select>
                @if (!l.ItemId) { <input class="input desc" maxlength="240" placeholder="What to buy (goods or a service)" [attr.aria-label]="'Description for line ' + (i + 1)" [ngModel]="l.Description" (ngModelChange)="set(i, { Description: $event })" [ngModelOptions]="{ standalone: true }" /> }
              </td>
              <td><input class="input" type="number" min="0.01" step="any" [attr.aria-label]="'Quantity for line ' + (i + 1)" [ngModel]="l.Quantity" (ngModelChange)="set(i, { Quantity: +$event })" [ngModelOptions]="{ standalone: true }" /></td>
              <td>
                @if (l.ItemId) { <span class="unit-text">{{ l.Unit }}</span> }
                @else { <input class="input" maxlength="16" list="pl-units" [attr.aria-label]="'Unit for line ' + (i + 1)" [ngModel]="l.Unit" (ngModelChange)="set(i, { Unit: $event })" [ngModelOptions]="{ standalone: true }" /> }
              </td>
              <td><input class="input" type="number" min="0" step="0.01" [attr.aria-label]="'Price for line ' + (i + 1)" [ngModel]="l.UnitCost" (ngModelChange)="set(i, { UnitCost: +$event })" [ngModelOptions]="{ standalone: true }" /></td>
              <td class="amt">{{ inr((l.Quantity || 0) * (l.UnitCost || 0)) }}</td>
              <td><button type="button" class="btn-text-danger" [attr.aria-label]="'Remove line ' + (i + 1)" (click)="remove(i)" [disabled]="lines().length === 1"><i class="pi pi-times"></i></button></td>
            </tr>
          }
        </tbody>
      </table>
      <datalist id="pl-units">@for (u of units; track u) { <option [value]="u"></option> }</datalist>
      <div class="lines-foot">
        <button type="button" class="btn-outline" (click)="addLine()"><i class="pi pi-plus"></i> Add line</button>
        <span class="total">Subtotal <strong>{{ inr(subtotal()) }}</strong></span>
      </div>
    </div>
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @include c.blocks;
    .lines { overflow-x: auto; }
    .lines-table { width: 100%; border-collapse: collapse; min-width: 640px;
      th { text-align: left; font-size: 11.5px; text-transform: uppercase; letter-spacing: .03em; color: t.$color-text-muted; padding: 6px; border-bottom: 1px solid t.$color-border; }
      td { padding: 6px; vertical-align: top; border-bottom: 1px solid t.$color-border; }
      .qty { width: 90px; } .unit { width: 80px; } .cost { width: 120px; } .amt { width: 110px; text-align: right; white-space: nowrap; padding-top: 14px; } }
    .desc { margin-top: 6px; }
    .unit-text { display: inline-block; padding-top: 9px; font-size: 13px; color: t.$color-text-muted; }
    .lines-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; gap: 10px; flex-wrap: wrap; }
    .total { font-size: 14px; color: t.$color-text-muted; strong { color: t.$color-text-strong; margin-left: 6px; } }
  `]
})
export class PurchaseLinesComponent {
  readonly lines = model.required<PurchaseLineBody[]>();
  readonly items = input<OptionItem[]>([]);
  readonly priceLabel = input('Price');
  private readonly api = inject(InventoryApi);
  readonly units = UNITS;
  readonly inr = formatInr;
  readonly subtotal = computed(() => this.lines().reduce((sum, l) => sum + (l.Quantity || 0) * (l.UnitCost || 0), 0));

  set(i: number, patch: Partial<PurchaseLineBody>): void { this.lines.update(ls => ls.map((l, j) => (j === i ? { ...l, ...patch } : l))); }
  pick(i: number, itemId: string | null): void {
    const [sku, unit] = (this.items().find(x => x.Id === itemId)?.Detail ?? '').split(' · ');
    this.set(i, { ItemId: itemId, Description: null, Unit: itemId ? unit || 'pcs' : 'pcs' });
    // Prefill the price with the item's average cost when none was typed.
    if (itemId && !this.lines()[i].UnitCost)
      this.api.items({ search: sku, pageSize: 5 }).subscribe({
        next: page => { const cost = page.Items.find(x => x.Id === itemId)?.UnitCost; if (cost && this.lines()[i]?.ItemId === itemId) this.set(i, { UnitCost: cost }); },
        error: () => {}
      });
  }
  addLine(): void { this.lines.update(ls => [...ls, blankLine()]); }
  remove(i: number): void { this.lines.update(ls => ls.filter((_, j) => j !== i)); }
}

export function blankLine(): PurchaseLineBody { return { ItemId: null, Description: '', Quantity: 1, Unit: 'pcs', UnitCost: 0 }; }

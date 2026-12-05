import { Component, computed, inject, input, signal, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { apiErrorMessage, apiFieldErrors } from '../../core/api/api.config';
import { ACCEPT_IMAGES, FilesApi } from '../../core/files/files.api';
import { InventoryApi, InventoryOptions, ItemBody, UNITS } from './inventory.api';

/** /app/inventory/items/new and /app/inventory/items/:id/edit. */
@Component({
  selector: 'app-item-edit',
  standalone: true,
  imports: [FormsModule, RouterModule],
  template: `
    <div class="page">
      <div class="breadcrumb"><a routerLink="/app/inventory">Inventory</a><i class="pi pi-angle-right"></i>
        @if (id()) { <a [routerLink]="['/app/inventory/items', id()]">{{ form.Name || 'Item' }}</a><i class="pi pi-angle-right"></i><span>Edit</span> } @else { <span>New item</span> }
      </div>
      <div class="page-header"><div><h1>{{ id() ? 'Edit item' : 'New item' }}</h1><p class="page-subtitle">A spare part or consumable you keep in a store</p></div></div>
      @if (error()) { <div class="notice error" role="alert"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }

      <form class="card" (ngSubmit)="save()" novalidate>
        <div class="grid">
          <label class="full">Name <span class="req">*</span>
            <input name="name" class="input" maxlength="160" placeholder="AHU pleated filter 24x24" [class.invalid]="fields()['name']" [(ngModel)]="form.Name" />
            @if (fields()['name']) { <span class="field-error">{{ fields()['name'] }}</span> }
          </label>
          <label>Code
            <input name="sku" class="input" maxlength="40" [placeholder]="id() ? '' : 'Left empty: ITM-00001, ITM-00002…'" [class.invalid]="fields()['sku']" [(ngModel)]="form.Sku" />
            @if (fields()['sku']) { <span class="field-error">{{ fields()['sku'] }}</span> }
          </label>
          <label>Category
            <input name="category" class="input" maxlength="60" list="inv-categories" placeholder="HVAC, Electrical, Plumbing…" [(ngModel)]="form.Category" />
            <datalist id="inv-categories">@for (c of options()?.Categories ?? []; track c) { <option [value]="c"></option> }</datalist>
          </label>
          <label>Unit <span class="req">*</span>
            <input name="unit" class="input" maxlength="16" list="inv-units" [class.invalid]="fields()['unit']" [(ngModel)]="form.Unit" />
            <datalist id="inv-units">@for (u of units; track u) { <option [value]="u"></option> }</datalist>
            @if (fields()['unit']) { <span class="field-error">{{ fields()['unit'] }}</span> }
          </label>
          <label>Unit cost (₹)
            <input name="cost" class="input" type="number" min="0" step="0.01" [class.invalid]="fields()['unitCost']" [(ngModel)]="form.UnitCost" />
            <span class="hint">{{ id() ? 'Kept as the average of what was paid; receipts update it.' : 'What one unit costs now; later receipts average it.' }}</span>
            @if (fields()['unitCost']) { <span class="field-error">{{ fields()['unitCost'] }}</span> }
          </label>
          <label>Reorder level
            <input name="level" class="input" type="number" min="0" step="any" [(ngModel)]="form.ReorderLevel" />
            <span class="hint">When free stock plus what is on order falls to this, the daily reorder check drafts a request. 0 = never.</span>
          </label>
          <label>Reorder quantity
            <input name="qty" class="input" type="number" min="0" step="any" [(ngModel)]="form.ReorderQty" />
            <span class="hint">How many to order each time. 0 = enough to reach twice the reorder level.</span>
          </label>
          <label>Preferred vendor
            <select name="vendor" class="input" [(ngModel)]="form.PreferredVendorId">
              <option [ngValue]="null">None</option>@for (v of options()?.Vendors ?? []; track v.Id) { <option [ngValue]="v.Id">{{ v.Name }}</option> }
            </select>
          </label>
          <label class="full">Description <textarea name="desc" class="input" rows="2" maxlength="1000" placeholder="Size, part number, compatible equipment" [(ngModel)]="form.Description"></textarea></label>
          @if (!id()) {
            <label>Opening stock
              <input name="oq" class="input" type="number" min="0" step="any" [class.invalid]="fields()['openingQuantity']" [(ngModel)]="form.OpeningQuantity" />
              @if (fields()['openingQuantity']) { <span class="field-error">{{ fields()['openingQuantity'] }}</span> }
            </label>
            <label>In store
              <select name="os" class="input" [class.invalid]="fields()['openingStoreId']" [(ngModel)]="form.OpeningStoreId">
                <option [ngValue]="null">Choose…</option>@for (s of options()?.Stores ?? []; track s.Id) { <option [ngValue]="s.Id">{{ s.Name }}</option> }
              </select>
              @if (fields()['openingStoreId']) { <span class="field-error">{{ fields()['openingStoreId'] }}</span> }
              @if (options() && !options()!.Stores.length) { <span class="hint">No stores yet: add one on the Stores tab first.</span> }
            </label>
          }
          <div class="full photo-row">
            @if (photoUrl()) { <img [src]="photoUrl()" alt="Item photo" class="photo" /> }
            <label class="btn-outline upload">{{ uploading() ? 'Uploading…' : (photoUrl() ? 'Change photo' : 'Add a photo') }}
              <input type="file" [accept]="accept" (change)="upload($event)" hidden />
            </label>
            @if (photoUrl()) { <button type="button" class="btn-text-danger" (click)="form.PhotoFileId = null; photoUrl.set(null)">Remove photo</button> }
          </div>
          @if (id()) { <label class="check full"><input type="checkbox" name="active" [(ngModel)]="form.Active" /> Active (inactive items cannot be picked for work orders)</label> }
        </div>
        <div class="dialog-actions">
          <a class="btn-outline" [routerLink]="id() ? ['/app/inventory/items', id()] : '/app/inventory'">Cancel</a>
          <button type="submit" class="btn-primary" [disabled]="saving() || uploading()">{{ saving() ? 'Saving…' : (id() ? 'Save changes' : 'Add item') }}</button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @include c.blocks;
    .breadcrumb a { color: t.$color-primary; text-decoration: none; font-weight: 600; }
    form.card { display: flex; flex-direction: column; gap: 16px; max-width: 860px; }
    .photo-row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .photo { width: 72px; height: 72px; object-fit: cover; border-radius: 8px; border: 1px solid t.$color-border; }
    .upload { cursor: pointer; font-size: 13px; font-weight: 600; }
  `]
})
export class ItemEditComponent {
  readonly id = input<string>();
  private readonly api = inject(InventoryApi);
  private readonly files = inject(FilesApi);
  private readonly router = inject(Router);
  readonly units = UNITS;
  readonly accept = ACCEPT_IMAGES;

  readonly options = signal<InventoryOptions | null>(null);
  readonly error = signal('');
  readonly fields = signal<Record<string, string>>({});
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly photoUrl = signal<string | null>(null);
  readonly editing = computed(() => !!this.id());

  form: ItemBody = { Sku: '', Name: '', Category: '', Unit: 'pcs', Description: '', UnitCost: 0, ReorderLevel: 0, ReorderQty: 0,
    PreferredVendorId: null, PhotoFileId: null, Active: true, OpeningStoreId: null, OpeningQuantity: 0 };

  constructor() {
    this.api.options().subscribe({
      next: o => { this.options.set(o); if (!this.id() && o.Stores.length === 1) this.form.OpeningStoreId = o.Stores[0].Id; },
      error: () => {}
    });
    effect(() => {
      const id = this.id();
      if (!id) return;
      this.api.item(id).subscribe({
        next: d => {
          const i = d.Item;
          this.form = { Sku: i.Sku, Name: i.Name, Category: i.Category ?? '', Unit: i.Unit, Description: d.Description ?? '', UnitCost: i.UnitCost,
            ReorderLevel: i.ReorderLevel, ReorderQty: i.ReorderQty, PreferredVendorId: i.PreferredVendorId, PhotoFileId: i.PhotoFileId, Active: i.Active };
          this.photoUrl.set(d.PhotoUrl);
        },
        error: e => this.error.set(apiErrorMessage(e, 'Could not load the item.'))
      });
    });
  }

  upload(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const problem = this.files.check(file, true);
    if (problem) { this.error.set(problem); return; }
    this.uploading.set(true);
    this.files.upload(file).subscribe({
      next: f => { this.form.PhotoFileId = f.Id; this.photoUrl.set(f.Url); this.uploading.set(false); },
      error: e => { this.uploading.set(false); this.error.set(apiErrorMessage(e, 'Could not upload the photo.')); }
    });
  }

  save(): void {
    const f = this.form;
    const fields: Record<string, string> = {};
    if (!f.Name.trim()) fields['name'] = 'Enter a name.';
    if (!f.Unit.trim()) fields['unit'] = 'Enter the unit (pcs, m, l…).';
    if (!this.id() && (f.OpeningQuantity ?? 0) > 0 && !f.OpeningStoreId) fields['openingStoreId'] = 'Choose the store for the opening stock.';
    this.fields.set(fields);
    if (Object.keys(fields).length) { this.error.set('Please correct the highlighted fields.'); return; }
    const body: ItemBody = {
      ...f, Sku: f.Sku?.trim() || null, Name: f.Name.trim(), Category: f.Category?.trim() || null, Unit: f.Unit.trim(),
      Description: f.Description?.trim() || null, UnitCost: Number(f.UnitCost) || 0, ReorderLevel: Number(f.ReorderLevel) || 0,
      ReorderQty: Number(f.ReorderQty) || 0, OpeningQuantity: Number(f.OpeningQuantity) || 0
    };
    this.saving.set(true); this.error.set('');
    this.api.saveItem(body, this.id()).subscribe({
      next: d => { this.saving.set(false); void this.router.navigate(['/app/inventory/items', d.Item.Id], { queryParams: this.id() ? {} : { created: 1 } }); },
      error: e => { this.saving.set(false); this.fields.set(apiFieldErrors(e)); this.error.set(apiErrorMessage(e, 'Could not save the item.')); }
    });
  }
}

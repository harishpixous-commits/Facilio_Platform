import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { ACCEPT_DOCUMENTS, FilesApi } from '../../core/files/files.api';
import { formatDate, formatDateTime, formatInr } from '../../core/format/format';
import { InventoryApi, InventoryOptions, PO_LABELS, PO_TONE, PoBody, PoDetail, PurchaseLineBody, qty } from './inventory.api';
import { PurchaseLinesComponent, blankLine } from './purchase-lines.component';

/**
 * /app/inventory/orders/new and /:id. Draft orders are edited here; sending
 * fixes them; goods are received in part or in full, each receipt adding the
 * stock to the order's store at the order price. The page prints as the
 * purchase order document for the vendor.
 */
@Component({
  selector: 'app-purchase-order',
  standalone: true,
  imports: [FormsModule, RouterModule, PurchaseLinesComponent],
  template: `
    <div class="page">
      <div class="breadcrumb no-print"><a routerLink="/app/inventory" [queryParams]="{ tab: 'orders' }">Purchase orders</a><i class="pi pi-angle-right"></i><span>{{ d()?.Order?.PoNo ?? 'New order' }}</span></div>
      @if (error()) { <div class="notice error no-print" role="alert"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
      @if (notice()) { <div class="notice success no-print" role="status"><i class="pi pi-check-circle"></i> {{ notice() }}</div> }

      @if (editing()) {
        <div class="page-header"><div><h1>{{ id() ? 'Edit ' + (d()?.Order?.PoNo ?? '') : 'New purchase order' }}</h1>
          <p class="page-subtitle">Orders above the approval limit should start as a purchase request.</p></div></div>
        <form class="card" (ngSubmit)="save()">
          <div class="grid">
            <label>Vendor <span class="req">*</span>
              <select name="vendor" class="input" [(ngModel)]="form.VendorId">
                <option value="">Choose…</option>@for (v of options()?.Vendors ?? []; track v.Id) { <option [value]="v.Id">{{ v.Name }}</option> }
              </select>
              @if (options() && !options()!.Vendors.length) { <span class="hint">No active vendors yet.</span> }
            </label>
            <label>Deliver to store <span class="req">*</span>
              <select name="store" class="input" [(ngModel)]="form.StoreId">
                <option value="">Choose…</option>@for (s of options()?.Stores ?? []; track s.Id) { <option [value]="s.Id">{{ s.Name }}</option> }
              </select>
            </label>
            <label>Expected delivery <input name="exp" class="input" type="date" [(ngModel)]="form.ExpectedDate" /></label>
            <label>GST % <input name="tax" class="input" type="number" min="0" max="100" step="0.01" [(ngModel)]="form.TaxPercent" (ngModelChange)="taxPercent.set(+$event || 0)" /></label>
            <label class="full">Notes for the vendor <textarea name="notes" class="input" rows="2" maxlength="1000" [(ngModel)]="form.Notes"></textarea></label>
          </div>
          <app-purchase-lines [(lines)]="lines" [items]="options()?.Items ?? []" />
          <div class="totals">GST {{ inr(tax()) }} · <strong>Total {{ inr(subtotal() + tax()) }}</strong></div>
          <div class="dialog-actions">
            <a class="btn-outline" [routerLink]="id() ? ['/app/inventory/orders', id()] : '/app/inventory'" [queryParams]="id() ? {} : { tab: 'orders' }">Cancel</a>
            <button type="submit" class="btn-primary" [disabled]="busy()">{{ busy() ? 'Saving…' : 'Save draft' }}</button>
          </div>
        </form>
      } @else if (d(); as d) {
        <div class="page-header no-print">
          <div>
            <h1>{{ d.Order.PoNo }} <span class="pill" [class]="'tone-' + tone[d.Order.Status]">{{ labels[d.Order.Status] }}</span>@if (d.Order.Late) { <span class="pill tone-error">Late</span> }</h1>
            <p class="page-subtitle">{{ d.Order.VendorName }} · deliver to {{ d.Order.StoreName }}@if (d.Order.PrNo) { · from <a [routerLink]="['/app/inventory/requests', d.Order.PrId]">{{ d.Order.PrNo }}</a> }</p>
          </div>
          <div class="header-actions">
            @if (has('cancel') && canEdit()) { <button type="button" class="btn-text-danger" [disabled]="busy()" (click)="step('cancel')">Cancel order</button> }
            <button type="button" class="btn-outline" (click)="print()"><i class="pi pi-print"></i> Print / PDF</button>
            @if (has('edit') && canEdit()) { <a class="btn-outline" [routerLink]="[]" [queryParams]="{ edit: 1 }"><i class="pi pi-pencil"></i> Edit</a> }
            @if (has('send') && canEdit()) {
              <button type="button" class="btn-outline" [disabled]="busy()" (click)="step('send')"><i class="pi pi-check"></i> Mark as sent</button>
              <button type="button" class="btn-primary" [disabled]="busy() || !d.CanEmail" [attr.title]="d.EmailBlockedReason" (click)="emailVendor()"><i class="pi pi-send"></i> Email to vendor</button>
            }
            @if (has('receive') && canEdit()) { <button type="button" class="btn-primary" [disabled]="busy()" (click)="openReceive()"><i class="pi pi-download"></i> Receive goods</button> }
          </div>
        </div>
        @if (d.Order.Status === 'draft') {
          <div class="notice info no-print"><i class="pi pi-info-circle"></i>
            @if (d.CanEmail) { Email it to {{ d.Order.VendorEmail }} from here, or print it and mark it as sent. Goods can be received once it is sent. }
            @else { {{ d.EmailBlockedReason }} Then mark it as sent; goods can be received once it is sent. }
          </div>
        }

        <article class="card document">
          <header class="doc-head">
            <div><div class="doc-org">{{ d.OrgName }}</div><div class="doc-title">Purchase order</div></div>
            <dl class="doc-meta">
              <dt>Number</dt><dd>{{ d.Order.PoNo }}</dd>
              <dt>Date</dt><dd>{{ fmtDate(d.Order.OrderDate ?? d.Order.CreatedAt) }}</dd>
              <dt>Expected</dt><dd>{{ fmtDate(d.Order.ExpectedDate) }}</dd>
            </dl>
          </header>
          <div class="doc-parties">
            <div><div class="doc-label">Vendor</div><div class="strong">{{ d.Order.VendorName }}</div><div>{{ d.Order.VendorEmail }}</div></div>
            <div><div class="doc-label">Deliver to</div><div>{{ d.StoreAddress }}</div></div>
          </div>
          <table class="mini-table">
            <thead><tr><th>#</th><th>Description</th><th class="right">Qty</th><th class="right">Price</th><th class="right">Amount</th><th class="right no-print">Received</th></tr></thead>
            <tbody>@for (l of d.Lines; track l.Id; let i = $index) {
              <tr><td>{{ i + 1 }}</td><td>{{ l.Description }}</td><td class="right">{{ q(l.Quantity) }} {{ l.Unit }}</td><td class="right">{{ inr(l.UnitCost) }}</td><td class="right">{{ inr(l.Amount) }}</td>
                <td class="right no-print"><span [class.done]="l.ReceivedQty >= l.Quantity">{{ q(l.ReceivedQty) }} / {{ q(l.Quantity) }}</span></td></tr>
            }</tbody>
            <tfoot>
              <tr><td colspan="4" class="right">Subtotal</td><td class="right">{{ inr(d.Order.Subtotal) }}</td><td class="no-print"></td></tr>
              <tr><td colspan="4" class="right">GST {{ q(d.Order.TaxPercent) }}%</td><td class="right">{{ inr(d.Order.TaxAmount) }}</td><td class="no-print"></td></tr>
              <tr class="grand"><td colspan="4" class="right">Total</td><td class="right">{{ inr(d.Order.Total) }}</td><td class="no-print"></td></tr>
            </tfoot>
          </table>
          @if (d.Order.Notes) { <p class="doc-notes">{{ d.Order.Notes }}</p> }
        </article>

        @if (d.Receipts.length) {
          <section class="card no-print">
            <h3>Goods received</h3>
            <table class="mini-table">
              <thead><tr><th>Receipt</th><th>When</th><th>By</th><th class="right">Lines</th><th>Note</th><th>Invoice</th></tr></thead>
              <tbody>@for (r of d.Receipts; track r.Id) {
                <tr><td class="strong">{{ r.ReceiptNo }}</td><td>{{ fmtDateTime(r.ReceivedAt) }}</td><td>{{ r.ReceivedByName ?? '—' }}</td><td class="right">{{ r.LineCount }}</td>
                  <td>{{ r.Note ?? '—' }}</td><td>@if (r.InvoiceUrl) { <a [href]="r.InvoiceUrl" target="_blank" rel="noopener">Open</a> } @else { — }</td></tr>
              }</tbody>
            </table>
          </section>
        }
      } @else if (loading()) { <div class="card"><div class="row-skeleton"></div></div> }
    </div>

    @if (receiving()) {
      <div class="dialog-backdrop" (click)="receiving.set(false)"></div>
      <div class="dialog wide" role="dialog" aria-modal="true" aria-label="Receive goods">
        <h3>Receive goods on {{ d()?.Order?.PoNo }}</h3>
        <form (ngSubmit)="receive()">
          <table class="mini-table">
            <thead><tr><th>Line</th><th class="right">Still to come</th><th class="right">Arrived now</th></tr></thead>
            <tbody>@for (r of receiveRows; track r.PoLineId) {
              <tr><td>{{ r.Description }}</td><td class="right">{{ q(r.Left) }} {{ r.Unit }}</td>
                <td class="right"><input class="input qty-in" type="number" min="0" [max]="r.Left" step="any" [attr.aria-label]="'Arrived: ' + r.Description" [(ngModel)]="r.Quantity" [ngModelOptions]="{ standalone: true }" /></td></tr>
            }</tbody>
          </table>
          <label>Note <input name="note" class="input" maxlength="400" placeholder="Delivery challan number, condition…" [(ngModel)]="receiveNote" /></label>
          <div class="upload-row">
            <label class="btn-outline upload">{{ uploading() ? 'Uploading…' : (invoiceName() ? 'Change invoice' : 'Attach vendor invoice') }}<input type="file" [accept]="acceptDocs" (change)="uploadInvoice($event)" hidden /></label>
            @if (invoiceName()) { <span class="hint">{{ invoiceName() }}</span> }
          </div>
          <p class="hint">Stocked items go into {{ d()?.Order?.StoreName }} at the order price; the average cost is updated.</p>
          @if (dialogError()) { <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ dialogError() }}</div> }
          <div class="dialog-actions">
            <button type="button" class="btn-outline" (click)="receiving.set(false)">Back</button>
            <button type="button" class="btn-outline" (click)="receiveAll()">Everything arrived</button>
            <button type="submit" class="btn-primary" [disabled]="busy() || uploading()">{{ busy() ? 'Saving…' : 'Record receipt' }}</button>
          </div>
        </form>
      </div>
    }
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @include c.blocks;
    .breadcrumb a, .page-subtitle a { color: t.$color-primary; text-decoration: none; font-weight: 600; }
    h1 .pill { vertical-align: middle; margin-left: 8px; }
    form.card { display: flex; flex-direction: column; gap: 16px; }
    .totals { text-align: right; font-size: 14px; color: t.$color-text-muted; strong { color: t.$color-text-strong; } }
    .card { overflow-x: auto; }
    .mini-table { width: 100%; border-collapse: collapse; font-size: 13.5px;
      th { text-align: left; font-size: 11.5px; text-transform: uppercase; letter-spacing: .03em; color: t.$color-text-muted; padding: 6px 8px; border-bottom: 1px solid t.$color-border; }
      td { padding: 9px 8px; border-bottom: 1px solid t.$color-border; vertical-align: middle; } tfoot td { border-bottom: none; }
      .right { text-align: right; } a { color: t.$color-primary; text-decoration: none; font-weight: 600; }
      .grand td { font-weight: 700; font-size: 15px; color: t.$color-text-strong; border-top: 2px solid t.$color-border; } }
    .done { color: t.$color-success; font-weight: 600; }
    .strong { font-weight: 600; color: t.$color-text-strong; }
    .notice.info { background: t.$color-info-bg; color: t.$color-info; }
    .document { display: flex; flex-direction: column; gap: 18px; }
    .doc-head { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; border-bottom: 1px solid t.$color-border; padding-bottom: 14px; }
    .doc-org { font-size: 18px; font-weight: 700; color: t.$color-text-strong; }
    .doc-title { font-size: 13px; text-transform: uppercase; letter-spacing: .08em; color: t.$color-text-muted; margin-top: 2px; }
    .doc-meta { display: grid; grid-template-columns: auto auto; gap: 4px 14px; margin: 0; font-size: 13px; dt { color: t.$color-text-muted; } dd { margin: 0; font-weight: 600; } }
    .doc-parties { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 13.5px; }
    .doc-label { font-size: 11.5px; text-transform: uppercase; letter-spacing: .05em; color: t.$color-text-muted; margin-bottom: 4px; }
    .doc-notes { margin: 0; font-size: 13px; white-space: pre-line; color: t.$color-text-body; }
    .dialog.wide { width: min(640px, calc(100vw - 32px)); }
    .dialog form { display: flex; flex-direction: column; gap: 12px; > label { display: block; font-size: 13px; font-weight: 600; > .input { margin-top: 6px; } } }
    .qty-in { width: 110px; text-align: right; }
    .upload-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; } .upload { cursor: pointer; font-size: 13px; font-weight: 600; }
    @media print {
      .no-print { display: none !important; }
      .document { box-shadow: none; border: none; padding: 0; }
    }
  `]
})
export class PurchaseOrderComponent {
  readonly id = input<string>();
  readonly edit = input<string>();
  private readonly api = inject(InventoryApi);
  private readonly files = inject(FilesApi);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  readonly labels = PO_LABELS;
  readonly tone = PO_TONE;
  readonly inr = formatInr;
  readonly q = qty;
  readonly fmtDate = formatDate;
  readonly fmtDateTime = formatDateTime;
  readonly acceptDocs = ACCEPT_DOCUMENTS;

  readonly d = signal<PoDetail | null>(null);
  readonly options = signal<InventoryOptions | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly uploading = signal(false);
  readonly error = signal('');
  readonly notice = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('done') ?? '');
  readonly dialogError = signal('');
  readonly receiving = signal(false);
  readonly invoiceName = signal('');
  readonly linesSignal = signal<PurchaseLineBody[]>([blankLine()]);
  readonly canEdit = computed(() => this.session.can('inventory.edit'));
  readonly editing = computed(() => (!this.id() && this.session.can('inventory.create')) || (!!this.edit() && this.canEdit() && this.d()?.Order.Status === 'draft'));
  readonly subtotal = computed(() => this.linesSignal().reduce((s, l) => s + (l.Quantity || 0) * (l.UnitCost || 0), 0));
  readonly taxPercent = signal(18);
  readonly tax = computed(() => Math.round(this.subtotal() * this.taxPercent()) / 100);

  form: Omit<PoBody, 'Lines' | 'TaxPercent'> & { TaxPercent: number } = { VendorId: '', StoreId: '', ExpectedDate: null, TaxPercent: 18, Notes: null };
  get lines(): PurchaseLineBody[] { return this.linesSignal(); }
  set lines(value: PurchaseLineBody[]) { this.linesSignal.set(value); this.taxPercent.set(Number(this.form.TaxPercent) || 0); }
  receiveRows: { PoLineId: string; Description: string; Unit: string; Left: number; Quantity: number }[] = [];
  receiveNote = '';
  invoiceFileId: string | null = null;

  constructor() {
    this.api.options().subscribe({
      next: o => { this.options.set(o); if (!this.id() && o.Stores.length === 1) this.form.StoreId = o.Stores[0].Id; },
      error: () => {}
    });
    effect(() => { const id = this.id(); if (id) this.load(id); else this.loading.set(false); });
  }

  load(id: string): void {
    this.api.purchaseOrder(id).subscribe({
      next: d => {
        this.d.set(d); this.loading.set(false);
        const o = d.Order;
        this.form = { VendorId: o.VendorId, StoreId: o.StoreId, ExpectedDate: o.ExpectedDate?.slice(0, 10) ?? null, TaxPercent: o.TaxPercent, Notes: o.Notes };
        this.lines = d.Lines.map(l => ({ ItemId: l.ItemId, Description: l.ItemId ? null : l.Description, Quantity: l.Quantity, Unit: l.Unit, UnitCost: l.UnitCost }));
      },
      error: e => { this.loading.set(false); this.error.set(e?.status === 404 ? 'This purchase order does not exist.' : apiErrorMessage(e, 'Could not load the order.')); }
    });
  }

  has(action: string): boolean { return this.d()?.Actions.includes(action) ?? false; }
  print(): void { window.print(); }

  save(): void {
    this.taxPercent.set(Number(this.form.TaxPercent) || 0);
    if (!this.form.VendorId || !this.form.StoreId) { this.error.set('Choose the vendor and the store.'); return; }
    const bad = this.lines.find(l => !(l.Quantity > 0) || (!l.ItemId && !(l.Description ?? '').trim()));
    if (!this.lines.length || bad) { this.error.set('Each line needs an item or a description, and a quantity.'); return; }
    const body: PoBody = { ...this.form, TaxPercent: Number(this.form.TaxPercent) || 0, ExpectedDate: this.form.ExpectedDate || null, Notes: this.form.Notes?.trim() || null,
      Lines: this.lines.map(l => ({ ...l, Description: l.ItemId ? null : (l.Description ?? '').trim() })) };
    this.busy.set(true); this.error.set('');
    this.api.saveOrder(body, this.id()).subscribe({
      next: d => {
        this.busy.set(false); this.d.set(d);
        void this.router.navigate(['/app/inventory/orders', d.Order.Id], { queryParams: { done: 'Draft saved. Print it for the vendor, then mark it as sent.' }, replaceUrl: true });
        if (this.id()) this.notice.set('Draft saved.');
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not save the order.')); }
    });
  }

  emailVendor(): void {
    const d = this.d(); if (!d) return;
    this.run(this.api.emailOrder(d.Order.Id), `Emailed to ${d.Order.VendorEmail} and marked as sent. Receive the goods here when they arrive.`);
  }

  step(step: 'send' | 'cancel'): void {
    this.run(this.api.orderStep(this.id()!, step), step === 'send' ? 'Marked as sent. Receive the goods here when they arrive.' : 'Order cancelled.');
  }

  openReceive(): void {
    this.receiveRows = (this.d()?.Lines ?? []).filter(l => l.ReceivedQty < l.Quantity)
      .map(l => ({ PoLineId: l.Id, Description: l.Description, Unit: l.Unit, Left: l.Quantity - l.ReceivedQty, Quantity: 0 }));
    this.receiveNote = ''; this.invoiceFileId = null; this.invoiceName.set(''); this.dialogError.set('');
    this.receiving.set(true);
  }
  receiveAll(): void { for (const r of this.receiveRows) r.Quantity = r.Left; }

  uploadInvoice(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const problem = this.files.check(file);
    if (problem) { this.dialogError.set(problem); return; }
    this.uploading.set(true);
    this.files.upload(file).subscribe({
      next: f => { this.invoiceFileId = f.Id; this.invoiceName.set(f.Filename); this.uploading.set(false); },
      error: e => { this.uploading.set(false); this.dialogError.set(apiErrorMessage(e, 'Could not upload the invoice.')); }
    });
  }

  receive(): void {
    const lines = this.receiveRows.filter(r => Number(r.Quantity) > 0).map(r => ({ PoLineId: r.PoLineId, Quantity: Number(r.Quantity) }));
    if (!lines.length) { this.dialogError.set('Enter what arrived.'); return; }
    const over = this.receiveRows.find(r => Number(r.Quantity) > r.Left);
    if (over) { this.dialogError.set(`${over.Description}: only ${qty(over.Left)} still to come.`); return; }
    this.run(this.api.receive(this.id()!, { Lines: lines, Note: this.receiveNote.trim() || null, InvoiceFileId: this.invoiceFileId }), 'Goods received and added to stock.', () => this.receiving.set(false));
  }

  private run(call: Observable<PoDetail>, message: string, done?: () => void): void {
    this.busy.set(true); this.error.set(''); this.dialogError.set(''); this.notice.set('');
    call.subscribe({
      next: d => { this.busy.set(false); this.d.set(d); this.notice.set(message); done?.(); },
      error: e => { this.busy.set(false); const m = apiErrorMessage(e, 'That did not work.'); this.receiving() ? this.dialogError.set(m) : this.error.set(m); }
    });
  }
}

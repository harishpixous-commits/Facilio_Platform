import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate, formatDateTime, formatInr } from '../../core/format/format';
import { InventoryApi, InventoryOptions, PR_LABELS, PR_TONE, PrBody, PrDetail, PurchaseLineBody, SOURCE_LABELS, qty } from './inventory.api';
import { PurchaseLinesComponent, blankLine } from './purchase-lines.component';

/**
 * /app/inventory/requests/new and /:id. A draft can be edited by whoever can
 * raise purchases; submitting sends it to the approver when it is over the
 * limit; an approved request becomes a purchase order.
 */
@Component({
  selector: 'app-purchase-request',
  standalone: true,
  imports: [FormsModule, RouterModule, PurchaseLinesComponent],
  template: `
    <div class="page">
      <div class="breadcrumb"><a routerLink="/app/inventory" [queryParams]="{ tab: 'requests' }">Purchase requests</a><i class="pi pi-angle-right"></i><span>{{ d()?.Request?.PrNo ?? 'New request' }}</span></div>
      @if (error()) { <div class="notice error" role="alert"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status"><i class="pi pi-check-circle"></i> {{ notice() }}</div> }

      @if (editing()) {
        <div class="page-header"><div><h1>{{ id() ? 'Edit ' + (d()?.Request?.PrNo ?? '') : 'New purchase request' }}</h1>
          <p class="page-subtitle">Requests over the approval limit go to an approver before anything is ordered.</p></div></div>
        <form class="card" (ngSubmit)="save(false)">
          <div class="grid">
            <label>Deliver to store
              <select name="store" class="input" [(ngModel)]="form.StoreId">
                <option [ngValue]="null">Decide when ordering</option>@for (s of options()?.Stores ?? []; track s.Id) { <option [ngValue]="s.Id">{{ s.Name }}</option> }
              </select>
            </label>
            <label>Building (for approval rules)
              <select name="building" class="input" [(ngModel)]="form.BuildingId">
                <option [ngValue]="null">Any</option>@for (b of options()?.Buildings ?? []; track b.Id) { <option [ngValue]="b.Id">{{ b.Name }}</option> }
              </select>
            </label>
            <label>Needed by <input name="needed" class="input" type="date" [(ngModel)]="form.NeededBy" /></label>
            <label>Reason <input name="reason" class="input" maxlength="1000" placeholder="What it is for" [(ngModel)]="form.Reason" /></label>
          </div>
          <app-purchase-lines [(lines)]="lines" [items]="options()?.Items ?? []" priceLabel="Estimated price" />
          <div class="dialog-actions">
            <a class="btn-outline" [routerLink]="id() ? ['/app/inventory/requests', id()] : '/app/inventory'" [queryParams]="id() ? {} : { tab: 'requests' }">Cancel</a>
            <button type="submit" class="btn-outline" [disabled]="busy()">Save draft</button>
            <button type="button" class="btn-primary" [disabled]="busy()" (click)="save(true)">{{ busy() ? 'Saving…' : 'Save and submit' }}</button>
          </div>
        </form>
      } @else if (d(); as d) {
        <div class="page-header">
          <div>
            <h1>{{ d.Request.PrNo }} <span class="pill" [class]="'tone-' + tone[d.Request.Status]">{{ labels[d.Request.Status] }}</span></h1>
            <p class="page-subtitle">{{ sources[d.Request.Source] }} · {{ d.Request.RequestedByName ?? 'Reorder check' }} · {{ fmtDateTime(d.Request.CreatedAt) }}</p>
          </div>
          <div class="header-actions">
            @if (has('cancel') && canCreate()) { <button type="button" class="btn-text-danger" [disabled]="busy()" (click)="step('cancel')">Cancel request</button> }
            @if (has('edit') && canCreate()) { <a class="btn-outline" [routerLink]="[]" [queryParams]="{ edit: 1 }"><i class="pi pi-pencil"></i> Edit</a> }
            @if (has('submit') && canCreate()) { <button type="button" class="btn-primary" [disabled]="busy()" (click)="step('submit')">Submit</button> }
            @if (has('decide') && canApprove()) {
              <button type="button" class="btn-outline" [disabled]="busy()" (click)="deciding.set('rejected')">Reject</button>
              <button type="button" class="btn-primary" [disabled]="busy()" (click)="deciding.set('approved')">Approve</button>
            }
            @if (has('order') && canCreate()) { <button type="button" class="btn-primary" [disabled]="busy()" (click)="openOrder()"><i class="pi pi-shopping-cart"></i> Raise purchase order</button> }
            @if (d.Request.PoId) { <a class="btn-outline" [routerLink]="['/app/inventory/orders', d.Request.PoId]">Open {{ d.Request.PoNo }}</a> }
          </div>
        </div>
        @if (d.Request.Status === 'submitted' && !canApprove()) { <div class="notice info"><i class="pi pi-clock"></i> Waiting for an approver. You will be notified of the decision.</div> }
        @if (d.Request.DecidedNote) { <div class="notice" [class]="d.Request.Status === 'rejected' ? 'notice error' : 'notice info'"><i class="pi pi-comment"></i> {{ d.Request.Status === 'rejected' ? 'Rejected: ' : '' }}{{ d.Request.DecidedNote }}</div> }

        <section class="card">
          <dl class="facts wide">
            <dt>Reason</dt><dd>{{ d.Request.Reason || '—' }}</dd>
            <dt>Store</dt><dd>{{ d.Request.StoreName ?? 'Decide when ordering' }}</dd>
            <dt>Building</dt><dd>{{ d.Request.BuildingName ?? 'Any' }}</dd>
            <dt>Needed by</dt><dd>{{ fmtDate(d.Request.NeededBy) }}</dd>
            @if (d.Request.TaskId) { <dt>Work order</dt><dd><a [routerLink]="['/app/maintenance', d.Request.TaskId]">{{ d.Request.TaskNo }}</a></dd> }
          </dl>
        </section>
        <section class="card">
          <h3>Lines</h3>
          <table class="mini-table">
            <thead><tr><th>Item</th><th class="right">Qty</th><th class="right">Estimated price</th><th class="right">Amount</th></tr></thead>
            <tbody>@for (l of d.Lines; track l.Id) {
              <tr><td>@if (l.ItemId) { <a [routerLink]="['/app/inventory/items', l.ItemId]">{{ l.Description }}</a> } @else { {{ l.Description }} }</td>
                <td class="right">{{ q(l.Quantity) }} {{ l.Unit }}</td><td class="right">{{ inr(l.UnitCost) }}</td><td class="right">{{ inr(l.Amount) }}</td></tr>
            }</tbody>
            <tfoot><tr><td colspan="3" class="right">Estimated total</td><td class="right strong">{{ inr(d.Request.TotalEstimate) }}</td></tr></tfoot>
          </table>
        </section>
      } @else if (loading()) { <div class="card"><div class="row-skeleton"></div></div> }
    </div>

    @if (deciding(); as decision) {
      <div class="dialog-backdrop" (click)="deciding.set(null)"></div>
      <div class="dialog" role="dialog" aria-modal="true" [attr.aria-label]="decision === 'approved' ? 'Approve' : 'Reject'">
        <h3>{{ decision === 'approved' ? 'Approve' : 'Reject' }} {{ d()?.Request?.PrNo }} ({{ inr(d()?.Request?.TotalEstimate) }})</h3>
        <form (ngSubmit)="decide(decision)">
          <label>{{ decision === 'approved' ? 'Note (optional)' : 'Why is it rejected?' }}<textarea name="note" class="input" rows="3" maxlength="400" [(ngModel)]="decisionNote"></textarea></label>
          @if (dialogError()) { <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ dialogError() }}</div> }
          <div class="dialog-actions">
            <button type="button" class="btn-outline" (click)="deciding.set(null)">Back</button>
            <button type="submit" [class]="decision === 'approved' ? 'btn-primary' : 'btn-danger'" [disabled]="busy()">{{ decision === 'approved' ? 'Approve' : 'Reject' }}</button>
          </div>
        </form>
      </div>
    }

    @if (ordering()) {
      <div class="dialog-backdrop" (click)="ordering.set(false)"></div>
      <div class="dialog" role="dialog" aria-modal="true" aria-label="Raise purchase order">
        <h3>Raise purchase order from {{ d()?.Request?.PrNo }}</h3>
        <form (ngSubmit)="order()">
          <label>Vendor
            <select name="vendor" class="input" [(ngModel)]="po.VendorId">
              <option value="">Choose…</option>@for (v of options()?.Vendors ?? []; track v.Id) { <option [value]="v.Id">{{ v.Name }}</option> }
            </select>
          </label>
          <label>Deliver to store
            <select name="store" class="input" [(ngModel)]="po.StoreId">
              <option value="">Choose…</option>@for (s of options()?.Stores ?? []; track s.Id) { <option [value]="s.Id">{{ s.Name }}</option> }
            </select>
          </label>
          <label>Expected delivery <input name="exp" class="input" type="date" [(ngModel)]="po.ExpectedDate" /></label>
          <label>GST % <input name="tax" class="input" type="number" min="0" max="100" step="0.01" [(ngModel)]="po.TaxPercent" /></label>
          <p class="hint">The order starts as a draft with the request's lines. Check the prices, then send it to the vendor.</p>
          @if (dialogError()) { <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ dialogError() }}</div> }
          <div class="dialog-actions">
            <button type="button" class="btn-outline" (click)="ordering.set(false)">Back</button>
            <button type="submit" class="btn-primary" [disabled]="busy()">Create draft order</button>
          </div>
        </form>
      </div>
    }
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @include c.blocks;
    .breadcrumb a { color: t.$color-primary; text-decoration: none; font-weight: 600; }
    h1 .pill { vertical-align: middle; margin-left: 8px; }
    form.card { display: flex; flex-direction: column; gap: 16px; }
    .facts.wide { grid-template-columns: 140px 1fr; a { color: t.$color-primary; font-weight: 600; text-decoration: none; } }
    .card { overflow-x: auto; }
    .mini-table { width: 100%; border-collapse: collapse; font-size: 13.5px;
      th { text-align: left; font-size: 11.5px; text-transform: uppercase; letter-spacing: .03em; color: t.$color-text-muted; padding: 6px 8px; border-bottom: 1px solid t.$color-border; }
      td { padding: 9px 8px; border-bottom: 1px solid t.$color-border; } tfoot td { border-bottom: none; font-weight: 600; }
      .right { text-align: right; } a { color: t.$color-primary; text-decoration: none; font-weight: 600; } }
    .strong { font-weight: 700; color: t.$color-text-strong; }
    .notice.info { background: t.$color-info-bg; color: t.$color-info; }
    .btn-danger { padding: 9px 16px; border-radius: 8px; border: none; background: t.$color-error; color: #fff; font-weight: 600; cursor: pointer; }
    .dialog form { display: flex; flex-direction: column; gap: 12px; > label { display: block; font-size: 13px; font-weight: 600; > .input { margin-top: 6px; } } }
  `]
})
export class PurchaseRequestComponent {
  readonly id = input<string>();
  readonly edit = input<string>();
  readonly item = input<string>();
  readonly task = input<string>();
  private readonly api = inject(InventoryApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(SessionService);
  readonly labels = PR_LABELS;
  readonly tone = PR_TONE;
  readonly sources = SOURCE_LABELS;
  readonly inr = formatInr;
  readonly q = qty;
  readonly fmtDate = formatDate;
  readonly fmtDateTime = formatDateTime;

  readonly d = signal<PrDetail | null>(null);
  readonly options = signal<InventoryOptions | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal(this.route.snapshot.queryParamMap.get('done') ?? '');
  readonly dialogError = signal('');
  readonly deciding = signal<'approved' | 'rejected' | null>(null);
  readonly ordering = signal(false);
  readonly canCreate = computed(() => this.session.can('inventory.create'));
  readonly canApprove = computed(() => this.session.can('inventory.approve'));
  readonly editing = computed(() => this.canCreate() && (!this.id() || (!!this.edit() && this.d()?.Request.Status === 'draft')));

  form: Omit<PrBody, 'Lines'> = { BuildingId: null, StoreId: null, TaskId: null, NeededBy: null, Reason: null };
  lines: PurchaseLineBody[] = [blankLine()];
  decisionNote = '';
  po = { VendorId: '', StoreId: '', ExpectedDate: '' as string | null, TaxPercent: 18 };

  constructor() {
    this.api.options().subscribe({ next: o => this.options.set(o), error: () => {} });
    effect(() => {
      const id = this.id();
      if (!id) {
        this.loading.set(false);
        const item = this.item();
        if (item) this.lines = [{ ...blankLine(), ItemId: item }];
        this.form.TaskId = this.task() ?? null;
        return;
      }
      this.load(id);
    });
    // Prefill a line for ?item= once the item list (for its unit) is known.
    effect(() => {
      const o = this.options(); const item = this.item();
      if (o && item && !this.id()) {
        const [, unit] = (o.Items.find(i => i.Id === item)?.Detail ?? '').split(' · ');
        this.lines = [{ ...blankLine(), ItemId: item, Unit: unit || 'pcs' }];
        if (o.Stores.length === 1) this.form.StoreId = o.Stores[0].Id;
      }
    });
  }

  load(id: string): void {
    this.api.request(id).subscribe({
      next: d => {
        this.d.set(d); this.loading.set(false);
        const r = d.Request;
        this.form = { BuildingId: r.BuildingId, StoreId: r.StoreId, TaskId: r.TaskId, NeededBy: r.NeededBy?.slice(0, 10) ?? null, Reason: r.Reason };
        this.lines = d.Lines.map(l => ({ ItemId: l.ItemId, Description: l.ItemId ? null : l.Description, Quantity: l.Quantity, Unit: l.Unit, UnitCost: l.UnitCost }));
      },
      error: e => { this.loading.set(false); this.error.set(e?.status === 404 ? 'This purchase request does not exist.' : apiErrorMessage(e, 'Could not load the request.')); }
    });
  }

  has(action: string): boolean { return this.d()?.Actions.includes(action) ?? false; }

  save(submit: boolean): void {
    const bad = this.lines.find(l => !(l.Quantity > 0) || (!l.ItemId && !(l.Description ?? '').trim()));
    if (!this.lines.length || bad) { this.error.set('Each line needs an item or a description, and a quantity.'); return; }
    const body: PrBody = { ...this.form, Reason: this.form.Reason?.trim() || null, NeededBy: this.form.NeededBy || null,
      Lines: this.lines.map(l => ({ ...l, Description: l.ItemId ? null : (l.Description ?? '').trim() })) };
    this.busy.set(true); this.error.set('');
    this.api.saveRequest(body, this.id()).subscribe({
      next: d => {
        if (!submit) { this.done(d, 'Draft saved.'); return; }
        this.api.requestStep(d.Request.Id, 'submit').subscribe({
          next: s => this.done(s, s.Request.Status === 'approved' ? 'Submitted. It is below the approval limit, so it is approved.' : 'Submitted for approval.'),
          error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Saved, but could not submit.')); void this.router.navigate(['/app/inventory/requests', d.Request.Id]); }
        });
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not save the request.')); }
    });
  }

  private done(d: PrDetail, message: string): void {
    this.busy.set(false); this.d.set(d);
    void this.router.navigate(['/app/inventory/requests', d.Request.Id], { queryParams: { done: message }, replaceUrl: true });
    if (this.id() === d.Request.Id) this.notice.set(message);
  }

  step(step: 'submit' | 'cancel'): void {
    this.run(this.api.requestStep(this.id()!, step), d => step === 'cancel' ? 'Request cancelled.'
      : d.Request.Status === 'approved' ? 'Submitted. It is below the approval limit, so it is approved.' : 'Submitted for approval.');
  }

  decide(decision: 'approved' | 'rejected'): void {
    if (decision === 'rejected' && !this.decisionNote.trim()) { this.dialogError.set('Say why it is rejected.'); return; }
    this.run(this.api.decide(this.id()!, decision, this.decisionNote.trim() || null), () => {
      this.deciding.set(null); this.decisionNote = '';
      return decision === 'approved' ? 'Approved. It can now be ordered.' : 'Rejected. The requester has been told.';
    });
  }

  openOrder(): void {
    const r = this.d()!.Request;
    this.po = { VendorId: '', StoreId: r.StoreId ?? this.options()?.Stores[0]?.Id ?? '', ExpectedDate: r.NeededBy?.slice(0, 10) ?? '', TaxPercent: 18 };
    this.dialogError.set(''); this.ordering.set(true);
  }

  order(): void {
    if (!this.po.VendorId || !this.po.StoreId) { this.dialogError.set('Choose the vendor and the store.'); return; }
    this.busy.set(true); this.dialogError.set('');
    this.api.order(this.id()!, { VendorId: this.po.VendorId, StoreId: this.po.StoreId, ExpectedDate: this.po.ExpectedDate || null, TaxPercent: Number(this.po.TaxPercent) || 0 }).subscribe({
      next: po => { this.busy.set(false); this.ordering.set(false); void this.router.navigate(['/app/inventory/orders', po.Order.Id], { queryParams: { done: 'Draft order created. Check it and send it to the vendor.' } }); },
      error: e => { this.busy.set(false); this.dialogError.set(apiErrorMessage(e, 'Could not create the order.')); }
    });
  }

  private run(call: Observable<PrDetail>, message: (d: PrDetail) => string): void {
    this.busy.set(true); this.error.set(''); this.dialogError.set(''); this.notice.set('');
    call.subscribe({
      next: d => { this.busy.set(false); this.d.set(d); this.notice.set(message(d)); },
      error: e => { this.busy.set(false); const m = apiErrorMessage(e, 'That did not work.'); this.deciding() ? this.dialogError.set(m) : this.error.set(m); }
    });
  }
}

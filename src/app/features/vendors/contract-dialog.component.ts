import { Component, computed, inject, input, output, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiErrorMessage, apiFieldErrors } from '../../core/api/api.config';
import { ACCEPT_DOCUMENTS, FilesApi } from '../../core/files/files.api';
import { formatDate } from '../../core/format/format';
import { OptionItem, WorkOrdersApi } from '../maintenance/work-orders.api';
import { CONTRACT_TYPES, Contract, ContractBody, ContractType, VendorsApi } from './vendors.api';

/** Add, edit or renew a vendor contract (AMC, service, supply), with the signed copy and the assets it covers. */
@Component({
  selector: 'app-contract-dialog',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="dialog-backdrop" (click)="closed.emit()"></div>
    <div class="dialog wide" role="dialog" aria-modal="true" [attr.aria-label]="title()">
      <h3>{{ title() }}</h3>
      @if (mode() === 'renew') {
        <form (ngSubmit)="renew()">
          <p class="hint">A new contract starts on {{ fmtDate(nextStart()) }}, continuing this one; the covered assets move to it and this one stays as history.</p>
          <div class="grid">
            <label>New end date <span class="req">*</span><input name="end" class="input" type="date" [(ngModel)]="renewEnd" /></label>
            <label>New yearly value (₹) <input name="cost" class="input" type="number" min="0" step="0.01" [(ngModel)]="renewCost" /></label>
            <div class="full upload-row">
              <label class="btn-outline small upload">{{ uploading() ? 'Uploading…' : (fileName() ? 'Change file' : 'Attach the signed renewal') }}<input type="file" [accept]="accept" (change)="upload($event)" hidden /></label>
              @if (fileName()) { <span class="hint">{{ fileName() }}</span> }
            </div>
          </div>
          @if (error()) { <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
          <div class="dialog-actions">
            <button type="button" class="btn-outline" (click)="closed.emit()">Cancel</button>
            <button type="submit" class="btn-primary" [disabled]="saving() || uploading() || !renewEnd">{{ saving() ? 'Saving…' : 'Renew contract' }}</button>
          </div>
        </form>
      } @else {
        <form (ngSubmit)="save()">
          <div class="grid">
            <label class="full">Title <span class="req">*</span><input name="title" class="input" maxlength="160" placeholder="Chiller AMC 2027" [class.invalid]="fields()['title']" [(ngModel)]="form.Title" /></label>
            <label>Vendor <span class="req">*</span>
              <select name="vendor" class="input" [class.invalid]="fields()['vendorId']" [(ngModel)]="form.VendorId" [disabled]="!!vendorId()">
                <option value="">Choose…</option>@for (v of vendors(); track v.Id) { <option [value]="v.Id">{{ v.Name }}</option> }
              </select>
            </label>
            <label>Type
              <select name="type" class="input" [(ngModel)]="form.ContractType">
                @for (t of types; track t) { <option [value]="t">{{ typeLabels[t] }}</option> }
              </select>
            </label>
            <label>Contract number <input name="no" class="input" maxlength="30" [class.invalid]="fields()['contractNo']" [(ngModel)]="form.ContractNo" />
              @if (fields()['contractNo']) { <span class="field-error">{{ fields()['contractNo'] }}</span> }</label>
            <label>Building
              <select name="building" class="input" [(ngModel)]="form.BuildingId" (ngModelChange)="building.set($event)">
                <option [ngValue]="null">All buildings</option>@for (b of buildings(); track b.Id) { <option [ngValue]="b.Id">{{ b.Name }}</option> }
              </select>
            </label>
            <label>Starts <span class="req">*</span><input name="start" class="input" type="date" [(ngModel)]="form.StartDate" /></label>
            <label>Ends <span class="req">*</span><input name="end" class="input" type="date" [class.invalid]="fields()['endDate']" [(ngModel)]="form.EndDate" />
              @if (fields()['endDate']) { <span class="field-error">{{ fields()['endDate'] }}</span> }</label>
            <label>Yearly value (₹) <input name="cost" class="input" type="number" min="0" step="0.01" [(ngModel)]="form.AnnualCost" /></label>
            <label>Visits per year <input name="visits" class="input" type="number" min="0" max="366" [(ngModel)]="form.VisitsPerYear" /></label>
            <label>Notice period (days) <input name="notice" class="input" type="number" min="0" max="365" [(ngModel)]="form.NoticeDays" />
              <span class="hint">You are reminded 90 and 30 days before the end.</span></label>
            <label class="check"><input type="checkbox" name="auto" [(ngModel)]="form.AutoRenew" /> Renews automatically unless cancelled</label>
            <div class="full">
              <div class="label">Assets covered ({{ form.AssetIds.length }})</div>
              <input class="input" placeholder="Filter assets" aria-label="Filter assets" [ngModel]="assetFilter()" (ngModelChange)="assetFilter.set($event)" [ngModelOptions]="{ standalone: true }" />
              <div class="asset-list">
                @for (a of shownAssets(); track a.Id) {
                  <label class="check"><input type="checkbox" [checked]="form.AssetIds.includes(a.Id)" (change)="toggleAsset(a.Id)" /> {{ a.Name }} <span class="hint">{{ a.Detail }}</span></label>
                } @empty { <p class="hint">No assets{{ form.BuildingId ? ' in this building' : '' }}.</p> }
              </div>
            </div>
            <label class="full">Scope and terms <textarea name="terms" class="input" rows="3" maxlength="8000" placeholder="What is covered, response times, exclusions" [(ngModel)]="form.Terms"></textarea></label>
            <div class="full upload-row">
              <label class="btn-outline small upload">{{ uploading() ? 'Uploading…' : (fileName() ? 'Change file' : 'Attach the signed contract') }}<input type="file" [accept]="accept" (change)="upload($event)" hidden /></label>
              @if (fileName()) { <span class="hint">{{ fileName() }}</span> }
            </div>
          </div>
          @if (error()) { <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
          <div class="dialog-actions">
            @if (contract() && mode() === 'edit') { <button type="button" class="btn-text-danger push-left" [disabled]="saving()" (click)="remove()">Delete contract</button> }
            <button type="button" class="btn-outline" (click)="closed.emit()">Cancel</button>
            <button type="submit" class="btn-primary" [disabled]="saving() || uploading()">{{ saving() ? 'Saving…' : 'Save contract' }}</button>
          </div>
        </form>
      }
    </div>
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @include c.blocks;
    .dialog.wide { width: min(720px, calc(100vw - 32px)); max-height: calc(100vh - 48px); overflow-y: auto; }
    form { display: flex; flex-direction: column; gap: 14px; }
    .label { font-size: 13px; font-weight: 600; margin-bottom: 6px; }
    .asset-list { max-height: 180px; overflow-y: auto; border: 1px solid t.$color-border; border-radius: 8px; padding: 8px 10px; margin-top: 6px;
      display: flex; flex-direction: column; gap: 6px; .check { font-weight: 500; font-size: 13px; } }
    .upload-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; } .upload { cursor: pointer; }
    .btn-outline.small { padding: 6px 12px; font-size: 12.5px; }
    .push-left { margin-right: auto; }
  `]
})
export class ContractDialogComponent implements OnInit {
  readonly contract = input<Contract | null>(null);
  readonly vendorId = input<string | null>(null);
  readonly mode = input<'edit' | 'renew'>('edit');
  readonly closed = output<void>();
  readonly saved = output<string>();

  private readonly api = inject(VendorsApi);
  private readonly workOrders = inject(WorkOrdersApi);
  private readonly files = inject(FilesApi);
  readonly types = Object.keys(CONTRACT_TYPES) as ContractType[];
  readonly typeLabels = CONTRACT_TYPES;
  readonly accept = ACCEPT_DOCUMENTS;
  readonly fmtDate = formatDate;

  readonly vendors = signal<OptionItem[]>([]);
  readonly buildings = signal<OptionItem[]>([]);
  readonly assets = signal<OptionItem[]>([]);
  readonly assetFilter = signal('');
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly error = signal('');
  readonly fields = signal<Record<string, string>>({});
  readonly fileName = signal('');
  readonly building = signal<string | null>(null);
  readonly title = computed(() => this.mode() === 'renew' ? `Renew ${this.contract()?.Title ?? 'contract'}` : this.contract() ? 'Edit contract' : 'New contract');
  readonly nextStart = computed(() => { const c = this.contract(); if (!c) return null; const d = new Date(c.EndDate.slice(0, 10)); d.setDate(d.getDate() + 1); return d.toISOString(); });
  readonly shownAssets = computed(() => {
    const term = this.assetFilter().trim().toLowerCase(); const b = this.building();
    return this.assets().filter(a => (!b || a.ParentId === b) && (!term || `${a.Name} ${a.Detail}`.toLowerCase().includes(term))).slice(0, 300);
  });

  form: ContractBody = { VendorId: '', ContractNo: null, Title: '', ContractType: 'amc', BuildingId: null, StartDate: '', EndDate: '', AnnualCost: 0,
    VisitsPerYear: null, NoticeDays: 30, AutoRenew: false, Terms: null, FileId: null, AssetIds: [] };
  renewEnd = '';
  renewCost: number | null = null;
  private renewFile: string | null = null;

  ngOnInit(): void {
    this.workOrders.options().subscribe({ next: o => { this.vendors.set(o.Vendors); this.buildings.set(o.Buildings); this.assets.set(o.Assets); }, error: () => {} });
    const c = this.contract();
    if (c) {
      this.form = { VendorId: c.VendorId, ContractNo: c.ContractNo, Title: c.Title ?? '', ContractType: c.ContractType, BuildingId: c.BuildingId,
        StartDate: c.StartDate.slice(0, 10), EndDate: c.EndDate.slice(0, 10), AnnualCost: c.AnnualCost, VisitsPerYear: c.VisitsPerYear, NoticeDays: c.NoticeDays,
        AutoRenew: c.AutoRenew, Terms: c.Terms, FileId: c.FileId, AssetIds: [] };
      if (c.FileId) this.fileName.set('Signed copy on file');
      this.api.contractAssets(c.Id).subscribe({ next: ids => this.form.AssetIds = ids, error: () => {} });
      const end = new Date(c.EndDate.slice(0, 10)); end.setFullYear(end.getFullYear() + 1);
      this.renewEnd = end.toISOString().slice(0, 10); this.renewCost = c.AnnualCost;
      if (this.mode() === 'renew') this.fileName.set('');
    } else {
      const today = new Date(); const next = new Date(today); next.setFullYear(next.getFullYear() + 1); next.setDate(next.getDate() - 1);
      this.form.StartDate = today.toISOString().slice(0, 10); this.form.EndDate = next.toISOString().slice(0, 10);
      this.form.VendorId = this.vendorId() ?? '';
    }
    this.building.set(this.form.BuildingId);
  }

  toggleAsset(id: string): void {
    this.form.AssetIds = this.form.AssetIds.includes(id) ? this.form.AssetIds.filter(x => x !== id) : [...this.form.AssetIds, id];
  }

  upload(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const problem = this.files.check(file);
    if (problem) { this.error.set(problem); return; }
    this.uploading.set(true);
    this.files.upload(file).subscribe({
      next: f => { if (this.mode() === 'renew') this.renewFile = f.Id; else this.form.FileId = f.Id; this.fileName.set(f.Filename); this.uploading.set(false); },
      error: e => { this.uploading.set(false); this.error.set(apiErrorMessage(e, 'Could not upload the file.')); }
    });
  }

  save(): void {
    this.building.set(this.form.BuildingId);
    const fields: Record<string, string> = {};
    if (!this.form.Title.trim()) fields['title'] = 'Give the contract a title.';
    if (!this.form.VendorId) fields['vendorId'] = 'Choose a vendor.';
    if (!this.form.StartDate || !this.form.EndDate) fields['endDate'] = 'Enter the start and end dates.';
    else if (this.form.EndDate < this.form.StartDate) fields['endDate'] = 'The end date is before the start date.';
    this.fields.set(fields);
    if (Object.keys(fields).length) { this.error.set(Object.values(fields)[0]); return; }
    this.saving.set(true); this.error.set('');
    const body: ContractBody = { ...this.form, Title: this.form.Title.trim(), ContractNo: this.form.ContractNo?.trim() || null, Terms: this.form.Terms?.trim() || null,
      AnnualCost: Number(this.form.AnnualCost) || 0, NoticeDays: Number(this.form.NoticeDays) || 0,
      VisitsPerYear: this.form.VisitsPerYear === null || (this.form.VisitsPerYear as unknown) === '' ? null : Number(this.form.VisitsPerYear) };
    this.api.saveContract(body, this.contract()?.Id).subscribe({
      next: c => { this.saving.set(false); this.saved.emit(`Contract "${c.Title}" saved.`); },
      error: e => { this.saving.set(false); this.fields.set(apiFieldErrors(e)); this.error.set(apiErrorMessage(e, 'Could not save the contract.')); }
    });
  }

  renew(): void {
    const c = this.contract();
    if (!c || !this.renewEnd) return;
    this.saving.set(true); this.error.set('');
    this.api.renew(c.Id, { EndDate: this.renewEnd, AnnualCost: this.renewCost === null ? null : Number(this.renewCost), FileId: this.renewFile }).subscribe({
      next: r => { this.saving.set(false); this.saved.emit(`Renewed until ${formatDate(r.EndDate)}.`); },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Could not renew the contract.')); }
    });
  }

  remove(): void {
    const c = this.contract();
    if (!c || !confirm(`Delete the contract "${c.Title}"? Its assets will no longer be linked to it.`)) return;
    this.saving.set(true);
    this.api.removeContract(c.Id).subscribe({
      next: () => { this.saving.set(false); this.saved.emit('Contract deleted.'); },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Could not delete the contract.')); }
    });
  }
}

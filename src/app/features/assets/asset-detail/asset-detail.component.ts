import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { ACCEPT_DOCUMENTS, FilesApi, fileSize } from '../../../core/files/files.api';
import { formatDate, formatDateTime, formatInr, formatNumber, titleCase } from '../../../core/format/format';
import { STATUS_LABELS, STATUS_TONE, WorkOrderStatus } from '../../maintenance/work-orders.api';
import { frequencyText } from '../../maintenance/plans/pm-plans.api';
import {
  ASSET_STATUS_LABELS, ASSET_STATUS_TONE, AssetDetail, AssetMeter, AssetOptions, AssetsApi, DOCUMENT_KINDS,
  MAINTENANCE_LABELS, MAINTENANCE_TONE
} from '../assets.api';
import { FloorPlanPinComponent } from '../floor-plan-pin.component';
import { QrLabelComponent } from '../qr-label.component';

/** One asset (AST-07): details, meters, history and cost, documents, purchases, QR label. */
@Component({
  selector: 'app-asset-detail',
  standalone: true,
  imports: [FormsModule, RouterModule, QrLabelComponent, FloorPlanPinComponent],
  templateUrl: './asset-detail.component.html',
  styleUrl: './asset-detail.component.scss'
})
export class AssetDetailComponent {
  /** Joins the parts that are present (template helper). */
  joined(sep: string, ...parts: (string | null | undefined)[]): string { return parts.filter(p => !!p).join(sep); }

  readonly id = input.required<string>();

  private readonly api = inject(AssetsApi);
  private readonly files = inject(FilesApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly session = inject(SessionService);

  readonly statusLabels = ASSET_STATUS_LABELS;
  readonly statusTone = ASSET_STATUS_TONE;
  readonly maintLabels = MAINTENANCE_LABELS;
  readonly maintTone = MAINTENANCE_TONE;
  readonly woLabels = STATUS_LABELS;
  readonly woTone = STATUS_TONE;
  readonly kinds = DOCUMENT_KINDS;
  readonly acceptDocs = ACCEPT_DOCUMENTS;
  readonly fmtDate = formatDate;
  readonly fmtDateTime = formatDateTime;
  readonly inr = formatInr;
  readonly num = formatNumber;
  readonly titleCase = titleCase;
  readonly size = fileSize;
  readonly frequency = frequencyText;

  readonly detail = signal<AssetDetail | null>(null);
  readonly options = signal<AssetOptions | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal(this.route.snapshot.queryParamMap.has('created') ? 'Asset created. Print its QR label from the right-hand panel.'
    : this.route.snapshot.queryParamMap.has('saved') ? 'Changes saved.' : '');

  readonly canEdit = computed(() => this.session.can('assets.edit'));
  readonly canRead = computed(() => this.session.can('assets.edit') || this.session.can('maintenance.edit'));
  readonly canWork = computed(() => this.session.can('maintenance.create'));
  readonly canPay = computed(() => this.session.can('assets.edit') || this.session.can('payments.edit'));

  // forms
  meterForm = { Name: '', Unit: '', ReadingType: 'cumulative' };
  showMeterForm = false;
  readingValue: Record<string, number | null> = {};
  readingNote: Record<string, string> = {};
  docKind = 'manual';
  docTitle = '';
  docExpires = '';
  purchaseForm = { VendorId: '', Amount: null as number | null, PaymentStatus: 'pending', InvoiceFileId: '' as string, invoiceName: '' };
  showPurchaseForm = false;

  constructor() {
    effect(() => this.load(this.id()));
    this.api.options().subscribe({ next: o => this.options.set(o), error: () => {} });
  }

  load(id: string): void {
    this.loading.set(true);
    this.api.get(id).subscribe({
      next: d => { this.detail.set(d); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(e?.status === 404 ? 'This asset does not exist or was deleted.' : apiErrorMessage(e, 'Could not load the asset.')); }
    });
  }

  private run(call: Observable<AssetDetail>, done?: (d: AssetDetail) => void, message?: string): void {
    if (this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    call.subscribe({
      next: d => { this.detail.set(d); this.busy.set(false); if (message) this.notice.set(message); done?.(d); },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'That did not work. Try again.')); }
    });
  }

  where(): string { const a = this.detail()?.Asset; return a ? this.joined(', ', a.BuildingName, a.FloorLabel, a.LocationText) : ''; }

  // ---- meters
  addMeter(): void {
    if (!this.meterForm.Name.trim() || !this.meterForm.Unit.trim()) { this.error.set('Enter the meter name and unit.'); return; }
    this.run(this.api.saveMeter(this.id(), { ...this.meterForm, Name: this.meterForm.Name.trim(), Unit: this.meterForm.Unit.trim(), Active: true }),
      () => { this.meterForm = { Name: '', Unit: '', ReadingType: 'cumulative' }; this.showMeterForm = false; }, 'Meter added.');
  }

  removeMeter(m: AssetMeter): void {
    if (!confirm(`Delete the meter "${m.Name}" and its readings? Plans that use it are paused.`)) return;
    this.run(this.api.removeMeter(this.id(), m.Id), undefined, 'Meter deleted.');
  }

  record(m: AssetMeter): void {
    const value = this.readingValue[m.Id];
    if (value === null || value === undefined || isNaN(value)) { this.error.set(`Enter the ${m.Name} reading.`); return; }
    if (this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    this.api.reading(m.Id, { Value: Number(value), Note: this.readingNote[m.Id]?.trim() || null }).subscribe({
      next: r => {
        this.busy.set(false);
        this.readingValue[m.Id] = null; this.readingNote[m.Id] = '';
        this.notice.set(r.RaisedWorkOrders.length
          ? `Reading saved. It reached a service threshold, so work order ${r.RaisedWorkOrders.join(', ')} was created.`
          : 'Reading saved.');
        // Update just this meter (no full reload, so nothing typed meanwhile is lost);
        // reload only when a work order was raised, to refresh history and plans.
        this.detail.update(d => d ? { ...d, Meters: d.Meters.map(x => x.Id === r.Meter.Id ? r.Meter : x) } : d);
        if (r.RaisedWorkOrders.length) this.load(this.id());
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not save the reading.')); }
    });
  }

  untilNext(m: AssetMeter, nextAt: number | null): string {
    if (nextAt === null || m.LatestValue === null) return '';
    const left = nextAt - m.LatestValue;
    return left <= 0 ? 'due now' : `${this.num(Math.round(left * 100) / 100)} ${m.Unit} to go`;
  }

  // ---- documents
  uploadDocument(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const problem = this.files.check(file);
    if (problem) { this.error.set(problem); return; }
    this.busy.set(true); this.error.set('');
    this.files.upload(file).subscribe({
      next: f => {
        this.busy.set(false);
        this.run(this.api.addDocument(this.id(), { FileId: f.Id, Kind: this.docKind, Title: this.docTitle.trim() || null, ExpiresOn: this.docExpires || null }),
          () => { this.docTitle = ''; this.docExpires = ''; }, `${f.Filename} added.`);
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not upload the file.')); }
    });
  }

  removeDocument(docId: string, title: string): void {
    if (!confirm(`Remove "${title}" from this asset?`)) return;
    this.run(this.api.removeDocument(this.id(), docId), undefined, 'Document removed.');
  }

  kindLabel(kind: string): string { return this.kinds.find(k => k.value === kind)?.label ?? kind; }

  // ---- purchases
  uploadInvoice(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const problem = this.files.check(file);
    if (problem) { this.error.set(problem); return; }
    this.files.upload(file).subscribe({
      next: f => { this.purchaseForm.InvoiceFileId = f.Id; this.purchaseForm.invoiceName = f.Filename; },
      error: e => this.error.set(apiErrorMessage(e, 'Could not upload the invoice.'))
    });
  }

  addPurchase(): void {
    const p = this.purchaseForm;
    if (!p.Amount || p.Amount <= 0) { this.error.set('Enter the amount.'); return; }
    this.busy.set(true); this.error.set('');
    this.api.savePurchase({ AssetId: this.id(), VendorId: p.VendorId || null, Amount: Number(p.Amount), PaymentStatus: p.PaymentStatus, InvoiceFileId: p.InvoiceFileId || null })
      .subscribe({
        next: () => {
          this.busy.set(false); this.showPurchaseForm = false;
          this.purchaseForm = { VendorId: '', Amount: null, PaymentStatus: 'pending', InvoiceFileId: '', invoiceName: '' };
          this.notice.set('Purchase recorded.'); this.load(this.id());
        },
        error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not record the purchase.')); }
      });
  }

  markPaid(purchaseId: string): void {
    const p = this.detail()?.Purchases.find(x => x.Id === purchaseId);
    if (!p) return;
    this.busy.set(true);
    this.api.savePurchase({ AssetId: p.AssetId, VendorId: p.VendorId, Amount: p.Amount, PaymentStatus: 'paid', PaidOn: new Date().toISOString().slice(0, 10), InvoiceFileId: p.InvoiceFileId }, p.Id)
      .subscribe({
        next: () => { this.busy.set(false); this.notice.set('Marked paid.'); this.load(this.id()); },
        error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not update the payment.')); }
      });
  }

  // ---- other actions
  newQr(): void {
    if (!confirm('Replace the QR label? Labels already printed for this asset will stop working.')) return;
    this.run(this.api.newQr(this.id()), undefined, 'New QR label issued. Print it and replace the old one.');
  }

  remove(): void {
    const a = this.detail()?.Asset;
    if (!a || !confirm(`Delete ${a.AssetCode} ${a.Name}? Its history is kept.`)) return;
    this.api.remove(this.id()).subscribe({
      next: () => void this.router.navigate(['/app/assets']),
      error: e => this.error.set(apiErrorMessage(e, 'Could not delete the asset.'))
    });
  }

  woToneOf(status: string): string { return STATUS_TONE[status as WorkOrderStatus] ?? 'muted'; }
  woLabelOf(status: string): string { return STATUS_LABELS[status as WorkOrderStatus] ?? status; }
}

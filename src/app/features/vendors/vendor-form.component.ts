import { Component, inject, input, output, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiErrorMessage, apiFieldErrors } from '../../core/api/api.config';
import { VendorBody, VendorDetail, VendorsApi } from './vendors.api';

/** Create or edit a vendor. */
@Component({
  selector: 'app-vendor-form',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="dialog-backdrop" (click)="closed.emit()"></div>
    <div class="dialog wide" role="dialog" aria-modal="true" [attr.aria-label]="vendor() ? 'Edit vendor' : 'New vendor'">
      <h3>{{ vendor() ? 'Edit ' + vendor()!.Name : 'New vendor' }}</h3>
      <form (ngSubmit)="save()" novalidate>
        <div class="grid">
          <label>Name <span class="req">*</span><input name="name" class="input" maxlength="160" [class.invalid]="fields()['name']" [(ngModel)]="form.Name" />
            @if (fields()['name']) { <span class="field-error">{{ fields()['name'] }}</span> }</label>
          <label>Service <input name="service" class="input" maxlength="60" list="vendor-services" placeholder="HVAC, Electrical, Cleaning…" [(ngModel)]="form.ServiceType" />
            <datalist id="vendor-services">@for (t of services(); track t) { <option [value]="t"></option> }</datalist></label>
          <label>Contact person <input name="contact" class="input" maxlength="120" [(ngModel)]="form.ContactName" /></label>
          <label>Phone <input name="phone" class="input" maxlength="20" inputmode="tel" [class.invalid]="fields()['phone']" [(ngModel)]="form.Phone" />
            @if (fields()['phone']) { <span class="field-error">{{ fields()['phone'] }}</span> }</label>
          <label>Email <input name="email" class="input" maxlength="160" type="email" [class.invalid]="fields()['email']" [(ngModel)]="form.Email" />
            @if (fields()['email']) { <span class="field-error">{{ fields()['email'] }}</span> }</label>
          <label>GSTIN <input name="gstin" class="input" maxlength="15" placeholder="33AABCU9603R1ZX" [class.invalid]="fields()['gstin']" [(ngModel)]="form.Gstin" />
            @if (fields()['gstin']) { <span class="field-error">{{ fields()['gstin'] }}</span> }</label>
          <label class="full">Address <input name="address" class="input" maxlength="300" [(ngModel)]="form.Address" /></label>
          <label>City <input name="city" class="input" maxlength="80" [(ngModel)]="form.City" /></label>
          <label>Payment terms (days) <input name="terms" class="input" type="number" min="0" max="365" placeholder="30" [class.invalid]="fields()['paymentTerms']" [(ngModel)]="form.PaymentTerms" /></label>
          <label class="full">Notes <textarea name="notes" class="input" rows="2" maxlength="4000" [(ngModel)]="form.Notes"></textarea></label>
          @if (vendor()) {
            <label>Status
              <select name="status" class="input" [(ngModel)]="form.Status"><option value="active">Active</option><option value="inactive">Inactive (no new work or orders)</option></select>
            </label>
          }
        </div>
        @if (error()) { <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
        <div class="dialog-actions">
          <button type="button" class="btn-outline" (click)="closed.emit()">Cancel</button>
          <button type="submit" class="btn-primary" [disabled]="saving()">{{ saving() ? 'Saving…' : (vendor() ? 'Save changes' : 'Add vendor') }}</button>
        </div>
      </form>
    </div>
  `,
  styles: [`
    @use "scss/console" as c;
    @include c.blocks;
    .dialog.wide { width: min(680px, calc(100vw - 32px)); max-height: calc(100vh - 48px); overflow-y: auto; }
    form { display: flex; flex-direction: column; gap: 14px; }
  `]
})
export class VendorFormComponent implements OnInit {
  readonly vendor = input<VendorDetail | null>(null);
  readonly closed = output<void>();
  readonly saved = output<string>();
  private readonly api = inject(VendorsApi);
  readonly services = signal<string[]>([]);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly fields = signal<Record<string, string>>({});
  form: VendorBody = { Name: '', ServiceType: null, ContactName: null, Phone: null, Email: null, Gstin: null, Address: null, City: null, PaymentTerms: null, Notes: null, Status: 'active' };

  ngOnInit(): void {
    this.api.serviceTypes().subscribe({ next: t => this.services.set(t), error: () => {} });
    const v = this.vendor();
    if (v) this.form = { Name: v.Name, ServiceType: v.ServiceType, ContactName: v.ContactName, Phone: v.Phone, Email: v.Email, Gstin: v.Gstin,
      Address: v.Address, City: v.City, PaymentTerms: v.PaymentTerms, Notes: v.Notes, Status: v.Status };
  }

  save(): void {
    if (!this.form.Name.trim()) { this.fields.set({ name: 'Enter the vendor\'s name.' }); this.error.set('Enter the vendor\'s name.'); return; }
    const clean = (v: string | null) => v?.trim() || null;
    const terms = this.form.PaymentTerms as unknown;
    const body: VendorBody = { ...this.form, Name: this.form.Name.trim(), ServiceType: clean(this.form.ServiceType), ContactName: clean(this.form.ContactName),
      Phone: clean(this.form.Phone), Email: clean(this.form.Email), Gstin: clean(this.form.Gstin)?.toUpperCase() ?? null, Address: clean(this.form.Address),
      City: clean(this.form.City), Notes: clean(this.form.Notes), PaymentTerms: terms === null || terms === '' ? null : Number(terms) };
    this.saving.set(true); this.error.set(''); this.fields.set({});
    this.api.save(body, this.vendor()?.Id).subscribe({
      next: v => { this.saving.set(false); this.saved.emit(v.Id); },
      error: e => { this.saving.set(false); this.fields.set(apiFieldErrors(e)); this.error.set(apiErrorMessage(e, 'Could not save the vendor.')); }
    });
  }
}

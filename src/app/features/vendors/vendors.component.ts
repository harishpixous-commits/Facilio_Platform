import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { VendorsApi, Vendor, VendorBody } from './vendors.api';

@Component({
  selector: 'app-vendors',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './vendors.component.html',
  styleUrl: './vendors.component.scss'
})
export class VendorsComponent {
  private readonly api = inject(VendorsApi);
  readonly session = inject(SessionService);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly search = signal('');
  readonly page = signal(1);
  readonly data = signal<{ Items: Vendor[]; Total: number; Page: number; PageSize: number; Pages: number } | null>(null);

  readonly dialog = signal<Vendor | 'new' | null>(null);
  readonly saving = signal(false);
  readonly dialogError = signal('');
  form: VendorBody = { Name: '', ServiceType: null, ContactName: null, Phone: null, Email: null, Gstin: null, Status: 'active' };

  readonly canCreate = computed(() => this.session.can('assets.create'));
  readonly canEdit = computed(() => this.session.can('assets.edit'));

  private readonly search$ = new Subject<string>();

  constructor() {
    this.load();
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(t => { this.search.set(t); this.page.set(1); this.load(); });
  }

  load(): void {
    this.loading.set(true); this.error.set('');
    this.api.list(this.page(), 20, this.search()).subscribe({
      next: d => { this.data.set(d); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load vendors.')); }
    });
  }

  onSearch(text: string): void { this.search$.next(text); }

  open(v: Vendor | 'new'): void {
    this.dialogError.set('');
    if (v === 'new') {
      this.form = { Name: '', ServiceType: null, ContactName: null, Phone: null, Email: null, Gstin: null, Status: 'active' };
    } else {
      this.form = { Name: v.Name, ServiceType: v.ServiceType, ContactName: v.ContactName, Phone: v.Phone, Email: v.Email, Gstin: v.Gstin, Status: v.Status };
    }
    this.dialog.set(v);
  }

  save(): void {
    const d = this.dialog();
    if (!d) return;
    if (!this.form.Name.trim()) { this.dialogError.set('Enter a vendor name.'); return; }
    this.saving.set(true); this.dialogError.set('');
    this.api.save({ ...this.form, Name: this.form.Name.trim() }, d === 'new' ? undefined : d.Id).subscribe({
      next: saved => {
        this.saving.set(false); this.dialog.set(null);
        this.notice.set(`Vendor ${saved.Name} saved.`);
        this.load();
      },
      error: e => { this.saving.set(false); this.dialogError.set(apiErrorMessage(e, 'Could not save the vendor.')); }
    });
  }

  remove(v: Vendor): void {
    if (!confirm(`Delete vendor "${v.Name}"?`)) return;
    this.api.remove(v.Id).subscribe({
      next: () => { this.notice.set(`Vendor ${v.Name} deleted.`); this.load(); },
      error: e => this.error.set(apiErrorMessage(e, 'Could not delete the vendor.'))
    });
  }

  setPage(p: number): void { this.page.set(p); this.load(); }
  showing(): string {
    const d = this.data();
    if (!d || !d.Total) return 'Nothing to show';
    return `Showing ${(d.Page - 1) * d.PageSize + 1}–${Math.min(d.Total, d.Page * d.PageSize)} of ${d.Total}`;
  }
}

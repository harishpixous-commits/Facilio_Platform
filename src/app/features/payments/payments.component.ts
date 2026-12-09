import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap, forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { formatNumber, formatInr, formatDate, titleCase } from '../../core/format/format';
import { BillingApi, PaymentListItem, PaymentSummary, Paged, PMT_STATUS_TONE, PAYMENT_METHODS } from '../billing/billing.api';

@Component({
  selector: 'app-payments',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './payments.component.html',
  styleUrl: './payments.component.scss'
})
export class PaymentsComponent implements OnInit {
  private readonly api = inject(BillingApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly pmtTone = PMT_STATUS_TONE;
  readonly methods = PAYMENT_METHODS;
  readonly fmtNumber = formatNumber;
  readonly fmtInr = formatInr;
  readonly fmtDate = formatDate;
  readonly titleCase = titleCase;

  loading = signal(true);
  error = signal('');
  summary = signal<PaymentSummary | null>(null);
  data = signal<Paged<PaymentListItem> | null>(null);
  page = signal(1);
  statusFilter = signal('');
  searchText = '';

  private readonly reload$ = new Subject<void>();

  readonly kpiCards = computed(() => {
    const s = this.summary();
    if (!s) return [];
    return [
      { label: 'Total Collected', value: formatInr(s.TotalCollected), icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Outstanding', value: formatInr(s.TotalOutstanding), icon: 'pi-clock', iconBg: '#fff8e8', iconColor: '#a27d17' },
      { label: 'Overdue', value: formatInr(s.OverdueAmount), icon: 'pi-exclamation-triangle', iconBg: '#fef2f2', iconColor: '#dc2626' },
      { label: 'This Month', value: formatInr(s.ThisMonthCollected), icon: 'pi-calendar', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    ];
  });

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return forkJoin({
          summary: this.api.paymentSummary().pipe(catchError(() => of(null))),
          list: this.api.payments({
            page: this.page(), pageSize: 20,
            search: this.searchText || undefined,
            status: this.statusFilter() || undefined,
          }).pipe(catchError(() => of(null))),
        }).pipe(catchError(err => { this.error.set(apiErrorMessage(err)); return of(null); }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.loading.set(false);
      if (result) {
        if (result.summary) this.summary.set(result.summary);
        if (result.list) this.data.set(result.list);
      }
    });
    this.reload();
  }

  reload() { this.reload$.next(); }
  search(text: string) { this.searchText = text; this.page.set(1); this.reload(); }
  setPage(p: number) { this.page.set(p); this.reload(); }
  filterStatus(s: string) { this.statusFilter.set(s); this.page.set(1); this.reload(); }
}

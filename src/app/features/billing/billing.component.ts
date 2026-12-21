import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { formatNumber, formatInr, formatDate, relativeTime, titleCase } from '../../core/format/format';
import {
  BillingApi, InvoiceListItem, Paged,
  INV_STATUSES, INV_STATUS_LABELS, INV_STATUS_TONE
} from './billing.api';

@Component({
  selector: 'app-billing',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './billing.component.html',
  styleUrl: './billing.component.scss'
})
export class BillingComponent implements OnInit {
  private readonly api = inject(BillingApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);

  readonly statuses = INV_STATUSES;
  readonly statusLabels = INV_STATUS_LABELS;
  readonly statusTone = INV_STATUS_TONE;
  readonly fmtNumber = formatNumber;
  readonly fmtInr = formatInr;
  readonly fmtDate = formatDate;
  readonly relative = relativeTime;
  readonly titleCase = titleCase;

  loading = signal(true);
  error = signal('');
  notice = signal<string>('');
  data = signal<Paged<InvoiceListItem> | null>(null);
  page = signal(1);
  statusFilter = signal('');
  searchText = '';

  private readonly reload$ = new Subject<void>();

  readonly kpiCards = computed(() => {
    const d = this.data();
    if (!d) return [];
    const total = d.Total;
    return [
      { label: 'Total Invoices', value: formatNumber(total), icon: 'pi-receipt', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    ];
  });

  ngOnInit() {
    const q = this.route.snapshot.queryParamMap;
    if (q.has('created')) {
      const invoice = q.get('invoice');
      this.notice.set(invoice ? `Bill ${invoice} saved as a draft.` : 'Bill saved as a draft.');
    }
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return this.api.invoices({
          page: this.page(), pageSize: 20,
          search: this.searchText || undefined,
          status: this.statusFilter() || undefined,
        }).pipe(catchError(err => { this.error.set(apiErrorMessage(err)); return of(null); }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.loading.set(false);
      if (result) this.data.set(result);
    });
    this.reload();
  }

  reload() { this.reload$.next(); }
  search(text: string) { this.searchText = text; this.page.set(1); this.reload(); }
  setPage(p: number) { this.page.set(p); this.reload(); }
  filterStatus(s: string) { this.statusFilter.set(s); this.page.set(1); this.reload(); }
}

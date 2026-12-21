import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap, forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { formatNumber, formatInr, formatDate, relativeTime, titleCase } from '../../core/format/format';
import {
  QuotationsApi, QuotationListItem, QuotationSummary, Paged,
  QTN_STATUSES, QTN_STATUS_LABELS, QTN_STATUS_TONE
} from './quotations.api';

@Component({
  selector: 'app-quotations',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './quotations.component.html',
  styleUrl: './quotations.component.scss'
})
export class QuotationsComponent implements OnInit {
  private readonly api = inject(QuotationsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);

  readonly statuses = QTN_STATUSES;
  readonly statusLabels = QTN_STATUS_LABELS;
  readonly statusTone = QTN_STATUS_TONE;
  readonly fmtNumber = formatNumber;
  readonly fmtInr = formatInr;
  readonly fmtDate = formatDate;
  readonly relative = relativeTime;
  readonly titleCase = titleCase;

  loading = signal(true);
  error = signal('');
  notice = signal<{ tone: 'success' | 'warning'; text: string } | null>(null);
  summary = signal<QuotationSummary | null>(null);
  data = signal<Paged<QuotationListItem> | null>(null);
  page = signal(1);
  statusFilter = signal('');
  searchText = '';

  private readonly reload$ = new Subject<void>();

  readonly kpiCards = computed(() => {
    const s = this.summary();
    if (!s) return [];
    return [
      { label: 'Total Quotations', value: formatNumber(s.TotalQuotations), icon: 'pi-file', iconBg: '#eff6ff', iconColor: '#0e3aab' },
      { label: 'Total Value', value: formatInr(s.TotalValue), icon: 'pi-indian-rupee', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Draft', value: formatNumber(s.Draft), icon: 'pi-file-edit', iconBg: '#f3f4f6', iconColor: '#6b7280' },
      { label: 'Sent', value: formatNumber(s.Sent), icon: 'pi-send', iconBg: '#eff6ff', iconColor: '#0e3aab' },
      { label: 'Accepted', value: formatNumber(s.Accepted), icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Accepted Value', value: formatInr(s.AcceptedValue), icon: 'pi-chart-pie', iconBg: '#ecfdf5', iconColor: '#15803d' },
    ];
  });

  ngOnInit() {
    const q = this.route.snapshot.queryParamMap;
    if (q.has('created')) {
      const quote = q.get('quote');
      const status = (q.get('status') ?? '').toLowerCase();
      if (status === 'requested') {
        this.notice.set({
          tone: 'warning',
          text: `Quotation ${quote ?? ''} was saved and is waiting for approval because of its discount. It can be sent once approved.`.replace(/\s+/g, ' ')
        });
      } else {
        this.notice.set({ tone: 'success', text: quote ? `Quotation ${quote} saved as a draft.` : 'Quotation saved as a draft.' });
      }
    }
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return forkJoin({
          summary: this.api.summary().pipe(catchError(() => of(null))),
          list: this.api.list({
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

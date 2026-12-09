import { Component, DestroyRef, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { formatNumber, formatInr, formatDate, titleCase } from '../../core/format/format';
import { ReportsApi, ReportResult, REPORT_TYPES } from './reports.api';

type ReportTab = 'buildings' | 'companies' | 'leads' | 'payments' | 'quotations';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss'
})
export class ReportsComponent implements OnInit {
  private readonly api = inject(ReportsApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly reportTypes = REPORT_TYPES;
  readonly fmtNumber = formatNumber;
  readonly fmtInr = formatInr;
  readonly fmtDate = formatDate;
  readonly titleCase = titleCase;

  activeTab = signal<ReportTab>('buildings');
  tabs: ReportTab[] = ['buildings', 'companies', 'leads', 'payments', 'quotations'];
  loading = signal(true);
  error = signal('');
  result = signal<ReportResult | null>(null);
  exporting = signal(false);

  private readonly reload$ = new Subject<void>();

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return this.api.run(this.activeTab(), {}).pipe(
          catchError(err => { this.error.set(apiErrorMessage(err)); return of(null); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(res => {
      this.loading.set(false);
      if (res) this.result.set(res);
    });
    this.reload();
  }

  reload() { this.reload$.next(); }

  switchTab(tab: ReportTab) {
    this.activeTab.set(tab);
    this.result.set(null);
    this.reload();
  }

  exportCsv() {
    this.exporting.set(true);
    this.api.exportInline(this.activeTab(), 'csv', {}).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.activeTab()}-report.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.exporting.set(false);
      },
      error: () => this.exporting.set(false),
    });
  }

  cellValue(value: unknown): string {
    if (value == null) return '-';
    if (typeof value === 'number') return formatNumber(value);
    return String(value);
  }

  isMoneyCol(col: { Key: string; Type: string }): boolean {
    if (col.Type === 'currency') return true;
    const lower = col.Key.toLowerCase();
    return lower.includes('amount') || lower.includes('rent') || lower.includes('value') || lower.includes('total') || lower.includes('balance') || lower.includes('revenue');
  }
}

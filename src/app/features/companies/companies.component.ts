import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { formatNumber, titleCase } from '../../core/format/format';
import { BusinessHubApi, CompanyListItem, Paged } from '../business-hub/business-hub.api';

@Component({
  selector: 'app-companies',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './companies.component.html',
  styleUrl: './companies.component.scss'
})
export class CompaniesComponent implements OnInit {
  private readonly api = inject(BusinessHubApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly fmtNumber = formatNumber;
  readonly titleCase = titleCase;

  loading = signal(true);
  error = signal('');
  data = signal<Paged<CompanyListItem> | null>(null);
  page = signal(1);
  searchText = '';

  private readonly reload$ = new Subject<void>();

  readonly kpiCards = computed(() => {
    const d = this.data();
    if (!d) return [];
    const active = d.Items.filter(c => c.Status === 'active').length;
    return [
      { label: 'Total Companies', value: formatNumber(d.Total), icon: 'pi-users', iconBg: '#eff6ff', iconColor: '#0e3aab' },
      { label: 'Active', value: formatNumber(active), icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
    ];
  });

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return this.api.companies({
          page: this.page(), pageSize: 20,
          search: this.searchText || undefined,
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

  getStatusClass(s: string): string {
    return ({ active: 'st-success', prospect: 'st-info', inactive: 'st-muted' } as Record<string, string>)[s] || '';
  }

  getPaymentClass(p: string): string {
    return ({ good: 'st-success', overdue: 'st-error', pending: 'st-warning' } as Record<string, string>)[p] || '';
  }
}

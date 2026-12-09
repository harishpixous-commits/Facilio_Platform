import { Component, DestroyRef, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { formatDate, formatInr, titleCase } from '../../../core/format/format';
import { BusinessHubApi, CompanyDetail } from '../../business-hub/business-hub.api';

@Component({
  selector: 'app-company-detail',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './company-detail.component.html',
  styleUrl: './company-detail.component.scss'
})
export class CompanyDetailComponent implements OnInit {
  private readonly api = inject(BusinessHubApi);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly fmtDate = formatDate;
  readonly fmtInr = formatInr;
  readonly titleCase = titleCase;

  loading = signal(true);
  error = signal('');
  company = signal<CompanyDetail | null>(null);
  activeTab = signal<'overview' | 'contacts' | 'spaces' | 'leases' | 'invoices' | 'activity'>('overview');

  private readonly reload$ = new Subject<void>();

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        const id = this.route.snapshot.paramMap.get('id') || '';
        return this.api.getCompany(id).pipe(
          catchError(err => { this.error.set(apiErrorMessage(err)); return of(null); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.loading.set(false);
      if (result) this.company.set(result);
    });
    this.reload();
  }

  reload() { this.reload$.next(); }

  initials(name: string): string {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }
}

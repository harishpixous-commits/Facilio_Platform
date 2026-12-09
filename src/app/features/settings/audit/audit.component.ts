import { Component, DestroyRef, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { formatDate, formatNumber, titleCase } from '../../../core/format/format';
import { SettingsApi, AuditEntry, Paged } from '../settings.api';

@Component({
  selector: 'app-audit',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './audit.component.html',
  styleUrl: '../users/users.component.scss'
})
export class AuditComponent implements OnInit {
  private readonly api = inject(SettingsApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly fmtDate = formatDate;
  readonly fmtNumber = formatNumber;
  readonly titleCase = titleCase;

  loading = signal(true);
  error = signal('');
  data = signal<Paged<AuditEntry> | null>(null);
  page = signal(1);
  moduleFilter = signal('');

  private readonly reload$ = new Subject<void>();

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return this.api.audit({
          page: this.page(), pageSize: 30,
          module: this.moduleFilter() || undefined,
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
  setPage(p: number) { this.page.set(p); this.reload(); }
  filterModule(m: string) { this.moduleFilter.set(m); this.page.set(1); this.reload(); }
}

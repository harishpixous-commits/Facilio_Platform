import { Component, DestroyRef, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { formatDate, formatNumber, titleCase } from '../../../core/format/format';
import { SettingsApi, ArchivedItem, Paged } from '../settings.api';

const ENTITY_TYPES = ['lead', 'company', 'quotation', 'building', 'space', 'asset', 'work_order', 'invoice', 'payment'];

@Component({
  selector: 'app-archive',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './archive.component.html',
  styleUrl: '../users/users.component.scss'
})
export class ArchiveComponent implements OnInit {
  private readonly api = inject(SettingsApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly fmtDate = formatDate;
  readonly fmtNumber = formatNumber;
  readonly titleCase = titleCase;
  readonly entityTypes = ENTITY_TYPES;

  loading = signal(true);
  error = signal('');
  data = signal<Paged<ArchivedItem> | null>(null);
  page = signal(1);
  typeFilter = signal('');

  private readonly reload$ = new Subject<void>();

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return this.api.archived({
          page: this.page(), pageSize: 20,
          entityType: this.typeFilter() || undefined,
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
  filterType(t: string) { this.typeFilter.set(t); this.page.set(1); this.reload(); }
  setPage(p: number) { this.page.set(p); this.reload(); }

  restore(item: ArchivedItem) {
    this.api.restore(item.Id, item.EntityType).subscribe(() => this.reload());
  }
}

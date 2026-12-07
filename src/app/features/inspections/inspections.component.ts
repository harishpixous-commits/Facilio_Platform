import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Subject, catchError, forkJoin, of, switchMap, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate, formatNumber } from '../../core/format/format';
import { InspectionsApi, InspectionKpis, InspectionRunListItem, InspectionRunQuery, Paged } from './inspections.api';

@Component({
  selector: 'app-inspections',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './inspections.component.html',
  styleUrl: './inspections.component.scss'
})
export class InspectionsComponent {
  private readonly api = inject(InspectionsApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly session = inject(SessionService);

  readonly statuses = ['scheduled', 'in_progress', 'completed', 'cancelled'] as const;
  readonly fmtDate = formatDate;
  readonly fmtNumber = formatNumber;

  readonly filters = signal<InspectionRunQuery>({ page: 1, pageSize: 20, status: 'scheduled,in_progress,completed' });
  readonly page = signal<Paged<InspectionRunListItem> | null>(null);
  readonly kpis = signal<InspectionKpis | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly searchText = signal('');
  readonly showCreate = signal(false);
  readonly createTitle = signal('');
  readonly createNotes = signal('');
  readonly creating = signal(false);

  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<string>();

  readonly canCreate = computed(() => this.session.can('maintenance.create'));

  constructor() {
    this.reload$.pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap(() => forkJoin({
        page: this.api.listRuns(this.filters()),
        kpis: this.api.kpis()
      }).pipe(catchError(err => { this.error.set(apiErrorMessage(err, 'Could not load inspections.')); return of(null); }))),
      takeUntilDestroyed()
    ).subscribe(result => {
      this.loading.set(false);
      if (!result) return;
      this.page.set(result.page);
      this.kpis.set(result.kpis);
    });

    this.search$.pipe(takeUntilDestroyed()).subscribe(text => {
      this.filters.update(f => ({ ...f, search: text.trim() || undefined, page: 1 }));
      this.reload$.next();
    });

    this.reload$.next();
  }

  onSearch(text: string): void { this.search$.next(text); }
  setStatus(status: string): void { this.filters.update(f => ({ ...f, status: status || undefined, page: 1 })); this.reload$.next(); }
  refresh(): void { this.reload$.next(); }
  goToPage(p: number): void {
    const total = this.page()?.Pages ?? 1;
    if (p < 1 || p > total) return;
    this.filters.update(f => ({ ...f, page: p }));
    this.reload$.next();
  }

  openCreate(): void { this.createTitle.set(''); this.createNotes.set(''); this.showCreate.set(true); }
  closeCreate(): void { this.showCreate.set(false); }

  submitCreate(): void {
    const title = this.createTitle().trim();
    if (!title) { this.error.set('Enter a title.'); return; }
    this.creating.set(true);
    this.api.createRun({ Title: title, Notes: this.createNotes().trim() || null, Findings: [] }).subscribe({
      next: () => { this.creating.set(false); this.showCreate.set(false); this.reload$.next(); },
      error: err => { this.creating.set(false); this.error.set(apiErrorMessage(err, 'Could not create inspection.')); }
    });
  }

  act(row: InspectionRunListItem, verb: string): void {
    this.api.act(row.Id, verb, {}).subscribe({
      next: () => this.reload$.next(),
      error: err => this.error.set(apiErrorMessage(err, 'Action failed.'))
    });
  }

  statusTone(s: string): string {
    return s === 'completed' ? 'success' : s === 'cancelled' ? 'muted' : s === 'in_progress' ? 'info' : 'warning';
  }

  showingRange(): string {
    const p = this.page();
    if (!p || !p.Total) return 'No inspections';
    const from = (p.Page - 1) * p.PageSize + 1;
    const to = Math.min(p.Total, p.Page * p.PageSize);
    return `Showing ${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(p.Total)}`;
  }
}
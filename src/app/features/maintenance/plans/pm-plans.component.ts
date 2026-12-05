import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject, debounceTime, forkJoin, switchMap, catchError, of, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { formatDate, formatNumber, relativeTime, titleCase } from '../../../core/format/format';
import { Paged, WorkOrderOptions, WorkOrdersApi, STATUS_LABELS, WorkOrderStatus } from '../work-orders.api';
import { PmKpis, PmPlan, PmPlanFilters, PmPlansApi, frequencyText } from './pm-plans.api';

/** Preventive plans (MNT-07): live list from /api/v1/pm-plans. */
@Component({
  selector: 'app-pm-plans',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './pm-plans.component.html',
  styleUrl: './pm-plans.component.scss'
})
export class PmPlansComponent {
  private readonly api = inject(PmPlansApi);
  private readonly workOrders = inject(WorkOrdersApi);
  private readonly router = inject(Router);
  readonly session = inject(SessionService);

  readonly fmtDate = formatDate;
  readonly relative = relativeTime;
  readonly titleCase = titleCase;
  readonly frequency = frequencyText;
  readonly statusLabels = STATUS_LABELS as Record<string, string>;

  readonly filters = signal<PmPlanFilters>({ page: 1, pageSize: 20, active: 'true' });
  readonly page = signal<Paged<PmPlan> | null>(null);
  readonly kpis = signal<PmKpis | null>(null);
  readonly options = signal<WorkOrderOptions | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly canCreate = computed(() => this.session.can('maintenance.create'));
  searchText = '';

  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<string>();

  constructor() {
    this.reload$.pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap(() => forkJoin({ page: this.api.list(this.filters()), kpis: this.api.kpis() })
        .pipe(catchError(e => { this.error.set(apiErrorMessage(e, 'Could not load preventive plans.')); return of(null); }))),
      takeUntilDestroyed()
    ).subscribe(r => { this.loading.set(false); if (r) { this.page.set(r.page); this.kpis.set(r.kpis); } });
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(text => this.setFilter({ search: text.trim() || undefined }));
    this.workOrders.options().pipe(takeUntilDestroyed()).subscribe({ next: o => this.options.set(o), error: () => {} });
    this.reload$.next();
  }

  setFilter(patch: Partial<PmPlanFilters>): void {
    this.filters.update(f => ({ ...f, ...patch, page: 'page' in patch ? patch.page : 1 }));
    this.reload$.next();
  }

  onSearch(text: string): void { this.search$.next(text); }
  open(plan: PmPlan): void { void this.router.navigate(['/app/maintenance/plans', plan.Id]); }

  where(plan: PmPlan): string {
    return plan.AssetName ? `${plan.AssetName}${plan.AssetCode ? ' (' + plan.AssetCode + ')' : ''}` : [plan.BuildingName, plan.LocationText].filter(Boolean).join(', ') || '—';
  }

  owner(plan: PmPlan): string {
    return plan.AssigneeName ?? plan.TeamName ?? (plan.VendorName ? `Vendor: ${plan.VendorName}` : 'Unassigned');
  }

  showing(): string {
    const p = this.page();
    if (!p || !p.Total) return 'No plans';
    return `Showing ${formatNumber((p.Page - 1) * p.PageSize + 1)}–${formatNumber(Math.min(p.Total, p.Page * p.PageSize))} of ${formatNumber(p.Total)}`;
  }

  lastStatus(plan: PmPlan): string { return plan.LastTaskStatus ? this.statusLabels[plan.LastTaskStatus as WorkOrderStatus] ?? plan.LastTaskStatus : ''; }
}

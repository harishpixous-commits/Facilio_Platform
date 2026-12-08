import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, forkJoin, switchMap, catchError, of, tap, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { formatDate, formatInr, formatNumber, relativeTime, titleCase } from '../../core/format/format';
import {
  Paged, PRIORITIES, SLA_LABELS, SOURCES, STATUS_LABELS, STATUS_TONE, WORK_TYPES, WorkOrderFilters,
  WorkOrderKpis, WorkOrderListItem, WorkOrderOptions, WorkOrdersApi, WorkOrderStatus
} from './work-orders.api';

type AttentionKind = 'overdue' | 'approval' | 'tomorrow' | 'stale';
interface AttentionItem { kind: AttentionKind; row: WorkOrderListItem; }

interface KpiCard { key: string; label: string; value: string; sub: string; icon: string; tone: string; filter?: Partial<WorkOrderFilters>; }

const FILTER_KEYS = ['status', 'priority', 'type', 'source', 'buildingId', 'assignedTo', 'due', 'search', 'sort'] as const;
const REFRESH_MS = 30_000;

/** Work orders: live KPIs, filters, list and pagination from /api/v1/work-orders. */
@Component({
  selector: 'app-maintenance',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './maintenance.component.html',
  styleUrl: './maintenance.component.scss'
})
export class MaintenanceComponent {
  private readonly api = inject(WorkOrdersApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly scope = inject(BuildingScope);
  readonly session = inject(SessionService);

  readonly priorities = PRIORITIES;
  readonly types = WORK_TYPES;
  readonly sources = SOURCES;
  readonly statusLabels = STATUS_LABELS;
  readonly statusTone = STATUS_TONE;
  readonly slaLabels = SLA_LABELS;
  readonly statuses = Object.keys(STATUS_LABELS) as WorkOrderStatus[];
  readonly fmtDate = formatDate;
  readonly relative = relativeTime;
  readonly titleCase = titleCase;

  readonly filters = signal<WorkOrderFilters>({ page: 1, pageSize: 20, status: 'active', sort: 'created' });
  readonly page = signal<Paged<WorkOrderListItem> | null>(null);
  readonly kpis = signal<WorkOrderKpis | null>(null);
  readonly attention = signal<AttentionItem[]>([]);
  readonly exporting = signal(false);
  readonly nudged = signal<Set<string>>(new Set());
  readonly options = signal<WorkOrderOptions | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly lastUpdated = signal<Date | null>(null);
  searchText = '';

  private readonly reload$ = new Subject<void>();
  private readonly search$ = new Subject<string>();

  readonly canCreate = computed(() => this.session.can('maintenance.create'));
  readonly hasFilters = computed(() => {
    const f = this.filters();
    return FILTER_KEYS.some(key => key !== 'sort' && key !== 'status' && !!f[key]) || f.status !== 'active';
  });

  readonly kpiCards = computed<KpiCard[]>(() => {
    const k = this.kpis();
    if (!k) return [];
    const pct = (v: number | null) => (v === null || v === undefined ? '—' : `${Math.round(v)}%`);
    return [
      { key: 'active', label: 'Open work orders', value: formatNumber(k.Active), sub: `${formatNumber(k.InProgress)} in progress`, icon: 'pi-inbox', tone: 'info', filter: { status: 'active', due: undefined } },
      { key: 'unassigned', label: 'Unassigned', value: formatNumber(k.Unassigned), sub: 'need an owner', icon: 'pi-user-minus', tone: k.Unassigned ? 'warning' : 'muted', filter: { status: 'open', due: undefined } },
      { key: 'overdue', label: 'Overdue / SLA breached', value: formatNumber(k.Overdue), sub: `${formatNumber(k.DueToday)} due today`, icon: 'pi-exclamation-triangle', tone: k.Overdue ? 'error' : 'success', filter: { status: 'active', due: 'overdue' } },
      { key: 'approval', label: 'Awaiting approval', value: formatNumber(k.AwaitingApproval), sub: `${formatNumber(k.OnHold)} on hold`, icon: 'pi-clock', tone: k.AwaitingApproval ? 'warning' : 'muted', filter: { status: 'awaiting_approval', due: undefined } },
      { key: 'done', label: 'Completed this month', value: formatNumber(k.CompletedThisMonth), sub: `spent ${formatInr(k.CostThisMonth)}`, icon: 'pi-check-circle', tone: 'success', filter: { status: 'completed,verified', due: undefined } },
      { key: 'mttr', label: 'Mean time to resolve', value: k.MttrHours === null ? '—' : `${k.MttrHours < 10 ? k.MttrHours.toFixed(1) : Math.round(k.MttrHours)} h`, sub: 'last 30 days', icon: 'pi-stopwatch', tone: 'info' },
      { key: 'sla', label: 'SLA met', value: pct(k.SlaMetPercent), sub: 'closed in the last 30 days', icon: 'pi-verified', tone: (k.SlaMetPercent ?? 100) >= 90 ? 'success' : 'warning' },
      { key: 'pm', label: 'PM compliance', value: pct(k.PmCompliancePercent), sub: 'preventive on time, 30 days', icon: 'pi-calendar', tone: (k.PmCompliancePercent ?? 100) >= 90 ? 'success' : 'warning' }
    ];
  });


  constructor() {
    this.reload$.pipe(
      tap(() => { this.loading.set(true); this.error.set(''); }),
      switchMap(() => forkJoin({
        page: this.api.list(this.filters()),
        kpis: this.api.kpis(this.filters().buildingId),
        overdue: this.api.list({ status: 'active', due: 'overdue', sort: 'due', pageSize: 5, buildingId: this.filters().buildingId }),
        approval: this.api.list({ status: 'awaiting_approval', sort: 'updated', pageSize: 5, buildingId: this.filters().buildingId }),
        tomorrow: this.api.list({ status: 'active', due: 'tomorrow', sort: 'priority', pageSize: 5, buildingId: this.filters().buildingId }),
        stale: this.api.list({ status: 'active', due: 'stale', sort: 'due', pageSize: 5, buildingId: this.filters().buildingId })
      }).pipe(catchError(error => { this.error.set(apiErrorMessage(error, 'Could not load work orders.')); return of(null); }))),
      takeUntilDestroyed()
    ).subscribe(result => {
      this.loading.set(false);
      if (!result) return;
      this.page.set(result.page);
      this.kpis.set(result.kpis);
      // MNT-04: overdue, waiting for approval, due tomorrow, no update for 3 days (each order once).
      const seen = new Set<string>();
      const items: AttentionItem[] = [];
      const add = (kind: AttentionKind, rows: WorkOrderListItem[]) => rows.forEach(row => { if (!seen.has(row.Id)) { seen.add(row.Id); items.push({ kind, row }); } });
      add('overdue', result.overdue.Items);
      add('approval', result.approval.Items);
      add('tomorrow', result.tomorrow.Items);
      add('stale', result.stale.Items);
      this.attention.set(items.slice(0, 10));
      this.lastUpdated.set(new Date());
    });

    // Filters live in the URL (subscribed after the loader: the route emits at once), so KPI links, refreshes and shared links keep them.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(map => {
      const next: WorkOrderFilters = { page: Number(map.get('page')) || 1, pageSize: Number(map.get('pageSize')) || 20 };
      for (const key of FILTER_KEYS) next[key] = map.get(key) ?? undefined;
      next.status ??= 'active';
      next.sort ??= 'created';
      this.searchText = next.search ?? '';
      this.filters.set(next);
      this.reload$.next();
    });

    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(text => this.setFilter({ search: text.trim() || undefined }));

    this.api.options().pipe(takeUntilDestroyed()).subscribe({ next: o => this.options.set(o), error: () => this.options.set(null) });

    // Building scope from the top bar (bug B-010): apply the saved choice, then follow changes.
    const scopeBuilding = this.scope.selectedId();
    if (scopeBuilding && this.filters().buildingId !== scopeBuilding) this.setFilter({ buildingId: scopeBuilding });
    this.scope.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(id =>
      this.setFilter({ buildingId: id ?? undefined }));

    // Live: refresh quietly every 30 s while the page is open and visible.
    timer(REFRESH_MS, REFRESH_MS).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (document.visibilityState === 'visible' && !this.loading()) this.reload$.next();
    });
  }

  setFilter(patch: Partial<WorkOrderFilters>, resetPage = true): void {
    const next = { ...this.filters(), ...patch };
    if (resetPage && !('page' in patch)) next.page = 1;
    const queryParams: Record<string, string | number | null> = {};
    for (const key of FILTER_KEYS) queryParams[key] = (next[key] as string | undefined) || null;
    if (queryParams['status'] === 'active') queryParams['status'] = null;
    if (queryParams['sort'] === 'created') queryParams['sort'] = null;
    queryParams['page'] = next.page && next.page > 1 ? next.page : null;
    queryParams['pageSize'] = next.pageSize && next.pageSize !== 20 ? next.pageSize : null;
    void this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }

  onSearch(text: string): void { this.search$.next(text); }

  applyKpi(card: KpiCard): void { if (card.filter) this.setFilter(card.filter); }

  clearFilters(): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }

  refresh(): void { this.reload$.next(); }

  open(row: WorkOrderListItem): void { void this.router.navigate(['/app/maintenance', row.Id]); }

  goToPage(page: number): void {
    const total = this.page()?.Pages ?? 1;
    if (page < 1 || page > total) return;
    this.setFilter({ page }, false);
  }

  assignee(row: WorkOrderListItem): string {
    return row.AssigneeName ?? row.TeamName ?? (row.VendorName ? `Vendor: ${row.VendorName}` : 'Unassigned');
  }

  where(row: WorkOrderListItem): string {
    return [row.BuildingName, row.LocationText].filter(Boolean).join(', ') || '—';
  }

  attentionText(item: AttentionItem): string {
    const r = item.row;
    switch (item.kind) {
      case 'overdue': return r.SlaState === 'breached' ? 'SLA breached' : `overdue since ${formatDate(r.DueDate)}`;
      case 'approval': return 'cost waiting for approval';
      case 'tomorrow': return 'due tomorrow';
      default: return 'no update for 3 days';
    }
  }

  attentionAction(item: AttentionItem): string {
    if (item.kind === 'approval') return 'Review';
    if (item.kind === 'stale') return this.nudged().has(item.row.Id) ? 'Requested' : 'Request update';
    return item.row.AssignedTo || item.row.TeamId || item.row.VendorId ? 'Open' : 'Assign';
  }

  onAttention(item: AttentionItem): void {
    if (item.kind !== 'stale' || !item.row.AssignedTo) { this.open(item.row); return; }
    if (this.nudged().has(item.row.Id)) return;
    const who = this.session.displayName() || 'The maintenance desk';
    this.api.comment(item.row.Id, `${who} asked for an update on this work order.`).subscribe({
      next: () => this.nudged.update(set => new Set(set).add(item.row.Id)),
      error: error => this.error.set(apiErrorMessage(error, 'Could not request an update.'))
    });
  }

  exportCsv(): void {
    if (this.exporting()) return;
    this.exporting.set(true);
    this.api.exportCsv(this.filters()).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `work-orders-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.exporting.set(false);
      },
      error: error => { this.exporting.set(false); this.error.set(apiErrorMessage(error, 'Could not export.')); }
    });
  }

  showingRange(): string {
    const p = this.page();
    if (!p || !p.Total) return 'No work orders';
    const from = (p.Page - 1) * p.PageSize + 1;
    const to = Math.min(p.Total, p.Page * p.PageSize);
    return `Showing ${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(p.Total)}`;
  }
}

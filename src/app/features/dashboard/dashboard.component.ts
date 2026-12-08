import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { formatDate, formatInr, formatNumber, relativeTime } from '../../core/format/format';
import {
  ChartPoint, DashboardActivity, DashboardApi, DashboardAttention, DashboardKpi, DashboardUpcoming
} from './dashboard.api';

/** A console link split into path and query, so "/app/maintenance?due=overdue" opens the filtered list. */
interface RouteLink { path: string; query: Record<string, string>; }

function toLink(url: string | null | undefined, fallback = '/app'): RouteLink {
  const value = url && url.startsWith('/') ? url : fallback;
  const [path, search = ''] = value.split('?');
  const query: Record<string, string> = {};
  new URLSearchParams(search).forEach((v, k) => { query[k] = v; });
  return { path: path.startsWith('/app') ? path : '/app' + path, query };
}

interface KpiCard {
  label: string;
  value: string;
  sub?: string;
  icon: string;
  iconBg: string;
  iconColor: string;
  route?: RouteLink;
}

interface AttentionRow {
  icon: string;
  iconClass: string;
  text: string;
  action: string;
  route: RouteLink;
}

interface UpcomingRow {
  type: string;
  title: string;
  date: string;
  badge?: string;
  badgeClass?: string;
}

interface ActivityRow {
  icon: string;
  iconBg: string;
  text: string;
  time: string;
}

interface InsightCard { label: string; value: string; sub: string; color: string; }

const KPI_STYLE: Record<string, { icon: string; iconBg: string; iconColor: string }> = {
  occupancy: { icon: 'pi-chart-pie', iconBg: '#eff6ff', iconColor: '#0e3aab' },
  collected: { icon: 'pi-indian-rupee', iconBg: '#ecfdf5', iconColor: '#15803d' },
  outstanding: { icon: 'pi-receipt', iconBg: '#fef2f2', iconColor: '#dc2626' },
  pipeline: { icon: 'pi-chart-line', iconBg: '#eff6ff', iconColor: '#0e3aab' },
  overdue_tasks: { icon: 'pi-wrench', iconBg: '#fff8e8', iconColor: '#a27d17' },
  expiring_leases: { icon: 'pi-calendar', iconBg: '#fff8e8', iconColor: '#a27d17' },
  available_spaces: { icon: 'pi-inbox', iconBg: '#ecfdf5', iconColor: '#15803d' },
  approvals: { icon: 'pi-check-circle', iconBg: '#eff6ff', iconColor: '#0e3aab' }
};

const ATTENTION_STYLE: Record<string, { icon: string; iconClass: string; action: string }> = {
  payments: { icon: 'pi-credit-card', iconClass: 'att-red', action: 'Collect' },
  maintenance: { icon: 'pi-wrench', iconClass: 'att-red', action: 'Open' },
  approvals: { icon: 'pi-check-square', iconClass: 'att-amber', action: 'Decide' },
  leases: { icon: 'pi-calendar', iconClass: 'att-amber', action: 'View' },
  leads: { icon: 'pi-users', iconClass: 'att-blue', action: 'Review' },
  quotations: { icon: 'pi-file', iconClass: 'att-blue', action: 'Follow up' },
  inventory: { icon: 'pi-box', iconClass: 'att-amber', action: 'Reorder' },
  portal: { icon: 'pi-inbox', iconClass: 'att-blue', action: 'Open' }
};

const ACTIVITY_STYLE: Record<string, { icon: string; iconBg: string }> = {
  billing: { icon: 'pi-receipt', iconBg: '#ecfdf5' },
  payments: { icon: 'pi-credit-card', iconBg: '#ecfdf5' },
  maintenance: { icon: 'pi-wrench', iconBg: '#fff8e8' },
  companies: { icon: 'pi-users', iconBg: '#eff6ff' },
  leads: { icon: 'pi-user-plus', iconBg: '#eff6ff' },
  quotations: { icon: 'pi-file', iconBg: '#eff6ff' },
  assets: { icon: 'pi-box', iconBg: '#fff8e8' },
  inventory: { icon: 'pi-warehouse', iconBg: '#fff8e8' },
  spaces: { icon: 'pi-table', iconBg: '#eff6ff' },
  settings: { icon: 'pi-cog', iconBg: '#f1f5f9' }
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent {
  private readonly api = inject(DashboardApi);
  private readonly session = inject(SessionService);
  private readonly scope = inject(BuildingScope);
  private readonly destroyRef = inject(DestroyRef);

  readonly greeting = this.getGreeting();
  readonly userName = computed(() => this.session.profile()?.FullName?.split(/\s+/)[0] ?? '');
  readonly loading = signal(true);
  readonly error = signal('');

  readonly kpiCards = signal<KpiCard[]>([]);
  readonly attentionItems = signal<AttentionRow[]>([]);
  readonly insightCards = signal<InsightCard[]>([]);
  readonly upcomingItems = signal<UpcomingRow[]>([]);
  readonly activityFeed = signal<ActivityRow[]>([]);

  readonly chartMonths = signal<string[]>([]);
  readonly chartValues = signal<number[]>([]);
  readonly chartMax = computed(() => Math.max(1, ...this.chartValues()));

  constructor() {
    this.load();
    this.scope.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
  }

  export(): void {
    this.api.exportCsv(this.scope.selectedId()).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'dashboard.csv';
        link.click();
        URL.revokeObjectURL(url);
      },
      error: err => this.error.set(apiErrorMessage(err, 'Could not export the dashboard.'))
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');
    const buildingId = this.scope.selectedId();

    forkJoin({
      summary: this.api.summary(buildingId),
      upcoming: this.api.upcoming(buildingId),
      chart: this.api.spaceSelling(new Date().getFullYear())
    }).pipe(
      catchError(err => {
        this.error.set(apiErrorMessage(err, 'Could not load the dashboard.'));
        return of(null);
      })
    ).subscribe(result => {
      this.loading.set(false);
      if (!result) return;
      this.applySummary(result.summary.Kpis, result.summary.Attention, result.summary.Activity);
      this.upcomingItems.set(result.upcoming.slice(0, 6).map(item => this.toUpcoming(item)));
      this.applyChart(result.chart);
    });
  }

  private applySummary(kpis: DashboardKpi[], attention: DashboardAttention[], activity: DashboardActivity[]): void {
    this.kpiCards.set(kpis.map(kpi => ({
      label: kpi.Label,
      value: this.formatKpi(kpi),
      sub: kpi.Hint ?? undefined,
      ...(KPI_STYLE[kpi.Key] ?? { icon: 'pi-chart-bar', iconBg: '#eff6ff', iconColor: '#0e3aab' }),
      route: kpi.Link ? toLink(kpi.Link) : undefined
    })));

    this.attentionItems.set(attention.slice(0, 10).map(item => {
      const style = ATTENTION_STYLE[item.Category] ?? { icon: 'pi-exclamation-circle', iconClass: 'att-blue', action: 'Open' };
      return {
        ...style,
        text: item.Detail ? `${item.Title} · ${item.Detail}` : item.Title,
        route: toLink(item.Link)
      };
    }));

    const byKey = new Map(kpis.map(kpi => [kpi.Key, kpi]));
    const insights: InsightCard[] = [];
    const outstanding = byKey.get('outstanding');
    const overdue = byKey.get('overdue_tasks');
    const approvals = byKey.get('approvals');
    if (outstanding) insights.push({ label: outstanding.Label, value: this.formatKpi(outstanding), sub: 'open invoices', color: '#dc2626' });
    if (overdue) insights.push({ label: overdue.Label, value: this.formatKpi(overdue), sub: 'past their due date', color: '#a27d17' });
    if (approvals) insights.push({ label: approvals.Label, value: this.formatKpi(approvals), sub: 'need your decision', color: '#0e3aab' });
    this.insightCards.set(insights);

    this.activityFeed.set(activity.slice(0, 8).map(item => ({
      ...(ACTIVITY_STYLE[item.Module] ?? { icon: 'pi-bell', iconBg: '#eff6ff' }),
      text: item.Summary,
      time: relativeTime(item.OccurredAt)
    })));
  }

  private applyChart(points: ChartPoint[]): void {
    this.chartMonths.set(points.map(p => p.Label));
    this.chartValues.set(points.map(p => p.Value));
  }

  private toUpcoming(item: DashboardUpcoming): UpcomingRow {
    const badge = item.Kind === 'lease' ? 'Renewal' : item.Kind === 'maintenance' ? 'Maintenance' : 'Visit';
    const badgeClass = item.Kind === 'lease' ? 'badge-amber' : item.Kind === 'maintenance' ? 'badge-green' : 'badge-blue';
    return {
      type: item.Kind,
      title: item.Title,
      date: formatDate(item.At),
      badge,
      badgeClass
    };
  }

  private formatKpi(kpi: DashboardKpi): string {
    if (kpi.Unit === 'INR') return formatInr(kpi.Value);
    if (kpi.Unit === '%') return `${kpi.Value}%`;
    return formatNumber(kpi.Value);
  }

  private getGreeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }
}

import { Component, computed, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { formatDate, formatInr, formatNumber } from '../../../core/format/format';
import { BuildingScope } from '../../../core/scope/building-scope.service';
import { BreakdownRow, MaintenanceReport, MaintenanceReportsApi, ReportFilters, ReportSection, ReportSubscription } from './maintenance-reports.api';

type Preset = '7d' | '30d' | 'month' | 'last_month' | '90d' | 'year' | 'custom';
type Tab = 'categories' | 'buildings' | 'assets' | 'vendors' | 'technicians' | 'parts';

const PRESETS: { key: Preset; label: string }[] = [
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'month', label: 'This month' },
  { key: 'last_month', label: 'Last month' },
  { key: '90d', label: 'Last 90 days' },
  { key: 'year', label: 'This year' },
  { key: 'custom', label: 'Custom dates' }
];

const TABS: { key: Tab; label: string }[] = [
  { key: 'categories', label: 'By category' },
  { key: 'buildings', label: 'By building' },
  { key: 'assets', label: 'Costliest assets' },
  { key: 'vendors', label: 'Vendors' },
  { key: 'technicians', label: 'Technicians' },
  { key: 'parts', label: 'Parts used' }
];

/** Local calendar date as yyyy-MM-dd (the API reads dates in the organisation's calendar). */
function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function presetRange(p: Preset, today = new Date()): { from: string; to: string } {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const minus = (days: number) => new Date(t.getFullYear(), t.getMonth(), t.getDate() - days);
  switch (p) {
    case '7d': return { from: iso(minus(6)), to: iso(t) };
    case 'month': return { from: iso(new Date(t.getFullYear(), t.getMonth(), 1)), to: iso(t) };
    case 'last_month': return { from: iso(new Date(t.getFullYear(), t.getMonth() - 1, 1)), to: iso(new Date(t.getFullYear(), t.getMonth(), 0)) };
    case '90d': return { from: iso(minus(89)), to: iso(t) };
    case 'year': return { from: iso(new Date(t.getFullYear(), 0, 1)), to: iso(t) };
    default: return { from: iso(minus(29)), to: iso(t) };
  }
}

/**
 * Maintenance reports (milestone K): how much work came in and got done, how
 * fast, whether SLAs and preventive plans were kept, what it cost and who did
 * it. Filters live in the URL so a report can be bookmarked or shared.
 */
@Component({
  selector: 'app-maintenance-reports',
  standalone: true,
  imports: [DecimalPipe, FormsModule, RouterModule],
  templateUrl: './maintenance-reports.component.html',
  styleUrl: './maintenance-reports.component.scss'
})
export class MaintenanceReportsComponent {
  private readonly api = inject(MaintenanceReportsApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(SessionService);
  readonly scope = inject(BuildingScope);

  // Query parameters (withComponentInputBinding).
  readonly preset = input<string | undefined>();
  readonly from = input<string | undefined>();
  readonly to = input<string | undefined>();
  readonly buildingId = input<string | undefined>();
  readonly category = input<string | undefined>();
  readonly priority = input<string | undefined>();
  readonly tab = input<string | undefined>();

  readonly presets = PRESETS;
  readonly tabs = TABS;
  readonly fmtInr = formatInr;
  readonly fmtNum = formatNumber;
  readonly fmtDate = formatDate;
  readonly Math = Math;

  readonly report = signal<MaintenanceReport | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly exporting = signal(false);
  readonly showTable = signal(false);
  readonly hover = signal<number | null>(null);
  readonly categories = signal<string[]>([]);

  readonly subscription = signal<ReportSubscription | null>(null);
  readonly subOpen = signal(false);
  readonly subSaving = signal(false);
  subFrequency: 'weekly' | 'monthly' = 'weekly';
  subBuilding = '';

  readonly canExport = computed(() => this.session.can('reports.export') || this.session.can('maintenance.export'));

  readonly activePreset = computed<Preset>(() => {
    const p = this.preset() as Preset | undefined;
    if (p && PRESETS.some(x => x.key === p)) return p;
    return this.from() || this.to() ? 'custom' : '30d';
  });

  readonly filters = computed<ReportFilters>(() => {
    const p = this.activePreset();
    const range = p === 'custom' ? { from: this.from() ?? presetRange('30d').from, to: this.to() ?? presetRange('30d').to } : presetRange(p);
    return {
      ...range,
      // A building in the URL wins; otherwise the top bar's choice applies.
      buildingId: this.buildingId() ?? this.scope.selectedId(),
      category: this.category() || undefined,
      priority: this.priority() || undefined
    };
  });

  readonly activeTab = computed<Tab>(() => (TABS.some(t => t.key === this.tab()) ? this.tab() as Tab : 'categories'));

  readonly kpis = computed(() => {
    const r = this.report();
    if (!r) return [];
    const s = r.Summary;
    const hours = (h: number | null) => (h === null ? '—' : `${h.toLocaleString('en-IN', { maximumFractionDigits: 1 })} h`);
    const pct = (v: number | null) => (v === null ? '—' : `${v.toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`);
    return [
      { label: 'Raised', value: formatNumber(s.Created), sub: 'work orders in the period', icon: 'pi-inbox', tone: 'info', link: ['/app/maintenance'], query: { status: 'all' } },
      { label: 'Finished', value: formatNumber(s.Completed), sub: s.AverageRating !== null ? `rated ${s.AverageRating} / 5 on average` : 'completed or verified', icon: 'pi-check-circle', tone: 'success', link: null, query: null },
      { label: 'Open now', value: formatNumber(s.OpenNow), sub: 'not finished yet', icon: 'pi-clock', tone: 'muted', link: ['/app/maintenance'], query: { status: 'active' } },
      { label: 'Overdue now', value: formatNumber(s.OverdueNow), sub: 'past due date or SLA', icon: 'pi-exclamation-triangle', tone: s.OverdueNow ? 'error' : 'success', link: ['/app/maintenance'], query: { status: 'active', due: 'overdue' } },
      { label: 'Mean time to repair', value: hours(s.MttrHours), sub: 'raised to finished', icon: 'pi-stopwatch', tone: 'info', link: null, query: null },
      { label: 'First response', value: hours(s.FirstResponseHours), sub: s.ResponseCompliance !== null ? `${pct(s.ResponseCompliance)} responded in time` : 'raised to first response', icon: 'pi-bolt', tone: 'info', link: null, query: null },
      { label: 'Finished within SLA', value: pct(s.SlaCompliance), sub: s.SlaMeasured ? `of ${formatNumber(s.SlaMeasured)} with an SLA` : 'no finished work had an SLA', icon: 'pi-verified', tone: s.SlaCompliance === null ? 'muted' : s.SlaCompliance >= 90 ? 'success' : s.SlaCompliance >= 75 ? 'warning' : 'error', link: null, query: null },
      { label: 'Preventive on time', value: pct(s.PmCompliance), sub: s.PmDue ? `${formatNumber(s.PmOnTime)} of ${formatNumber(s.PmDue)} due` : 'no preventive work was due', icon: 'pi-calendar', tone: s.PmCompliance === null ? 'muted' : s.PmCompliance >= 90 ? 'success' : s.PmCompliance >= 75 ? 'warning' : 'error', link: ['/app/maintenance/plans'], query: null }
    ];
  });

  // ------------------------------------------------------------ trend chart
  readonly chart = computed(() => {
    const r = this.report();
    if (!r) return null;
    const points = r.Trend;
    const max = Math.max(1, ...points.map(p => Math.max(p.Created, p.Completed)));
    const step = niceStep(max);
    const top = Math.ceil(max / step) * step;
    const height = 200;
    // Fit the card (about 640 units of plot); narrower slots only below 14 units, where the card scrolls.
    const slot = Math.max(14, Math.min(64, 640 / Math.max(points.length, 1)));
    const bar = Math.min(12, Math.max(3, (slot - 8) / 2 - 1));
    const width = points.length * slot;
    const y = (v: number) => height - (v / top) * height;
    const ticks: number[] = [];
    for (let v = 0; v <= top; v += step) ticks.push(v);
    // Label every nth bucket so labels never collide.
    const every = Math.max(1, Math.ceil(points.length / Math.floor(width / 56)));
    return {
      width, height, slot, bar, ticks, every, y,
      bars: points.map((p, i) => {
        const cx = i * slot + slot / 2;
        return {
          ...p, i, cx,
          created: { x: cx - bar - 1, h: height - y(p.Created) },
          completed: { x: cx + 1, h: height - y(p.Completed) }
        };
      })
    };
  });

  /** Path for a column with a 4px rounded top and a square base. */
  column(x: number, h: number, w: number, base: number): string {
    if (h <= 0) return '';
    const r = Math.min(4, w / 2, h);
    const top = base - h;
    return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${base} Z`;
  }

  // ------------------------------------------------------------ cost split
  readonly cost = computed(() => {
    const s = this.report()?.Summary;
    if (!s) return null;
    const parts = [
      { key: 'labour', label: 'Labour', value: s.LabourCost, cls: 'c-1' },
      { key: 'parts', label: 'Parts', value: s.PartsCost, cls: 'c-2' },
      { key: 'other', label: 'Other', value: s.OtherCost, cls: 'c-3' }
    ];
    const total = s.TotalCost;
    return { total, hours: s.LabourHours, parts: parts.map(p => ({ ...p, share: total > 0 ? (p.value / total) * 100 : 0 })) };
  });

  readonly rows = computed<BreakdownRow[]>(() => {
    const r = this.report();
    if (!r) return [];
    switch (this.activeTab()) {
      case 'buildings': return r.Buildings;
      case 'assets': return r.Assets;
      case 'vendors': return r.Vendors;
      default: return r.Categories;
    }
  });

  readonly rangeLabel = computed(() => {
    const f = this.filters();
    return `${formatDate(f.from)} – ${formatDate(f.to)}`;
  });

  constructor() {
    this.scope.load();
    // The top bar picker re-runs the report unless the URL names a building.
    this.scope.changes.pipe(takeUntilDestroyed()).subscribe(() => { if (!this.buildingId()) this.load(); });
    queueMicrotask(() => this.load());
    this.api.subscription().subscribe({ next: s => this.subscription.set(s), error: () => this.subscription.set(null) });
  }

  /** Only the newest request may update the page (filters can change while one is in flight). */
  private requestNo = 0;

  load(): void {
    const mine = ++this.requestNo;
    this.loading.set(true);
    this.error.set('');
    this.api.get(this.filters()).subscribe({
      next: r => {
        if (mine !== this.requestNo) return;
        this.report.set(r);
        this.loading.set(false);
        // Category choices come from the work actually recorded.
        const seen = new Set([...this.categories(), ...r.Categories.map(c => c.Key).filter(k => k && k !== 'other')]);
        this.categories.set([...seen].sort());
      },
      error: e => {
        if (mine !== this.requestNo) return;
        this.loading.set(false);
        this.error.set(apiErrorMessage(e, 'Could not build the report.'));
      }
    });
  }

  setFilter(patch: Record<string, string | null | undefined>): void {
    const current: Record<string, string | null | undefined> = {
      preset: this.preset(), from: this.from(), to: this.to(), buildingId: this.buildingId(),
      category: this.category(), priority: this.priority(), tab: this.tab()
    };
    const next = { ...current, ...patch };
    const queryParams: Record<string, string> = {};
    for (const [k, v] of Object.entries(next)) if (v) queryParams[k] = v;
    void this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true }).then(() => {
      if (!('tab' in patch && Object.keys(patch).length === 1)) this.load();
    });
  }

  choosePreset(p: string): void {
    if (p === 'custom') {
      const f = this.filters();
      this.setFilter({ preset: 'custom', from: f.from, to: f.to });
    } else {
      this.setFilter({ preset: p, from: null, to: null });
    }
  }

  chooseBuilding(id: string): void {
    // The page filter and the top bar agree, so other screens follow too.
    this.scope.set(id || null);
    this.setFilter({ buildingId: null });
  }

  clearFilters(): void {
    this.scope.set(null); // its change event reloads too; the request counter keeps only the newest answer
    void this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true }).then(() => this.load());
  }

  hasFilters = computed(() => !!(this.category() || this.priority() || this.filters().buildingId || this.activePreset() !== '30d'));

  exportSection(section: ReportSection): void {
    if (this.exporting()) return;
    this.exporting.set(true);
    this.error.set('');
    this.api.export(this.filters(), section).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const f = this.filters();
        a.href = url;
        a.download = `maintenance-${section}-${f.from}-to-${f.to}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.exporting.set(false);
      },
      error: e => { this.exporting.set(false); this.error.set(apiErrorMessage(e, 'Could not export.')); }
    });
  }

  tabSection(): ReportSection { return this.activeTab(); }

  // ----------------------------------------------------------- subscription
  openSubscription(): void {
    const s = this.subscription();
    this.subFrequency = s?.Frequency ?? 'weekly';
    this.subBuilding = s?.BuildingId ?? this.filters().buildingId ?? '';
    this.subOpen.set(true);
  }

  saveSubscription(subscribed: boolean): void {
    this.subSaving.set(true);
    this.api.saveSubscription({ Subscribed: subscribed, Frequency: this.subFrequency, BuildingId: this.subBuilding || null }).subscribe({
      next: s => {
        this.subscription.set(s);
        this.subSaving.set(false);
        this.subOpen.set(false);
        this.notice.set(subscribed
          ? `You will get this report ${s.Frequency === 'weekly' ? 'every Monday' : 'on the 1st of each month'}.`
          : 'You will no longer get this report by email.');
      },
      error: e => { this.subSaving.set(false); this.error.set(apiErrorMessage(e, 'Could not save your email setting.')); }
    });
  }

  buildingName(id: string | null): string {
    if (!id) return 'All buildings';
    return this.scope.buildings().find(b => b.Id === id)?.Name ?? 'One building';
  }

  hoursLabel(h: number | null): string { return h === null ? '—' : `${h.toLocaleString('en-IN', { maximumFractionDigits: 1 })} h`; }
  pctLabel(v: number | null): string { return v === null ? '—' : `${v.toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`; }
  qty(v: number, unit: string | null): string { return `${v.toLocaleString('en-IN', { maximumFractionDigits: 2 })}${unit ? ' ' + unit : ''}`; }
  titleCase(v: string): string { return v ? v.charAt(0).toUpperCase() + v.slice(1).replace(/_/g, ' ') : v; }
}

/** 1, 2 or 5 × 10^n, giving about four gridlines. */
function niceStep(max: number): number {
  const raw = max / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1))));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

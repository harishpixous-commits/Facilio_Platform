import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime } from 'rxjs';
import { apiErrorMessage, apiFieldErrors } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { formatDate, formatNumber } from '../../core/format/format';
import { Paged } from '../maintenance/work-orders.api';
import {
  InspectionKpis, InspectionOptions, InspectionRunCreateRequest, InspectionRunListItem, InspectionTemplate, InspectionTemplateRequest,
  InspectionsApi, REPEAT_UNITS, STATUS_LABELS, STATUS_TONE, repeatLabel
} from './inspections.api';

type Tab = 'inspections' | 'templates';

/** Inspections and the templates (checklists) they are built from. */
@Component({
  selector: 'app-inspections',
  standalone: true,
  imports: [FormsModule, RouterModule, NgTemplateOutlet, DatePipe],
  templateUrl: './inspections.component.html',
  styleUrl: './inspections.component.scss'
})
export class InspectionsComponent {
  private readonly api = inject(InspectionsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly scope = inject(BuildingScope);
  private readonly session = inject(SessionService);
  readonly labels = STATUS_LABELS;
  readonly tone = STATUS_TONE;
  readonly fmtDate = formatDate;
  readonly num = formatNumber;

  readonly tab = signal<Tab>('inspections');
  readonly qp = signal<Record<string, string>>({});
  readonly kpis = signal<InspectionKpis | null>(null);
  readonly options = signal<InspectionOptions | null>(null);
  readonly runs = signal<Paged<InspectionRunListItem> | null>(null);
  readonly templates = signal<Paged<InspectionTemplate> | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly saving = signal(false);
  readonly dialogError = signal('');
  readonly fields = signal<Record<string, string>>({});
  readonly canCreate = computed(() => this.session.can('maintenance.create'));
  readonly hasFilters = computed(() => Object.entries(this.qp()).some(([k, v]) => !['tab', 'page'].includes(k) && !!v));
  readonly kpiCards = computed(() => {
    const k = this.kpis();
    if (!k) return [];
    return [
      { key: 'open', label: 'Open', value: formatNumber(k.Scheduled + k.InProgress), sub: `${k.InProgress} in progress`, go: { status: 'scheduled,in_progress' } as Record<string, string> },
      { key: 'overdue', label: 'Overdue', value: formatNumber(k.Overdue), sub: 'past their scheduled date', go: { status: 'overdue' } },
      { key: 'done', label: 'Completed', value: formatNumber(k.Completed), sub: `of ${formatNumber(k.Total)} inspections`, go: { status: 'completed' } },
      { key: 'fail', label: 'Failed items', value: formatNumber(k.FailedFindings), sub: `${k.OpenFindings} work order${k.OpenFindings === 1 ? '' : 's'} still open`, go: {} },
      { key: 'rate', label: 'Pass rate', value: `${k.PassRate}%`, sub: 'checked items, last 90 days', go: {} }
    ];
  });

  // New inspection
  readonly creating = signal(false);
  run: InspectionRunCreateRequest = this.blankRun();
  extraItems: string[] = [''];
  // Template editor
  readonly editing = signal<InspectionTemplate | 'new' | null>(null);
  template: InspectionTemplateRequest = this.blankTemplate();
  repeats = false;
  readonly repeatUnits = REPEAT_UNITS;
  readonly repeatLabel = repeatLabel;

  searchText = '';
  private readonly search$ = new Subject<string>();

  readonly assetsForBuilding = computed(() => this.options()?.Assets ?? []);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(map => {
      const values: Record<string, string> = {};
      for (const key of map.keys) values[key] = map.get(key) ?? '';
      this.qp.set(values);
      this.tab.set(values['tab'] === 'templates' ? 'templates' : 'inspections');
      this.searchText = values['search'] ?? '';
      this.load();
    });
    this.search$.pipe(debounceTime(350), takeUntilDestroyed()).subscribe(text => this.setFilter({ search: text.trim() }));
    this.api.options().subscribe({ next: o => this.options.set(o), error: () => {} });
    this.loadKpis();
    if (this.route.snapshot.queryParamMap.has('new')) setTimeout(() => this.openCreate());

    // Building scope from the top bar (bug B-010).
    const scopeBuilding = this.scope.selectedId();
    if (scopeBuilding && !this.qp()['buildingId']) this.setFilter({ buildingId: scopeBuilding });
    this.scope.changes.pipe(takeUntilDestroyed()).subscribe(id => this.setFilter({ buildingId: id }));
  }

  loadKpis(): void { this.api.kpis().subscribe({ next: k => this.kpis.set(k), error: () => {} }); }

  load(): void {
    const f = this.qp();
    const page = Number(f['page']) || 1;
    this.loading.set(true); this.error.set('');
    const fail = (e: unknown) => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load inspections.')); };
    if (this.tab() === 'templates')
      this.api.templates({ page, search: f['search'] }).subscribe({ next: p => { this.templates.set(p); this.loading.set(false); }, error: fail });
    else
      this.api.runs({ page, status: f['status'], buildingId: f['buildingId'], templateId: f['templateId'], inspectorId: f['inspectorId'], search: f['search'] })
        .subscribe({ next: p => { this.runs.set(p); this.loading.set(false); }, error: fail });
  }

  f(key: string): string { return this.qp()[key] ?? ''; }
  setTab(tab: Tab): void { void this.router.navigate([], { relativeTo: this.route, queryParams: { tab: tab === 'templates' ? tab : null }, replaceUrl: true }); }
  setFilter(patch: Record<string, string | number | null>): void {
    const next: Record<string, string | number | null> = {};
    for (const [k, v] of Object.entries({ ...this.qp(), ...patch })) next[k] = v === '' ? null : v;
    if (!('page' in patch)) next['page'] = null;
    void this.router.navigate([], { relativeTo: this.route, queryParams: next, replaceUrl: true });
  }
  go(params: Record<string, string>): void { void this.router.navigate([], { relativeTo: this.route, queryParams: params, replaceUrl: true }); }
  clearFilters(): void { this.setTab(this.tab()); }
  onSearch(text: string): void { this.search$.next(text); }
  open(r: InspectionRunListItem): void { void this.router.navigate(['/app/inspections', r.Id]); }
  progress(r: InspectionRunListItem): number { return r.FindingsTotal ? Math.round(100 * (r.FindingsTotal - r.PendingCount) / r.FindingsTotal) : 0; }
  showing(p: Paged<unknown> | null): string {
    if (!p || !p.Total) return 'Nothing to show';
    return `Showing ${formatNumber((p.Page - 1) * p.PageSize + 1)}–${formatNumber(Math.min(p.Total, p.Page * p.PageSize))} of ${formatNumber(p.Total)}`;
  }

  // ------------------------------------------------------ new inspection
  private blankRun(): InspectionRunCreateRequest {
    return { Title: '', TemplateId: null, BuildingId: null, AssetId: null, LocationText: null, ScheduledFor: null, InspectorId: null, Notes: null, Findings: [] };
  }
  openCreate(): void {
    this.run = this.blankRun();
    this.run.ScheduledFor = new Date().toISOString().slice(0, 10);
    this.extraItems = [''];
    this.dialogError.set(''); this.fields.set({});
    this.creating.set(true);
  }
  pickTemplate(id: string | null): void {
    this.run.TemplateId = id;
    const t = this.options()?.Templates.find(x => x.Id === id);
    if (t && !this.run.Title) this.run.Title = t.Name;
    if (t?.ParentId && !this.run.BuildingId) this.run.BuildingId = t.ParentId;
  }
  assetsIn(buildingId: string | null) { return (this.options()?.Assets ?? []).filter(a => !buildingId || a.ParentId === buildingId); }
  trackIndex(i: number): number { return i; }
  addExtra(): void { this.extraItems = [...this.extraItems, '']; }
  removeExtra(i: number): void { this.extraItems = this.extraItems.filter((_, j) => j !== i); }
  submitRun(): void {
    const items = this.extraItems.map(t => t.trim()).filter(Boolean);
    if (!this.run.TemplateId && !items.length) { this.dialogError.set('Choose a template or add the items to check.'); return; }
    if (!this.run.BuildingId && !this.run.AssetId) { this.fields.set({ buildingId: 'Choose the building.' }); this.dialogError.set('Choose the building (work orders for failed items go there).'); return; }
    this.saving.set(true); this.dialogError.set(''); this.fields.set({});
    const body: InspectionRunCreateRequest = { ...this.run, Title: this.run.Title.trim(), LocationText: this.run.LocationText?.trim() || null,
      Notes: this.run.Notes?.trim() || null, ScheduledFor: this.run.ScheduledFor ? `${this.run.ScheduledFor}T09:00:00` : null,
      Findings: items.map(t => ({ ItemTitle: t, Result: 'pending' as const })) };
    this.api.createRun(body).subscribe({
      next: d => { this.saving.set(false); this.creating.set(false); void this.router.navigate(['/app/inspections', d.Summary.Id]); },
      error: e => { this.saving.set(false); this.fields.set(apiFieldErrors(e)); this.dialogError.set(apiErrorMessage(e, 'Could not create the inspection.')); }
    });
  }

  // ------------------------------------------------------ templates
  private blankTemplate(): InspectionTemplateRequest {
    return { Name: '', Description: null, BuildingId: null, AssetId: null, LocationText: null, Category: null, Active: true, Items: [{ Title: '', Required: true }],
      RepeatUnit: null, RepeatEvery: null, RepeatStart: null, RepeatEnd: null, RepeatTime: null, LeadDays: 0, DefaultInspectorId: null };
  }
  editTemplate(t: InspectionTemplate | 'new'): void {
    this.dialogError.set(''); this.fields.set({});
    if (t === 'new') { this.template = this.blankTemplate(); this.repeats = false; this.editing.set('new'); return; }
    this.api.templateItems(t.Id).subscribe({
      next: items => {
        this.template = { Name: t.Name, Description: t.Description, BuildingId: t.BuildingId, AssetId: t.AssetId, LocationText: t.LocationText,
          Category: t.Category, Active: t.Active, Items: items.map(i => ({ Title: i.Title, Required: i.Required, ExpectedResult: i.ExpectedResult })),
          RepeatUnit: t.RepeatUnit, RepeatEvery: t.RepeatEvery, RepeatStart: t.RepeatStart?.slice(0, 10) ?? null, RepeatEnd: t.RepeatEnd?.slice(0, 10) ?? null,
          RepeatTime: t.RepeatTime, LeadDays: t.LeadDays ?? 0, DefaultInspectorId: t.DefaultInspectorId };
        this.repeats = !!t.RepeatUnit;
        this.editing.set(t);
      },
      error: e => this.error.set(apiErrorMessage(e, 'Could not load the template.'))
    });
  }
  /** Turning the schedule on fills sensible defaults: weekly from today at 09:00. */
  toggleRepeat(on: boolean): void {
    this.repeats = on;
    if (on && !this.template.RepeatUnit) {
      this.template.RepeatUnit = 'week'; this.template.RepeatEvery = 1; this.template.RepeatTime = '09:00';
      this.template.RepeatStart = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    }
  }
  addItem(): void { this.template.Items = [...this.template.Items, { Title: '', Required: true }]; }
  removeItem(i: number): void { this.template.Items = this.template.Items.filter((_, j) => j !== i); }
  moveItem(i: number, by: number): void {
    const items = [...this.template.Items]; const j = i + by;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]]; this.template.Items = items;
  }
  saveTemplate(): void {
    const t = this.editing();
    if (!t) return;
    const body = { ...this.template, Name: this.template.Name.trim(), Category: this.template.Category?.trim() || null,
      Description: this.template.Description?.trim() || null, LocationText: this.template.LocationText?.trim() || null,
      Items: this.template.Items.filter(i => i.Title.trim()).map(i => ({ ...i, Title: i.Title.trim() })),
      ...(this.repeats
        ? { RepeatUnit: this.template.RepeatUnit ?? 'week', RepeatEvery: Number(this.template.RepeatEvery) || 1, RepeatStart: this.template.RepeatStart || null,
            RepeatEnd: this.template.RepeatEnd || null, RepeatTime: this.template.RepeatTime || null, LeadDays: Number(this.template.LeadDays) || 0 }
        : { RepeatUnit: null, RepeatEvery: null, RepeatStart: null, RepeatEnd: null, RepeatTime: null, LeadDays: 0, DefaultInspectorId: null }) };
    if (!body.Name) { this.fields.set({ name: 'Enter a name.' }); this.dialogError.set('Enter a name.'); return; }
    if (!body.Items.length) { this.dialogError.set('Add at least one item to check.'); return; }
    if (this.repeats && !body.RepeatStart) { this.fields.set({ repeatStart: 'Choose the first date.' }); this.dialogError.set('Choose the date of the first inspection.'); return; }
    if (this.repeats && !body.BuildingId && !body.AssetId) { this.fields.set({ buildingId: 'Choose the building.' }); this.dialogError.set('A repeating inspection needs a building or an asset.'); return; }
    this.saving.set(true); this.dialogError.set('');
    this.api.saveTemplate(body, t === 'new' ? undefined : t.Id).subscribe({
      next: saved => {
        this.saving.set(false); this.editing.set(null); this.notice.set(`Template "${saved.Name}" saved.`);
        this.load(); this.api.options().subscribe({ next: o => this.options.set(o), error: () => {} });
      },
      error: e => { this.saving.set(false); this.fields.set(apiFieldErrors(e)); this.dialogError.set(apiErrorMessage(e, 'Could not save the template.')); }
    });
  }
  deleteTemplate(): void {
    const t = this.editing();
    if (!t || t === 'new' || !confirm(`Delete the template "${t.Name}"? Inspections already done with it are kept.`)) return;
    this.saving.set(true);
    this.api.deleteTemplate(t.Id).subscribe({
      next: () => { this.saving.set(false); this.editing.set(null); this.notice.set('Template deleted.'); this.load(); this.api.options().subscribe({ next: o => this.options.set(o) }); },
      error: e => { this.saving.set(false); this.dialogError.set(apiErrorMessage(e, 'Could not delete the template.')); }
    });
  }
}

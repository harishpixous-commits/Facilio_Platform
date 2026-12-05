import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { apiErrorMessage, apiFieldErrors } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { formatDate, titleCase } from '../../../core/format/format';
import { PRIORITIES, STATUS_LABELS, STATUS_TONE, WorkOrderOptions, WorkOrdersApi, WorkOrderStatus } from '../work-orders.api';
import { ChecklistStep, PmPlanBody, PmPlanDetail, PmPlansApi, frequencyText } from './pm-plans.api';
import { AssetMeter, AssetsApi } from '../../assets/assets.api';

const PLAN_TYPES = [
  { value: 'preventive', label: 'Preventive' }, { value: 'inspection', label: 'Inspection' },
  { value: 'amc_service', label: 'AMC service' }, { value: 'cleaning', label: 'Cleaning' }, { value: 'repair', label: 'Repair' }
];

/** Create, edit and follow one preventive plan (/api/v1/pm-plans/{id}). */
@Component({
  selector: 'app-pm-plan-edit',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './pm-plan-edit.component.html',
  styleUrl: './pm-plan-edit.component.scss'
})
export class PmPlanEditComponent {
  /** Route parameter; absent on /plans/new. */
  readonly id = input<string | undefined>(undefined);

  private readonly api = inject(PmPlansApi);
  private readonly workOrders = inject(WorkOrdersApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly assetsApi = inject(AssetsApi);
  readonly session = inject(SessionService);
  readonly meters = signal<AssetMeter[]>([]);

  readonly priorities = PRIORITIES;
  readonly types = PLAN_TYPES;
  readonly fmtDate = formatDate;
  readonly titleCase = titleCase;
  readonly statusLabels = STATUS_LABELS;
  readonly statusTone = STATUS_TONE;

  readonly detail = signal<PmPlanDetail | null>(null);
  readonly options = signal<WorkOrderOptions | null>(null);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly fieldErrors = signal<Record<string, string>>({});
  readonly building = signal('');

  form: PmPlanBody = PmPlanEditComponent.blank();
  newStep = '';
  newStepRequired = false;

  readonly isNew = computed(() => !this.id());
  readonly canEdit = computed(() => this.session.can(this.isNew() ? 'maintenance.create' : 'maintenance.edit'));
  readonly canGenerate = computed(() => this.session.can('maintenance.create'));
  readonly canDelete = computed(() => this.session.can('maintenance.delete'));
  readonly assets = computed(() => {
    const all = this.options()?.Assets ?? [];
    return this.building() ? all.filter(a => a.ParentId === this.building()) : all;
  });

  constructor() {
    this.workOrders.options().subscribe({
      next: o => {
        this.options.set(o);
        if (!this.isNew()) return;
        const assetId = this.route.snapshot.queryParamMap.get('asset');
        const asset = assetId ? o.Assets.find(a => a.Id === assetId) : undefined;
        if (asset) { this.setAsset(asset.Id); this.form.Title ||= `${asset.Name} — service`; }
        else if (o.Buildings.length === 1) this.setBuilding(o.Buildings[0].Id);
      },
      error: e => this.error.set(apiErrorMessage(e, 'Could not load buildings and people.'))
    });
    effect(() => {
      const id = this.id();
      if (id) this.load(id); else { this.detail.set(null); this.form = PmPlanEditComponent.blank(); }
    });
  }

  static blank(): PmPlanBody {
    return {
      Title: '', Description: '', BuildingId: '', AssetId: '', LocationText: '', MaintenanceType: 'preventive', Category: '',
      Priority: 'medium', FrequencyUnit: 'month', FrequencyEvery: 1, TriggerType: 'time', MeterId: '', MeterInterval: null, LeadDays: 7, StartDate: new Date().toISOString().slice(0, 10),
      EndDate: '', AssignedTo: '', TeamId: '', VendorId: '', EstimatedCost: null, Checklist: [], Active: true
    };
  }

  load(id: string): void {
    this.loading.set(true);
    this.api.get(id).subscribe({
      next: d => { this.apply(d); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(e?.status === 404 ? 'This plan does not exist or was deleted.' : apiErrorMessage(e, 'Could not load the plan.')); }
    });
  }

  private apply(d: PmPlanDetail): void {
    this.detail.set(d);
    const p = d.Plan;
    this.form = {
      Title: p.Title, Description: p.Description ?? '', BuildingId: p.BuildingId ?? '', AssetId: p.AssetId ?? '', LocationText: p.LocationText ?? '',
      MaintenanceType: p.MaintenanceType, Category: p.Category ?? '', Priority: p.Priority, FrequencyUnit: p.FrequencyUnit,
      FrequencyEvery: p.FrequencyEvery, TriggerType: p.TriggerType, MeterId: p.MeterId ?? '', MeterInterval: p.MeterInterval, LeadDays: p.LeadDays, StartDate: p.StartDate?.slice(0, 10) ?? '', EndDate: p.EndDate?.slice(0, 10) ?? '',
      AssignedTo: p.DefaultAssignee ?? '', TeamId: p.TeamId ?? '', VendorId: p.VendorId ?? '', EstimatedCost: p.EstimatedCost,
      Checklist: d.Checklist.map(c => ({ Title: c.Title, Required: c.Required })), Active: p.Active
    };
    this.building.set(p.BuildingId ?? '');
    this.loadMeters(p.AssetId);
  }

  /** Meters of the chosen asset, for meter-based plans. */
  loadMeters(assetId: string | null | undefined): void {
    if (!assetId) { this.meters.set([]); return; }
    this.assetsApi.get(assetId).subscribe({ next: d => this.meters.set(d.Meters.filter(m => m.Active)), error: () => this.meters.set([]) });
  }

  meterUnit(): string { return this.meters().find(m => m.Id === this.form.MeterId)?.Unit ?? 'units'; }

  setBuilding(id: string): void {
    this.form.BuildingId = id;
    this.building.set(id);
    if (this.form.AssetId && !this.assets().some(a => a.Id === this.form.AssetId)) this.form.AssetId = '';
  }

  setAsset(id: string): void {
    this.form.AssetId = id;
    const asset = this.options()?.Assets.find(a => a.Id === id);
    if (asset?.ParentId) { this.form.BuildingId = asset.ParentId; this.building.set(asset.ParentId); }
    if (this.form.MeterId && !this.meters().some(m => m.Id === this.form.MeterId)) this.form.MeterId = '';
    this.loadMeters(id);
  }

  summary(): string {
    const f = this.form;
    if (f.TriggerType === 'meter')
      return f.MeterInterval ? `Every ${f.MeterInterval} ${this.meterUnit()} of use. A work order is raised when a reading reaches the next threshold.` : 'Raised by meter readings.';
    const every = Math.max(1, Number(f.FrequencyEvery) || 1);
    return `${frequencyText(f.FrequencyUnit, every)}, starting ${formatDate(f.StartDate || new Date())}. Each work order is raised ${f.LeadDays} day${Number(f.LeadDays) === 1 ? '' : 's'} before it is due.`;
  }

  addStep(): void {
    const title = this.newStep.trim();
    if (!title) return;
    this.form.Checklist = [...this.form.Checklist, { Title: title, Required: this.newStepRequired }];
    this.newStep = ''; this.newStepRequired = false;
  }

  removeStep(i: number): void { this.form.Checklist = this.form.Checklist.filter((_, index) => index !== i); }
  moveStep(i: number, by: number): void {
    const list = [...this.form.Checklist];
    const j = i + by;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    this.form.Checklist = list;
  }
  toggleRequired(step: ChecklistStep): void { step.Required = !step.Required; }

  save(): void {
    if (this.saving()) return;
    const f = this.form;
    const errors: Record<string, string> = {};
    if (!f.Title.trim()) errors['title'] = 'Enter a title.';
    if (!f.BuildingId && !f.AssetId) errors['buildingId'] = 'Choose a building or an asset.';
    if (f.TriggerType === 'time' && !(Number(f.FrequencyEvery) >= 1)) errors['frequencyEvery'] = 'Repeat every 1 or more.';
    if (f.TriggerType === 'meter') {
      if (!f.AssetId) errors['assetId'] = 'Meter plans belong to an asset: choose it.';
      if (!f.MeterId) errors['meterId'] = 'Choose the meter.';
      if (!(Number(f.MeterInterval) > 0)) errors['meterInterval'] = 'Enter how many units between services.';
    }
    if (!(Number(f.LeadDays) >= 0)) errors['leadDays'] = 'Days ahead cannot be negative.';
    if (f.EndDate && f.StartDate && f.EndDate < f.StartDate) errors['endDate'] = 'The end date is before the start date.';
    this.fieldErrors.set(errors);
    if (Object.keys(errors).length) { this.error.set('Please correct the highlighted fields.'); return; }

    const blank = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);
    const body: PmPlanBody = {
      ...f, Title: f.Title.trim(), Description: blank(f.Description), BuildingId: blank(f.BuildingId), AssetId: blank(f.AssetId),
      LocationText: blank(f.LocationText), Category: blank(f.Category), StartDate: blank(f.StartDate), EndDate: blank(f.EndDate),
      AssignedTo: blank(f.AssignedTo), TeamId: blank(f.TeamId), VendorId: blank(f.VendorId),
      FrequencyEvery: Number(f.FrequencyEvery) || 1, LeadDays: Number(f.LeadDays),
      MeterId: f.TriggerType === 'meter' ? blank(f.MeterId) : null, MeterInterval: f.TriggerType === 'meter' ? Number(f.MeterInterval) : null
    };
    this.saving.set(true); this.error.set(''); this.notice.set('');
    this.api.save(body, this.id()).subscribe({
      next: d => {
        this.saving.set(false);
        if (this.isNew()) { void this.router.navigate(['/app/maintenance/plans', d.Plan.Id], { replaceUrl: true }); return; }
        this.apply(d); this.notice.set('Plan saved.');
      },
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Could not save the plan.'));
        const fields = apiFieldErrors(e);
        this.fieldErrors.set(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k.charAt(0).toLowerCase() + k.slice(1), v])));
      }
    });
  }

  generate(): void {
    const id = this.id();
    if (!id || this.saving()) return;
    this.saving.set(true); this.error.set(''); this.notice.set('');
    this.api.generate(id).subscribe({
      next: d => { this.saving.set(false); this.apply(d); this.notice.set(`Work order ${d.Plan.LastTaskNo ?? ''} created for ${formatDate(d.Plan.LastGeneratedDue)}.`); },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Could not create the work order.')); }
    });
  }

  setActive(active: boolean): void {
    const id = this.id();
    if (!id || this.saving()) return;
    this.saving.set(true);
    this.api.setActive(id, active).subscribe({
      next: d => { this.saving.set(false); this.apply(d); this.notice.set(active ? 'Plan resumed.' : 'Plan paused: no new work orders will be raised.'); },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Could not change the plan.')); }
    });
  }

  remove(): void {
    const id = this.id();
    if (!id || this.saving() || !confirm('Delete this plan? Work orders it already raised are kept.')) return;
    this.api.remove(id).subscribe({
      next: () => void this.router.navigate(['/app/maintenance/plans']),
      error: e => this.error.set(apiErrorMessage(e, 'Could not delete the plan.'))
    });
  }

  toneOf(status: string): string { return STATUS_TONE[status as WorkOrderStatus] ?? 'muted'; }
  labelOf(status: string): string { return STATUS_LABELS[status as WorkOrderStatus] ?? status; }
}

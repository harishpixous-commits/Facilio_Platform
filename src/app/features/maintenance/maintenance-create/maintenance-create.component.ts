import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { apiErrorMessage, apiFieldErrors } from '../../../core/api/api.config';
import { titleCase } from '../../../core/format/format';
import { PRIORITIES, SOURCES, WORK_TYPES, WorkOrderCreate, WorkOrderOptions, WorkOrdersApi } from '../work-orders.api';

/** New work order: saved through POST /api/v1/work-orders, then opens the detail screen. */
@Component({
  selector: 'app-maintenance-create',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './maintenance-create.component.html',
  styleUrl: './maintenance-create.component.scss'
})
export class MaintenanceCreateComponent {
  private readonly api = inject(WorkOrdersApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly priorities = PRIORITIES;
  readonly types = WORK_TYPES;
  readonly sources = SOURCES.filter(s => !['pm', 'inspection', 'ai', 'api'].includes(s.value));
  readonly titleCase = titleCase;

  readonly options = signal<WorkOrderOptions | null>(null);
  readonly optionsError = signal('');
  readonly saving = signal(false);
  readonly error = signal('');
  readonly fieldErrors = signal<Record<string, string>>({});

  form: WorkOrderCreate = {
    Title: '', Description: '', BuildingId: '', AssetId: '', LocationText: '', MaintenanceType: 'repair',
    Category: '', Priority: 'medium', Source: 'manual', AssignedTo: '', TeamId: '', VendorId: '', DueDate: '',
    EstimatedCost: null, RequesterName: '', RequesterEmail: '', RequesterPhone: '', Checklist: []
  };
  checklistText = '';
  readonly building = signal('');

  readonly assets = computed(() => {
    const all = this.options()?.Assets ?? [];
    const building = this.building();
    return building ? all.filter(a => a.ParentId === building) : all;
  });

  constructor() {
    const assetId = this.route.snapshot.queryParamMap.get('asset');
    this.api.options().subscribe({
      next: options => {
        this.options.set(options);
        if (options.Buildings.length === 1) this.setBuilding(options.Buildings[0].Id);
        const asset = assetId ? options.Assets.find(a => a.Id === assetId) : undefined;
        if (asset) { if (asset.ParentId) this.setBuilding(asset.ParentId); this.form.AssetId = asset.Id; }
      },
      error: error => this.optionsError.set(apiErrorMessage(error, 'Could not load buildings and people.'))
    });
  }

  setBuilding(id: string): void {
    this.form.BuildingId = id;
    this.building.set(id);
    if (this.form.AssetId && !this.assets().some(a => a.Id === this.form.AssetId)) this.form.AssetId = '';
  }

  submit(): void {
    if (this.saving()) return;
    const errors: Record<string, string> = {};
    if (!this.form.Title.trim()) errors['title'] = 'Enter a short title.';
    if (!this.form.BuildingId) errors['buildingId'] = 'Choose a building.';
    if (this.form.EstimatedCost !== null && this.form.EstimatedCost !== undefined && this.form.EstimatedCost < 0)
      errors['estimatedCost'] = 'Cost cannot be negative.';
    if (this.form.RequesterEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.form.RequesterEmail))
      errors['requesterEmail'] = 'Enter a valid email.';
    this.fieldErrors.set(errors);
    if (Object.keys(errors).length) { this.error.set('Please correct the highlighted fields.'); return; }

    const blank = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);
    const body: WorkOrderCreate = {
      ...this.form,
      Title: this.form.Title.trim(),
      Description: blank(this.form.Description),
      AssetId: blank(this.form.AssetId),
      LocationText: blank(this.form.LocationText),
      Category: blank(this.form.Category),
      AssignedTo: blank(this.form.AssignedTo),
      TeamId: blank(this.form.TeamId),
      VendorId: blank(this.form.VendorId),
      DueDate: blank(this.form.DueDate),
      RequesterName: blank(this.form.RequesterName),
      RequesterEmail: blank(this.form.RequesterEmail),
      RequesterPhone: blank(this.form.RequesterPhone),
      Checklist: this.checklistText.split('\n').map(l => l.trim()).filter(Boolean)
    };

    this.saving.set(true);
    this.error.set('');
    this.api.create(body).subscribe({
      next: created => void this.router.navigate(['/app/maintenance', created.Summary.Id], { queryParams: { created: 1 } }),
      error: error => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(error, 'Could not create the work order.'));
        const fields = apiFieldErrors(error);
        this.fieldErrors.set(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k.charAt(0).toLowerCase() + k.slice(1), v])));
      }
    });
  }
}

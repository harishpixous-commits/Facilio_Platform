import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { apiErrorMessage, apiFieldErrors } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { ACCEPT_IMAGES, FilesApi } from '../../../core/files/files.api';
import { titleCase } from '../../../core/format/format';
import { ASSET_STATUS_LABELS, AssetBody, AssetOptions, AssetsApi, AssetStatus } from '../assets.api';
import { FloorPlanPinComponent } from '../floor-plan-pin.component';

/** New asset (/app/assets/create) and edit (/app/assets/:id/edit), AST-01/02. */
@Component({
  selector: 'app-asset-create',
  standalone: true,
  imports: [FormsModule, RouterModule, FloorPlanPinComponent],
  templateUrl: './asset-create.component.html',
  styleUrl: './asset-create.component.scss'
})
export class AssetCreateComponent {
  readonly id = input<string | undefined>(undefined);

  private readonly api = inject(AssetsApi);
  private readonly files = inject(FilesApi);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly session = inject(SessionService);

  readonly statusLabels = ASSET_STATUS_LABELS;
  readonly statuses = Object.keys(ASSET_STATUS_LABELS) as AssetStatus[];
  readonly titleCase = titleCase;
  readonly acceptImages = ACCEPT_IMAGES;

  readonly options = signal<AssetOptions | null>(null);
  readonly saving = signal(false);
  readonly loading = signal(false);
  readonly uploading = signal(false);
  readonly error = signal('');
  readonly fieldErrors = signal<Record<string, string>>({});
  readonly building = signal('');
  readonly floor = signal<string | null>(null);
  readonly pin = signal<{ x: number | null; y: number | null }>({ x: null, y: null });
  readonly photoUrl = signal<string | null>(null);

  form: AssetBody = AssetCreateComponent.blank();
  readonly isNew = computed(() => !this.id());
  readonly floors = computed(() => (this.options()?.Floors ?? []).filter(f => f.ParentId === this.building()));
  readonly parents = computed(() => (this.options()?.Assets ?? []).filter(a => a.ParentId === this.building() && a.Id !== this.id()));

  constructor() {
    this.api.options().subscribe({
      next: o => {
        this.options.set(o);
        if (this.isNew()) {
          const parent = this.route.snapshot.queryParamMap.get('parent');
          const p = parent ? o.Assets.find(a => a.Id === parent) : undefined;
          if (p?.ParentId) { this.setBuilding(p.ParentId); this.form.ParentId = p.Id; }
          else if (o.Buildings.length === 1) this.setBuilding(o.Buildings[0].Id);
        }
      },
      error: e => this.error.set(apiErrorMessage(e, 'Could not load buildings and categories.'))
    });
    effect(() => { const id = this.id(); if (id) this.load(id); });
  }

  static blank(): AssetBody {
    return {
      AssetCode: '', Name: '', ParentId: '', CategoryId: '', BuildingId: '', FloorId: '', SpaceId: null, LocationText: '', PinX: null, PinY: null,
      BrandModel: '', SerialNo: '', Status: 'active', Criticality: 'medium', AssignedTo: '', TeamId: '', PurchaseDate: '', PurchaseValue: null,
      WarrantyUntil: '', AmcId: '', PhotoFileId: null, Notes: ''
    };
  }

  load(id: string): void {
    this.loading.set(true);
    this.api.get(id).subscribe({
      next: d => {
        const a = d.Asset;
        this.form = {
          AssetCode: a.AssetCode, Name: a.Name, ParentId: a.ParentId ?? '', CategoryId: a.CategoryId ?? '', BuildingId: a.BuildingId, FloorId: a.FloorId ?? '',
          SpaceId: d.SpaceId, LocationText: a.LocationText ?? '', PinX: a.PinX, PinY: a.PinY, BrandModel: a.BrandModel ?? '', SerialNo: a.SerialNo ?? '',
          Status: a.Status, Criticality: a.Criticality, AssignedTo: a.AssignedTo ?? '', TeamId: a.TeamId ?? '',
          PurchaseDate: a.PurchaseDate?.slice(0, 10) ?? '', PurchaseValue: a.PurchaseValue, WarrantyUntil: a.WarrantyUntil?.slice(0, 10) ?? '',
          AmcId: a.AmcId ?? '', PhotoFileId: a.PhotoFileId, Notes: d.Notes ?? ''
        };
        this.building.set(a.BuildingId); this.floor.set(a.FloorId); this.pin.set({ x: a.PinX, y: a.PinY }); this.photoUrl.set(d.PhotoUrl);
        this.loading.set(false);
      },
      error: e => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load the asset.')); }
    });
  }

  setBuilding(id: string): void {
    this.form.BuildingId = id; this.building.set(id);
    if (this.form.FloorId && !this.floors().some(f => f.Id === this.form.FloorId)) this.setFloor('');
    if (this.form.ParentId && !this.parents().some(a => a.Id === this.form.ParentId)) this.form.ParentId = '';
  }

  setFloor(id: string): void {
    this.form.FloorId = id; this.floor.set(id || null);
    this.pin.set({ x: null, y: null });
  }

  onPin(p: { x: number | null; y: number | null }): void { this.pin.set(p); }

  uploadPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const problem = this.files.check(file, true);
    if (problem) { this.error.set(problem); return; }
    this.uploading.set(true);
    this.files.upload(file).subscribe({
      next: f => { this.form.PhotoFileId = f.Id; this.photoUrl.set(f.Url); this.uploading.set(false); },
      error: e => { this.uploading.set(false); this.error.set(apiErrorMessage(e, 'Could not upload the photo.')); }
    });
  }

  save(): void {
    if (this.saving()) return;
    const f = this.form;
    const errors: Record<string, string> = {};
    if (!f.Name.trim()) errors['name'] = 'Enter a name.';
    if (!f.BuildingId) errors['buildingId'] = 'Choose a building.';
    if (f.PurchaseValue !== null && f.PurchaseValue !== undefined && f.PurchaseValue < 0) errors['purchaseValue'] = 'Value cannot be negative.';
    this.fieldErrors.set(errors);
    if (Object.keys(errors).length) { this.error.set('Please correct the highlighted fields.'); return; }
    const blank = (v: string | null | undefined) => (v && String(v).trim() ? String(v).trim() : null);
    const body: AssetBody = {
      ...f, AssetCode: blank(f.AssetCode), Name: f.Name.trim(), ParentId: blank(f.ParentId), CategoryId: blank(f.CategoryId), FloorId: blank(f.FloorId),
      LocationText: blank(f.LocationText), BrandModel: blank(f.BrandModel), SerialNo: blank(f.SerialNo), AssignedTo: blank(f.AssignedTo),
      TeamId: blank(f.TeamId), PurchaseDate: blank(f.PurchaseDate), WarrantyUntil: blank(f.WarrantyUntil), AmcId: blank(f.AmcId), Notes: blank(f.Notes),
      PinX: this.pin().x, PinY: this.pin().y
    };
    this.saving.set(true); this.error.set('');
    this.api.save(body, this.id()).subscribe({
      next: d => void this.router.navigate(['/app/assets', d.Asset.Id], { queryParams: this.isNew() ? { created: 1 } : { saved: 1 }, replaceUrl: true }),
      error: e => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(e, 'Could not save the asset.'));
        const fields = apiFieldErrors(e);
        this.fieldErrors.set(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k.charAt(0).toLowerCase() + k.slice(1), v])));
      }
    });
  }
}

import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TitleCasePipe } from '@angular/common';
import { BuildingsApi, BuildingDetail, BuildingListItem } from '../../buildings/buildings.api';
import { apiErrorMessage } from '../../../core/api/api.config';
import { catchError, of } from 'rxjs';

interface BuildingForm {
  name: string;
  code: string;
  type: string;
  status: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  owner: string;
  managementCompany: string;
  buildingManager: string;
  totalFloors: number | null;
  totalAreaSqft: number | null;
  gstNo: string;
  registrationCert: string;
  buildingApproval: string;
  fireSafety: string;
  insurance: string;
  otherDoc: string;
}

function emptyForm(): BuildingForm {
  return {
    name: '', code: '', type: 'commercial', status: 'active',
    address: '', city: '', state: '', pincode: '',
    phone: '', email: '', owner: '',
    managementCompany: '', buildingManager: '',
    totalFloors: null, totalAreaSqft: null, gstNo: '',
    registrationCert: '', buildingApproval: '', fireSafety: '',
    insurance: '', otherDoc: ''
  };
}

@Component({
  selector: 'app-building-profile',
  standalone: true,
  imports: [RouterModule, FormsModule, TitleCasePipe],
  templateUrl: './building-profile.component.html',
  styleUrl: './building-profile.component.scss'
})
export class BuildingProfileComponent implements OnInit {
  private readonly api = inject(BuildingsApi);

  readonly buildings = signal<BuildingListItem[]>([]);
  readonly selectedId = signal('');
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly form = signal<BuildingForm>(emptyForm());

  readonly buildingTypes = ['commercial', 'residential', 'mixed', 'industrial'];
  readonly buildingStatuses = ['active', 'inactive', 'under_renovation'];

  ngOnInit(): void {
    this.api.list({ page: 1, pageSize: 100 }).pipe(
      catchError(() => of({ Items: [] as BuildingListItem[] }))
    ).subscribe(result => {
      this.buildings.set(result.Items);
      this.loading.set(false);
      if (result.Items.length > 0) {
        this.selectBuilding(result.Items[0].Id);
      }
    });
  }

  selectBuilding(id: string): void {
    this.selectedId.set(id);
    this.error.set('');
    this.success.set('');
    this.loading.set(true);

    this.api.get(id).subscribe({
      next: detail => {
        this.form.set({
          name: detail.Name ?? '',
          code: detail.Code ?? '',
          type: detail.Type ?? 'commercial',
          status: detail.Status ?? 'active',
          address: detail.Address ?? '',
          city: detail.City ?? '',
          state: detail.State ?? '',
          pincode: detail.Pincode ?? '',
          phone: detail.ContactPhone ?? '',
          email: detail.ContactEmail ?? '',
          owner: detail.ContactName ?? '',
          managementCompany: '',
          buildingManager: '',
          totalFloors: detail.TotalFloors ?? null,
          totalAreaSqft: detail.TotalAreaSqft ?? null,
          gstNo: detail.GstNo ?? '',
          registrationCert: '', buildingApproval: '', fireSafety: '',
          insurance: '', otherDoc: ''
        });
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.error.set(apiErrorMessage(err, 'Could not load building details.'));
      }
    });
  }

  onBuildingChange(event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    if (id) this.selectBuilding(id);
  }

  updateField(field: keyof BuildingForm, value: string | number | null): void {
    this.form.update(f => ({ ...f, [field]: value }));
  }

  textValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  numValue(event: Event): number | null {
    const raw = (event.target as HTMLInputElement).value.trim();
    if (raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }

  cancel(): void {
    if (this.selectedId()) this.selectBuilding(this.selectedId());
  }

  save(): void {
    const f = this.form();
    if (!f.name.trim()) { this.error.set('Building name is required.'); return; }
    if (this.saving()) return;

    this.saving.set(true);
    this.error.set('');
    this.success.set('');

    const body: Partial<BuildingDetail> = {
      Name: f.name.trim(),
      Code: f.code.trim() || null,
      Status: f.status,
      Address: f.address.trim() || null,
      City: f.city.trim() || null,
      State: f.state.trim() || null,
      Pincode: f.pincode.trim() || null,
      ContactPhone: f.phone.trim() || null,
      ContactEmail: f.email.trim() || null,
      ContactName: f.owner.trim() || null,
      TotalFloors: f.totalFloors ?? 0,
      TotalAreaSqft: f.totalAreaSqft ?? 0,
      GstNo: f.gstNo.trim() || null,
    };

    this.api.update(this.selectedId(), body).subscribe({
      next: () => {
        this.saving.set(false);
        this.success.set('Building profile saved.');
        this.buildings.update(list =>
          list.map(b => b.Id === this.selectedId() ? { ...b, Name: f.name.trim() } : b)
        );
        setTimeout(() => this.success.set(''), 3000);
      },
      error: err => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(err, 'Could not save changes.'));
      }
    });
  }
}

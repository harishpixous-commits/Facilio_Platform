import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { BuildingsApi, BuildingListItem } from '../../buildings/buildings.api';
import { ParkingApi, ParkingZone, ParkingSlot } from '../parking.api';

@Component({
  selector: 'app-parking-allocate',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './parking-allocate.component.html',
  styleUrl: './parking-allocate.component.scss'
})
export class ParkingAllocateComponent {
  private readonly parkingApi = inject(ParkingApi);
  private readonly buildingsApi = inject(BuildingsApi);
  private readonly router = inject(Router);

  readonly buildings = signal<BuildingListItem[]>([]);
  readonly zones = signal<ParkingZone[]>([]);
  readonly slots = signal<ParkingSlot[]>([]);
  readonly loading = signal(true);
  readonly slotsLoading = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal(false);

  readonly personName = signal('');
  readonly vehicleNo = signal('');
  readonly vehicleType = signal('');
  readonly buildingId = signal('');
  readonly zoneId = signal('');
  readonly slotId = signal('');
  readonly startDate = signal(this.isoToday());
  readonly endDate = signal('');
  readonly description = signal('');

  readonly filteredZones = computed(() => {
    const bid = this.buildingId();
    if (!bid) return this.zones();
    return this.zones().filter(z => z.BuildingId === bid);
  });

  readonly availableSlots = computed(() =>
    this.slots().filter(s => s.Status === 'available')
  );

  readonly selectedSlot = computed(() =>
    this.slots().find(s => s.Id === this.slotId()) ?? null
  );

  constructor() {
    forkJoin({
      buildings: this.buildingsApi.list({ page: 1, pageSize: 100 }).pipe(
        catchError(() => of({ Items: [] as BuildingListItem[] }))
      ),
      zones: this.parkingApi.zones().pipe(
        catchError(() => of([] as ParkingZone[]))
      )
    }).subscribe(result => {
      this.buildings.set(result.buildings.Items);
      this.zones.set(result.zones);
      this.loading.set(false);
    });
  }

  onBuildingChange(event: Event): void {
    this.buildingId.set((event.target as HTMLSelectElement).value);
    this.zoneId.set('');
    this.slotId.set('');
    this.slots.set([]);
  }

  onZoneChange(event: Event): void {
    const zid = (event.target as HTMLSelectElement).value;
    this.zoneId.set(zid);
    this.slotId.set('');
    if (!zid) { this.slots.set([]); return; }
    this.slotsLoading.set(true);
    this.parkingApi.slots({ zoneId: zid, pageSize: 200 }).subscribe({
      next: result => { this.slots.set(result.Items); this.slotsLoading.set(false); },
      error: () => { this.slots.set([]); this.slotsLoading.set(false); }
    });
  }

  pickSlot(id: string): void {
    this.slotId.set(id);
    this.error.set('');
  }

  textValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  cancel(): void {
    void this.router.navigate(['/app/parking']);
  }

  submit(): void {
    if (this.busy()) return;
    if (!this.personName().trim()) { this.error.set('Name is required.'); return; }
    if (!this.slotId()) { this.error.set('Select a parking slot.'); return; }

    this.busy.set(true);
    this.error.set('');

    this.parkingApi.createAllocation({
      SlotId: this.slotId(),
      PersonName: this.personName().trim(),
      VehicleNo: this.vehicleNo().trim() || undefined,
      StartDate: this.startDate() || undefined,
      EndDate: this.endDate() || undefined,
    }).subscribe({
      next: () => {
        this.success.set(true);
        this.busy.set(false);
        setTimeout(() => void this.router.navigate(['/app/parking']), 1500);
      },
      error: err => {
        this.busy.set(false);
        this.error.set(apiErrorMessage(err, 'Could not allocate parking slot.'));
      }
    });
  }

  private isoToday(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}

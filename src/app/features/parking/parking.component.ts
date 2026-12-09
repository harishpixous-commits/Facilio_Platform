import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap, forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { formatNumber, formatInr, titleCase } from '../../core/format/format';
import { ParkingApi, ParkingKpis, ParkingSlot, ParkingZone, Paged } from './parking.api';

@Component({
  selector: 'app-parking',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './parking.component.html',
  styleUrl: './parking.component.scss'
})
export class ParkingComponent implements OnInit {
  private readonly api = inject(ParkingApi);
  private readonly scope = inject(BuildingScope);
  private readonly destroyRef = inject(DestroyRef);

  readonly fmtNumber = formatNumber;
  readonly fmtInr = formatInr;
  readonly titleCase = titleCase;

  viewMode = signal<'list' | 'layout'>('list');
  loading = signal(true);
  error = signal('');
  kpis = signal<ParkingKpis | null>(null);
  zones = signal<ParkingZone[]>([]);
  slots = signal<Paged<ParkingSlot> | null>(null);

  page = signal(1);
  zoneFilter = signal('');
  statusFilter = signal('');

  private readonly reload$ = new Subject<void>();

  readonly kpiCards = computed(() => {
    const k = this.kpis();
    if (!k) return [];
    return [
      { label: 'Total Slots', value: formatNumber(k.TotalSlots), icon: 'pi-car', iconBg: '#eff6ff', iconColor: '#0e3aab' },
      { label: 'Occupied', value: formatNumber(k.Occupied), icon: 'pi-lock', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
      { label: 'Available', value: formatNumber(k.Available), icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Reserved', value: formatNumber(k.Reserved), icon: 'pi-send', iconBg: '#fff8e8', iconColor: '#a27d17' },
      { label: 'EV Slots', value: formatNumber(k.EvSlots), icon: 'pi-bolt', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Occupancy', value: k.OccupancyPercent + '%', icon: 'pi-chart-pie', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    ];
  });

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        const bid = this.scope.selectedId() || undefined;
        return forkJoin({
          kpis: this.api.kpis(bid).pipe(catchError(() => of(null))),
          zones: this.api.zones(bid).pipe(catchError(() => of([] as ParkingZone[]))),
          slots: this.api.slots({
            page: this.page(), pageSize: 20, buildingId: bid,
            zoneId: this.zoneFilter() || undefined,
            status: this.statusFilter() || undefined,
          }).pipe(catchError(() => of(null))),
        }).pipe(catchError(err => { this.error.set(apiErrorMessage(err)); return of(null); }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.loading.set(false);
      if (result) {
        if (result.kpis) this.kpis.set(result.kpis);
        this.zones.set(result.zones);
        if (result.slots) this.slots.set(result.slots);
      }
    });
    this.reload();
  }

  reload() { this.reload$.next(); }
  setPage(p: number) { this.page.set(p); this.reload(); }
  filterZone(id: string) { this.zoneFilter.set(id); this.page.set(1); this.reload(); }
  filterStatus(s: string) { this.statusFilter.set(s); this.page.set(1); this.reload(); }

  getStatusClass(s: string): string {
    return ({ occupied: 'st-success', available: 'st-available', reserved: 'st-warning', maintenance: 'st-error', blocked: 'st-muted' } as Record<string, string>)[s] || '';
  }
}

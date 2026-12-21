import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { formatDate, formatInr, formatNumber, titleCase } from '../../core/format/format';
import { BuildingsApi, SpaceListItem, Paged } from '../buildings/buildings.api';

@Component({
  selector: 'app-spaces',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './spaces.component.html',
  styleUrl: './spaces.component.scss'
})
export class SpacesComponent implements OnInit {
  private readonly api = inject(BuildingsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly scope = inject(BuildingScope);
  private readonly route = inject(ActivatedRoute);
  readonly session = inject(SessionService);

  readonly fmtDate = formatDate;
  readonly fmtInr = formatInr;
  readonly fmtNumber = formatNumber;
  readonly titleCase = titleCase;

  viewMode = signal<'list' | 'layout'>('list');
  loading = signal(true);
  error = signal('');
  notice = signal<{ tone: 'success' | 'warning'; text: string } | null>(null);
  spaces = signal<Paged<SpaceListItem> | null>(null);

  page = signal(1);
  searchText = '';
  statusFilter = signal('');

  private readonly reload$ = new Subject<void>();

  readonly canAllocate = computed(() => this.session.can('allocations.create'));

  readonly kpiCards = computed(() => {
    const s = this.spaces();
    if (!s) return [];
    const items = s.Items;
    const total = s.Total;
    const occupied = items.filter(i => i.Status === 'occupied').length;
    const available = items.filter(i => i.Status === 'available').length;
    const reserved = items.filter(i => i.Status === 'reserved').length;
    const maintenance = items.filter(i => i.Status === 'maintenance').length;
    const totalArea = items.reduce((sum, i) => sum + (i.AreaSqft || 0), 0);
    const occupiedArea = items.filter(i => i.Status === 'occupied').reduce((sum, i) => sum + (i.AreaSqft || 0), 0);
    const occupancy = totalArea > 0 ? Math.round(occupiedArea / totalArea * 100) : 0;
    return [
      { label: 'Total Spaces', value: formatNumber(total), icon: 'pi-th-large', iconBg: '#eff6ff', iconColor: '#0e3aab' },
      { label: 'Available', value: formatNumber(available), icon: 'pi-inbox', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Occupied', value: formatNumber(occupied), icon: 'pi-check-circle', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
      { label: 'Reserved', value: formatNumber(reserved), icon: 'pi-bookmark', iconBg: '#fff8e8', iconColor: '#a27d17' },
      { label: 'Occupancy Rate', value: `${occupancy}%`, icon: 'pi-chart-pie', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Maintenance', value: formatNumber(maintenance), icon: 'pi-wrench', iconBg: '#fef2f2', iconColor: '#dc2626' },
    ];
  });

  ngOnInit() {
    const q = this.route.snapshot.queryParamMap;
    const focusCode = q.get('q');
    if (focusCode) { this.searchText = focusCode; }
    if (q.has('allocated')) {
      const code = q.get('allocated');
      this.notice.set({ tone: 'success', text: code ? `Space ${code} is allocated. The space is now occupied and a lease record was created.` : 'Space allocated. The space is now occupied.' });
    } else if (q.has('pending')) {
      const code = q.get('pending');
      this.notice.set({ tone: 'warning', text: code ? `Space ${code} is held as a draft reservation. It is waiting for reallocation approval before it becomes occupied.` : 'Allocation is waiting for reallocation approval.' });
    } else if (q.has('drafted')) {
      const code = q.get('drafted');
      this.notice.set({ tone: 'warning', text: code ? `Space ${code} is held as a draft reservation. Someone with approval permission needs to confirm it.` : 'Allocation saved as a draft reservation.' });
    }
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return this.api.spaces({
          page: this.page(), pageSize: 20,
          search: this.searchText || undefined,
          buildingId: this.scope.selectedId() || undefined,
          status: this.statusFilter() || undefined,
        }).pipe(catchError(err => { this.error.set(apiErrorMessage(err)); return of(null); }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.loading.set(false);
      if (result) this.spaces.set(result);
    });
    this.scope.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reload());
    this.reload();
  }

  reload() { this.reload$.next(); }
  search(text: string) { this.searchText = text; this.page.set(1); this.reload(); }
  setPage(p: number) { this.page.set(p); this.reload(); }
  filterStatus(s: string) { this.statusFilter.set(s); this.page.set(1); this.reload(); }

  getStatusClass(s: string): string {
    return ({ occupied: 'st-success', available: 'st-available', reserved: 'st-warning', maintenance: 'st-error', blocked: 'st-muted' } as Record<string, string>)[s] || '';
  }

  exportCsv() {
    this.api.exportCsv('spaces').subscribe(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'spaces.csv'; a.click();
      URL.revokeObjectURL(url);
    });
  }
}

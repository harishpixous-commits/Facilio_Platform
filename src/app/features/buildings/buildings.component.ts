import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap, forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { formatDate, formatInr, formatNumber, titleCase } from '../../core/format/format';
import { BuildingsApi, BuildingListItem, SpaceListItem, Paged } from './buildings.api';

@Component({
  selector: 'app-buildings',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './buildings.component.html',
  styleUrl: './buildings.component.scss'
})
export class BuildingsComponent implements OnInit {
  private readonly api = inject(BuildingsApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly scope = inject(BuildingScope);
  readonly session = inject(SessionService);

  readonly fmtDate = formatDate;
  readonly fmtInr = formatInr;
  readonly fmtNumber = formatNumber;
  readonly titleCase = titleCase;

  activeTab = signal<'overview' | 'floors' | 'rooms' | 'documents'>('overview');
  loading = signal(true);
  error = signal('');

  buildings = signal<Paged<BuildingListItem> | null>(null);
  spaces = signal<Paged<SpaceListItem> | null>(null);
  selectedBuilding = signal<BuildingListItem | null>(null);

  page = signal(1);
  searchText = '';
  statusFilter = signal('');
  spacePage = signal(1);
  spaceStatus = signal('');

  readonly canCreate = computed(() => this.session.can('buildings.create'));

  private readonly reload$ = new Subject<void>();

  readonly summaryCards = computed(() => {
    const b = this.buildings();
    if (!b || !b.Items.length) return [];
    const items = b.Items;
    const totalFloors = items.reduce((s, i) => s + (i.TotalFloors || 0), 0);
    const occupied = items.reduce((s, i) => s + (i.OccupiedSpaces || 0), 0);
    const available = items.reduce((s, i) => s + (i.AvailableSpaces || 0), 0);
    const maintenance = items.reduce((s, i) => s + (i.MaintenanceOpen || 0), 0);
    return [
      { label: 'Total Buildings', value: formatNumber(items.length), icon: 'pi-building', iconBg: '#eff6ff', iconColor: '#0e3aab' },
      { label: 'Total Floors', value: formatNumber(totalFloors), icon: 'pi-th-large', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Occupied Spaces', value: formatNumber(occupied), icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Available Spaces', value: formatNumber(available), icon: 'pi-inbox', iconBg: '#eff6ff', iconColor: '#0e3aab' },
      { label: 'Maintenance Open', value: formatNumber(maintenance), icon: 'pi-wrench', iconBg: '#fff8e8', iconColor: '#a27d17' },
      { label: 'Total', value: formatNumber(b.Total), icon: 'pi-chart-bar', iconBg: '#f0f4fb', iconColor: '#3a56bd' },
    ];
  });

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return forkJoin({
          buildings: this.api.list({ page: this.page(), pageSize: 20, search: this.searchText || undefined }),
          spaces: this.api.spaces({ page: this.spacePage(), pageSize: 20, buildingId: this.selectedBuilding()?.Id, status: this.spaceStatus() || undefined }),
        }).pipe(catchError(err => { this.error.set(apiErrorMessage(err)); return of(null); }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.loading.set(false);
      if (result) {
        this.buildings.set(result.buildings);
        this.spaces.set(result.spaces);
        if (id && !this.selectedBuilding()) {
          const found = result.buildings.Items.find(b => b.Id === id);
          if (found) this.selectedBuilding.set(found);
        }
      }
    });

    this.scope.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reload());
    this.reload();
  }

  reload() { this.reload$.next(); }

  selectBuilding(b: BuildingListItem) {
    this.selectedBuilding.set(b);
    this.router.navigate(['/app/buildings', b.Id], { replaceUrl: true });
    this.spacePage.set(1);
    this.reload();
  }

  backToList() {
    this.selectedBuilding.set(null);
    this.router.navigate(['/app/buildings'], { replaceUrl: true });
    this.reload();
  }

  search(text: string) {
    this.searchText = text;
    this.page.set(1);
    this.reload();
  }

  setPage(p: number) { this.page.set(p); this.reload(); }
  setSpacePage(p: number) { this.spacePage.set(p); this.reload(); }
  filterSpaceStatus(status: string) { this.spaceStatus.set(status); this.spacePage.set(1); this.reload(); }

  getStatusClass(status: string): string {
    const map: Record<string, string> = { occupied: 'status-success', available: 'status-available', active: 'status-success', inactive: 'status-muted', reserved: 'status-warning', maintenance: 'status-error', renovation: 'status-warning' };
    return map[status] || '';
  }

  exportCsv() {
    this.api.exportCsv('buildings').subscribe(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'buildings.csv'; a.click();
      URL.revokeObjectURL(url);
    });
  }
}

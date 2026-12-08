import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { API_BASE_URL } from '../api/api.config';

export interface ScopeBuilding { Id: string; Name: string; }

const STORAGE_KEY = 'facilio.scope.building';

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/**
 * The building chosen in the top bar. Screens subscribe to `changes` and keep
 * their own building filter in step, so one choice scopes every page that
 * supports a building filter (bug B-010).
 */
@Injectable({ providedIn: 'root' })
export class BuildingScope {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);

  readonly buildings = signal<ScopeBuilding[]>([]);
  readonly available = signal(false);
  readonly selectedId = signal<string | null>(readStored());
  readonly selectedName = computed(() => {
    const id = this.selectedId();
    if (!id) return 'All buildings';
    return this.buildings().find(b => b.Id === id)?.Name ?? 'All buildings';
  });
  /** Emits the new scope after the user picks a building (null = all). */
  readonly changes = new Subject<string | null>();

  private requested = false;

  /** Loads the building list once; a failed load keeps the picker on "All buildings". */
  load(): void {
    if (this.requested) return;
    this.requested = true;
    // /buildings answers for anyone who may see buildings or a dashboard, so Viewers
    // get the picker too (B-041); work order options would refuse them.
    this.http.get<{ Items?: { Id: string; Name: string }[] }>(`${this.base}/buildings`, { params: { page_size: 50 } }).subscribe({
      next: page => {
        const buildings: ScopeBuilding[] = (page?.Items ?? []).map(b => ({ Id: b.Id, Name: b.Name }));
        this.buildings.set(buildings);
        this.available.set(buildings.length > 0);
        // A stored building that no longer exists (archived) falls back to all.
        const id = this.selectedId();
        if (id && !buildings.some(b => b.Id === id)) this.set(null);
      },
      error: () => {
        this.available.set(false);
        this.requested = false;
      }
    });
  }

  set(id: string | null): void {
    const value = id || null;
    this.selectedId.set(value);
    try {
      if (value) localStorage.setItem(STORAGE_KEY, value);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable (private mode) */
    }
    this.changes.next(value);
  }
}

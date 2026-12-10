import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, switchMap, catchError, of } from 'rxjs';
import { SettingsApi, SpaceConfig } from '../settings.api';
import { BuildingScope } from '../../../core/scope/building-scope.service';
import { formatInr } from '../../../core/format/format';

@Component({
  selector: 'app-spaces-config',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './spaces-config.component.html',
  styleUrl: './spaces-config.component.scss'
})
export class SpacesConfigComponent {
  private readonly api = inject(SettingsApi);
  private readonly scope = inject(BuildingScope);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  configs = signal<SpaceConfig[]>([]);
  loading = signal(true);
  error = signal('');
  saving = signal(false);
  saveMsg = signal('');

  fmtInr = formatInr;
  buildings = this.scope.buildings;

  ngOnInit(): void {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        const bid = this.scope.selectedId();
        return this.api.spaceConfigs(bid || undefined).pipe(
          catchError(() => { this.error.set('Failed to load space configs'); return of([] as SpaceConfig[]); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(data => {
      this.configs.set(data);
      this.loading.set(false);
    });

    this.scope.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reload$.next());
    this.reload$.next();
  }

  save(config: SpaceConfig): void {
    this.saving.set(true);
    this.saveMsg.set('');
    this.api.saveSpaceConfig({ DefaultRatePerSqft: config.DefaultRatePerSqft }, config.Id).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => { this.saving.set(false); this.saveMsg.set('Saved'); setTimeout(() => this.saveMsg.set(''), 2000); },
      error: () => { this.saving.set(false); this.saveMsg.set('Save failed'); }
    });
  }

  retry(): void { this.reload$.next(); }
}

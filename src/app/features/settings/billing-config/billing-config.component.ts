import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, switchMap, catchError, of } from 'rxjs';
import { SettingsApi, BillingConfig } from '../settings.api';
import { BuildingScope } from '../../../core/scope/building-scope.service';

const CYCLE_OPTIONS = ['Monthly', 'Quarterly', 'Annually'];

@Component({
  selector: 'app-billing-config',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './billing-config.component.html',
  styleUrl: './billing-config.component.scss'
})
export class BillingConfigComponent {
  private readonly api = inject(SettingsApi);
  private readonly scope = inject(BuildingScope);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  configs = signal<BillingConfig[]>([]);
  selected = signal<BillingConfig | null>(null);
  loading = signal(true);
  error = signal('');
  saving = signal(false);
  saveMsg = signal('');

  cycleOptions = CYCLE_OPTIONS;

  ngOnInit(): void {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        const bid = this.scope.selectedId();
        return this.api.billingConfigs(bid || undefined).pipe(
          catchError(() => { this.error.set('Failed to load billing config'); return of([] as BillingConfig[]); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(data => {
      this.configs.set(data);
      this.selected.set(data.length > 0 ? { ...data[0] } : null);
      this.loading.set(false);
    });

    this.scope.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reload$.next());
    this.reload$.next();
  }

  selectConfig(c: BillingConfig): void {
    this.selected.set({ ...c });
  }

  save(): void {
    const s = this.selected();
    if (!s) return;
    this.saving.set(true);
    this.saveMsg.set('');
    this.api.saveBillingConfig(s.Id, {
      BillingCycle: s.BillingCycle,
      InvoicePrefix: s.InvoicePrefix,
      PaymentDueDays: s.PaymentDueDays,
      LateFeePct: s.LateFeePct,
      GstPct: s.GstPct,
      AutoReminders: s.AutoReminders,
      RemindBeforeDays: s.RemindBeforeDays,
      BillingDay: s.BillingDay,
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => { this.saving.set(false); this.saveMsg.set('Saved'); this.reload$.next(); setTimeout(() => this.saveMsg.set(''), 2000); },
      error: () => { this.saving.set(false); this.saveMsg.set('Save failed'); }
    });
  }

  cancel(): void {
    const c = this.configs().find(x => x.Id === this.selected()?.Id);
    if (c) this.selected.set({ ...c });
  }

  retry(): void { this.reload$.next(); }
}

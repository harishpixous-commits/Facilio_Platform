import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, switchMap, catchError, of } from 'rxjs';
import { SettingsApi, ApprovalRule } from '../settings.api';
import { formatInr } from '../../../core/format/format';

@Component({
  selector: 'app-approval',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './approval.component.html',
  styleUrl: './approval.component.scss'
})
export class ApprovalComponent {
  private readonly api = inject(SettingsApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload$ = new Subject<void>();

  rules = signal<ApprovalRule[]>([]);
  loading = signal(true);
  error = signal('');
  saving = signal<string | null>(null);

  fmtInr = formatInr;

  ngOnInit(): void {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return this.api.approvalRules().pipe(
          catchError(err => { this.error.set('Failed to load approval rules'); return of([] as ApprovalRule[]); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(data => {
      this.rules.set(data);
      this.loading.set(false);
    });
    this.reload$.next();
  }

  toggleRule(rule: ApprovalRule): void {
    this.saving.set(rule.Id);
    this.api.saveApprovalRule({ Active: !rule.Active }, rule.Id).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => { this.saving.set(null); this.reload$.next(); },
      error: () => { this.saving.set(null); }
    });
  }

  saveThreshold(rule: ApprovalRule, value: number): void {
    if (value === rule.Threshold) return;
    this.saving.set(rule.Id);
    this.api.saveApprovalRule({ Threshold: value }, rule.Id).pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => { this.saving.set(null); this.reload$.next(); },
      error: () => { this.saving.set(null); }
    });
  }

  retry(): void { this.reload$.next(); }
}

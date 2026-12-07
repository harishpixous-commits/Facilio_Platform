import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { catchError, finalize, of, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../core/api/api.config';
import { formatDate } from '../../core/format/format';
import { InspectionsApi, InspectionFinding, InspectionRunDetail } from './inspections.api';

@Component({
  selector: 'app-inspection-detail',
  standalone: true,
  imports: [RouterModule, FormsModule],
  template: `
    <div class="page">
      <a routerLink="/app/inspections" class="back">← Inspections</a>
      @if (loading()) { <p>Loading…</p> }
      @if (error()) { <p class="err">{{ error() }}</p> }
      @if (run()) {
        <h1>{{ run()!.Summary.Title }}</h1>
        <p class="meta">{{ run()!.Summary.Status }} · {{ run()!.Summary.BuildingName }} · {{ fmtDate(run()!.Summary.ScheduledFor) }}</p>
        <p>{{ run()!.Notes }}</p>
        <div class="findings">
          @for (f of run()!.Findings; track f.Id) {
            <div class="finding" [class.fail]="f.Result === 'fail'">
              <strong>{{ f.ItemTitle }}</strong> — {{ f.Result }}
              @if (f.Remark) { <span class="remark">{{ f.Remark }}</span> }
              @if (f.WorkOrderNo) { <span class="wo">WO: {{ f.WorkOrderNo }}</span> }
            </div>
          }
        </div>
        <div class="actions">
          @for (a of run()!.Actions; track a) {
            <button (click)="act(a)">{{ a }}</button>
          }
        </div>
        @if (run()!.Actions.includes('complete')) {
          <div class="complete">
            <h3>Complete inspection</h3>
            <textarea [(ngModel)]="notes" placeholder="Notes"></textarea>
            <button (click)="complete()" [disabled]="saving()">Complete</button>
          </div>
        }
      }
    </div>
  `,
  styles: [`.page{padding:24px}.back{display:inline-block;margin-bottom:12px}.meta{color:#6b7280}.err{color:#dc2626}.finding{padding:8px;border:1px solid #e5e7eb;border-radius:8px;margin:6px 0}.finding.fail{border-color:#dc2626;background:#fef2f2}.remark{display:block;font-size:12px;color:#6b7280}.wo{display:block;font-size:12px;color:#0e3aab}.actions button{margin-right:8px}.complete textarea{width:100%;min-height:80px;margin:8px 0}`]
})
export class InspectionDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(InspectionsApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly error = signal('');
  readonly run = signal<InspectionRunDetail | null>(null);
  readonly saving = signal(false);
  readonly notes = signal('');

  readonly fmtDate = formatDate;

  constructor() {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.api.getRun(id).pipe(
      tap(r => this.run.set(r)),
      catchError(err => { this.error.set(apiErrorMessage(err, 'Could not load inspection.')); return of(null); }),
      finalize(() => this.loading.set(false)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe();
  }

  act(verb: string): void {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.api.act(id, verb, {}).subscribe({
      next: r => this.run.set(r),
      error: err => this.error.set(apiErrorMessage(err, 'Action failed.'))
    });
  }

  complete(): void {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.saving.set(true);
    this.api.act(id, 'complete', { Notes: this.notes() }).subscribe({
      next: r => { this.run.set(r); this.saving.set(false); },
      error: err => { this.error.set(apiErrorMessage(err, 'Could not complete.')); this.saving.set(false); }
    });
  }
}
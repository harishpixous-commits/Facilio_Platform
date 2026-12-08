import { Component, DestroyRef, computed, inject, input, signal, effect } from '@angular/core';
import { LowerCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, timer } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { formatDate, formatDateTime, formatInr, minutesLabel, relativeTime, titleCase } from '../../../core/format/format';
import {
  ACTION_LABELS, SLA_LABELS, SOURCES, STATUS_LABELS, STATUS_TONE, WorkOrderAction, WorkOrderActionBody,
  WorkOrderDetail, WorkOrderOptions, WorkOrdersApi
} from '../work-orders.api';
import { WorkOrderPartsComponent } from '../../inventory/work-order-parts.component';

type Dialog = WorkOrderAction | null;

/** One work order, live from GET /api/v1/work-orders/{id}; every change goes back to the API. */
@Component({
  selector: 'app-maintenance-detail',
  standalone: true,
  imports: [FormsModule, RouterModule, LowerCasePipe, WorkOrderPartsComponent],
  templateUrl: './maintenance-detail.component.html',
  styleUrl: './maintenance-detail.component.scss'
})
export class MaintenanceDetailComponent {
  /** Route parameter :id (component input binding). */
  readonly id = input.required<string>();

  private readonly api = inject(WorkOrdersApi);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  readonly session = inject(SessionService);

  readonly statusLabels = STATUS_LABELS;
  readonly statusTone = STATUS_TONE;
  readonly slaLabels = SLA_LABELS;
  readonly actionLabels = ACTION_LABELS;
  readonly fmtDate = formatDate;
  readonly fmtDateTime = formatDateTime;
  readonly inr = formatInr;
  readonly relative = relativeTime;
  readonly minutes = minutesLabel;
  readonly titleCase = titleCase;

  readonly detail = signal<WorkOrderDetail | null>(null);
  readonly options = signal<WorkOrderOptions | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);
  readonly actionError = signal('');
  readonly dialog = signal<Dialog>(null);
  readonly justCreated = signal(this.route.snapshot.queryParamMap.has('created'));

  actionForm: WorkOrderActionBody = {};
  comment = '';
  newStep = '';
  newStepRequired = false;
  labourMinutes: number | null = null;
  labourRate: number | null = null;
  labourNote = '';

  readonly canEdit = computed(() => this.session.can('maintenance.edit'));
  readonly summary = computed(() => this.detail()?.Summary ?? null);
  readonly sourceLabel = computed(() => SOURCES.find(s => s.value === this.summary()?.Source)?.label ?? titleCase(this.summary()?.Source));
  readonly checklistDone = computed(() => (this.detail()?.Checklist ?? []).filter(c => c.Done).length);
  readonly runningTimer = computed(() => (this.detail()?.Labour ?? []).find(l => !l.EndedAt && l.UserId === this.session.profile()?.Id) ?? null);
  readonly totalMinutes = computed(() => (this.detail()?.Labour ?? []).reduce((sum, l) => sum + l.Minutes, 0));
  readonly primaryActions = computed(() => (this.detail()?.Actions ?? []).filter(a => a !== 'cancel'));

  constructor() {
    effect(() => { const id = this.id(); this.load(id); });
    this.api.options().pipe(takeUntilDestroyed()).subscribe({ next: o => this.options.set(o), error: () => this.options.set(null) });
    // Keep the screen current while several people work on the same order.
    timer(30_000, 30_000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (document.visibilityState === 'visible' && !this.busy() && !this.dialog()) this.load(this.id(), true);
    });
  }

  load(id: string, quiet = false): void {
    if (!quiet) { this.loading.set(true); this.error.set(''); }
    this.api.get(id).subscribe({
      next: detail => { this.detail.set(detail); this.loading.set(false); },
      error: error => {
        this.loading.set(false);
        if (!quiet) this.error.set(error?.status === 404 ? 'This work order does not exist or was deleted.' : apiErrorMessage(error, 'Could not load the work order.'));
      }
    });
  }

  openDialog(action: WorkOrderAction): void {
    const s = this.summary();
    this.actionError.set('');
    this.actionForm = action === 'assign'
      ? { AssignedTo: s?.AssignedTo ?? '', TeamId: s?.TeamId ?? '', VendorId: s?.VendorId ?? '', DueDate: s?.DueDate?.slice(0, 10) ?? '' }
      : action === 'complete' ? { ActualCost: this.detail()?.ActualCost ?? null }
      : action === 'verify' ? { Rating: 5 } : {};
    // Start and resume need no input: do them straight away.
    if (action === 'start' || action === 'resume' || action === 'reopen') { this.run(action); return; }
    this.dialog.set(action);
  }

  closeDialog(): void { this.dialog.set(null); this.actionError.set(''); }

  run(action: WorkOrderAction): void {
    const blank = (v: string | null | undefined) => (v && String(v).trim() ? String(v).trim() : null);
    const f = this.actionForm;
    const body: WorkOrderActionBody = {
      Note: blank(f.Note), Reason: blank(f.Reason), AssignedTo: blank(f.AssignedTo), TeamId: blank(f.TeamId),
      VendorId: blank(f.VendorId), DueDate: blank(f.DueDate), ActualCost: f.ActualCost ?? null, Rating: f.Rating ?? null
    };
    if (action === 'assign' && !body.AssignedTo && !body.TeamId && !body.VendorId) { this.actionError.set('Choose a person, team or vendor.'); return; }
    if ((action === 'hold' || action === 'cancel') && !body.Reason) { this.actionError.set('Please give a reason.'); return; }
    this.mutate(this.api.act(this.id(), action, body), () => {
      this.dialog.set(null);
      const status = this.summary()?.Status;
      this.notice.set(action === 'complete' && status === 'awaiting_approval'
        ? 'The cost is above the approval limit, so it was sent for approval.'
        : `${ACTION_LABELS[action]}: done.`);
    });
  }

  addComment(): void {
    const note = this.comment.trim();
    if (!note) return;
    this.mutate(this.api.comment(this.id(), note), () => (this.comment = ''));
  }

  addStep(): void {
    const title = this.newStep.trim();
    if (!title) return;
    this.mutate(this.api.addChecklistItem(this.id(), title, this.newStepRequired), () => { this.newStep = ''; this.newStepRequired = false; });
  }

  toggleStep(itemId: string, done: boolean): void { this.mutate(this.api.toggleChecklistItem(this.id(), itemId, done)); }

  removeStep(itemId: string): void { this.mutate(this.api.removeChecklistItem(this.id(), itemId)); }

  startTimer(): void { this.mutate(this.api.addLabour(this.id(), { HourlyRate: this.labourRate ?? 0, Note: this.labourNote.trim() || null })); }

  stopTimer(entryId: string): void { this.mutate(this.api.stopLabour(this.id(), entryId)); }

  logTime(): void {
    if (!this.labourMinutes || this.labourMinutes <= 0) { this.actionError.set('Enter the minutes worked.'); return; }
    this.mutate(this.api.addLabour(this.id(), { Minutes: this.labourMinutes, HourlyRate: this.labourRate ?? 0, Note: this.labourNote.trim() || null }),
      () => { this.labourMinutes = null; this.labourNote = ''; });
  }

  private mutate(call: Observable<WorkOrderDetail>, done?: () => void): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    this.notice.set('');
    call.subscribe({
      next: detail => { this.detail.set(detail); this.busy.set(false); this.justCreated.set(false); done?.(); },
      error: error => { this.busy.set(false); this.actionError.set(apiErrorMessage(error, 'That did not work. Try again.')); }
    });
  }

  assigneeText(): string {
    const s = this.summary();
    if (!s) return '';
    return [s.AssigneeName, s.TeamName && `Team: ${s.TeamName}`, s.VendorName && `Vendor: ${s.VendorName}`].filter(Boolean).join(' · ') || 'Unassigned';
  }

  toneOf(status: string | null): string {
    return (status && STATUS_TONE[status as keyof typeof STATUS_TONE]) || 'muted';
  }

  labelOf(status: string | null): string {
    return (status && STATUS_LABELS[status as keyof typeof STATUS_LABELS]) || 'Update';
  }

  stars(n: number): number[] { return Array.from({ length: n }, (_, i) => i + 1); }

  /** "45 min", "3 h 10 min", "2 days 4 h" (matches WorkOrderService.HeldText). */
  heldText(minutes: number): string {
    if (minutes < 60) return `${minutes} min`;
    if (minutes < 1440) return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`;
    const days = Math.floor(minutes / 1440), hours = Math.floor((minutes % 1440) / 60);
    return `${days} day${days === 1 ? '' : 's'}${hours ? ` ${hours} h` : ''}`;
  }
}

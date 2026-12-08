import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, NgZone, computed, inject, signal } from '@angular/core';
import { Subject, firstValueFrom } from 'rxjs';
import { apiErrorMessage } from '../api/api.config';
import { SessionService } from '../auth/session.service';
import type { InspectionRunListItem } from '../../features/inspections/inspections.api';
import { WorkOrderListItem, WorkOrdersApi } from '../../features/maintenance/work-orders.api';

/** A step tapped while offline, replayed when the connection returns. */
export interface QueuedStep {
  Id: string;
  WorkOrderId: string;
  TaskNo: string;
  Action: 'start' | 'resume' | 'complete';
  QueuedAt: string;
}

export interface WorkSnapshot { SavedAt: string; Orders: WorkOrderListItem[]; Inspections: InspectionRunListItem[]; }

const SNAPSHOT = 'facilio.mywork.';
const QUEUE = 'facilio.mywork.queue.';

function read<T>(key: string): T | null {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : null; } catch { return null; }
}
function write(key: string, value: unknown): void {
  try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
}

/**
 * My work without signal (owner question 16): the last list loaded is kept on the
 * device per user, and Start, Resume and Complete tapped while offline are queued
 * and sent in order when the connection returns. Nothing is cached for anyone
 * else, and the copy is removed when the person signs out.
 */
@Injectable({ providedIn: 'root' })
export class OfflineWorkService {
  private readonly session = inject(SessionService);
  private readonly api = inject(WorkOrdersApi);
  private readonly zone = inject(NgZone);

  readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  private readonly queueState = signal<QueuedStep[]>([]);
  readonly queue = this.queueState.asReadonly();
  readonly pending = computed(() => this.queueState().length);
  readonly syncing = signal(false);
  /** Emits a summary after a sync: what was sent and what the server refused. */
  readonly synced = new Subject<{ sent: string[]; refused: string[] }>();

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', () => this.zone.run(() => { this.online.set(true); void this.flush(); }));
    window.addEventListener('offline', () => this.zone.run(() => this.online.set(false)));
    this.queueState.set(this.userId() ? read<QueuedStep[]>(QUEUE + this.userId()) ?? [] : []);
  }

  private userId(): string | null { return this.session.profile()?.Id ?? null; }

  /** Call after sign-in: loads this person's queue and sends it if online. */
  attach(): void {
    const id = this.userId();
    this.queueState.set(id ? read<QueuedStep[]>(QUEUE + id) ?? [] : []);
    if (this.online()) void this.flush();
  }

  save(orders: WorkOrderListItem[], inspections: InspectionRunListItem[]): void {
    const id = this.userId();
    if (id) write(SNAPSHOT + id, { SavedAt: new Date().toISOString(), Orders: orders, Inspections: inspections } satisfies WorkSnapshot);
  }

  snapshot(): WorkSnapshot | null {
    const id = this.userId();
    return id ? read<WorkSnapshot>(SNAPSHOT + id) : null;
  }

  /** Removes this person's offline copy (sign-out). The queue stays so nothing tapped is lost. */
  forget(userId: string | null | undefined): void {
    if (userId) write(SNAPSHOT + userId, null);
  }

  enqueue(w: WorkOrderListItem, action: QueuedStep['Action']): void {
    const id = this.userId();
    if (!id) return;
    const next = [...this.queueState().filter(q => !(q.WorkOrderId === w.Id && q.Action === action)),
      { Id: crypto.randomUUID(), WorkOrderId: w.Id, TaskNo: w.TaskNo, Action: action, QueuedAt: new Date().toISOString() }];
    this.queueState.set(next);
    write(QUEUE + id, next);
  }

  queuedFor(workOrderId: string): QueuedStep | undefined {
    return this.queueState().find(q => q.WorkOrderId === workOrderId);
  }

  /**
   * Is this error "no connection" rather than an answer from the server? Without the
   * service worker that is status 0; with it, the worker answers 504 when the network
   * cannot be reached. A real gateway timeout is also worth keeping and retrying.
   */
  static isOffline(error: unknown): boolean {
    return error instanceof HttpErrorResponse && (error.status === 0 || error.status === 504);
  }

  /**
   * Sends queued steps in the order they were tapped. A step the server refuses
   * (for example Complete with a required checklist item open) is dropped and
   * reported; if the connection drops again the rest stay queued.
   */
  async flush(): Promise<void> {
    const id = this.userId();
    if (!id || this.syncing() || this.queueState().length === 0) return;
    this.syncing.set(true);
    const sent: string[] = []; const refused: string[] = [];
    try {
      for (const step of [...this.queueState()]) {
        try {
          await firstValueFrom(this.api.act(step.WorkOrderId, step.Action));
          sent.push(`${step.TaskNo} ${step.Action === 'complete' ? 'completed' : step.Action === 'start' ? 'started' : 'resumed'}`);
        } catch (error) {
          if (OfflineWorkService.isOffline(error)) { this.online.set(false); break; }
          refused.push(`${step.TaskNo}: ${apiErrorMessage(error, 'not accepted')}`);
        }
        const rest = this.queueState().filter(q => q.Id !== step.Id);
        this.queueState.set(rest);
        write(QUEUE + id, rest);
      }
    } finally {
      this.syncing.set(false);
    }
    if (sent.length || refused.length) this.synced.next({ sent, refused });
  }
}

import { Component, ElementRef, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { forkJoin, of, catchError } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate } from '../../core/format/format';
import { InspectionRunListItem, InspectionsApi } from '../inspections/inspections.api';
import { SLA_LABELS, STATUS_LABELS, WorkOrderListItem, WorkOrdersApi } from '../maintenance/work-orders.api';

interface Group { key: string; title: string; items: WorkOrderListItem[]; tone: string; }

/** Minimal type for the browser's BarcodeDetector (Chrome on Android and desktop). */
interface Detector { detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>; }
declare const BarcodeDetector: { new (options: { formats: string[] }): Detector } | undefined;

/**
 * "My work": the technician's home on a phone. Work orders given to me or my
 * team, grouped by when they are due; inspections assigned to me; one-tap
 * start; and a scanner for asset QR labels.
 */
@Component({
  selector: 'app-my-work',
  standalone: true,
  imports: [FormsModule, RouterModule],
  template: `
    <div class="page">
      <div class="hello">
        <div>
          <h1>{{ greeting() }}{{ firstName() ? ', ' + firstName() : '' }}</h1>
          <p class="page-subtitle">{{ todayLabel }}</p>
        </div>
        <button type="button" class="btn-primary scan-btn" (click)="openScanner()"><i class="pi pi-qrcode"></i> Scan asset</button>
      </div>

      @if (error()) { <div class="notice error" role="alert"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status"><i class="pi pi-check-circle"></i> {{ notice() }}</div> }

      <div class="chips" role="list">
        <a role="listitem" class="chip" [class.alert]="overdue().length" href="#overdue" (click)="jump($event, 'overdue')"><strong>{{ overdue().length }}</strong> overdue</a>
        <a role="listitem" class="chip" href="#today" (click)="jump($event, 'today')"><strong>{{ today().length }}</strong> today</a>
        <a role="listitem" class="chip" href="#upcoming" (click)="jump($event, 'upcoming')"><strong>{{ upcoming().length }}</strong> coming up</a>
        <a role="listitem" class="chip" href="#inspections" (click)="jump($event, 'inspections')"><strong>{{ inspections().length }}</strong> inspection{{ inspections().length === 1 ? '' : 's' }}</a>
      </div>

      @if (loading()) {
        <div class="card"><div class="row-skeleton"></div><div class="row-skeleton"></div></div>
      } @else if (!total()) {
        <div class="card empty-state"><i class="pi pi-check-circle"></i><div class="empty-title">Nothing assigned to you</div>
          <div class="empty-text">New work orders and inspections given to you or your team appear here.</div></div>
      } @else {
        @for (g of groups(); track g.key) {
          @if (g.items.length) {
            <section class="group" [id]="g.key">
              <h2>{{ g.title }} <span class="count">{{ g.items.length }}</span></h2>
              @for (w of g.items; track w.Id) {
                <article class="job card" [class]="'job card edge-' + g.tone">
                  <a class="job-main" [routerLink]="['/app/maintenance', w.Id]">
                    <div class="job-top"><span class="no">{{ w.TaskNo }}</span><span class="pill" [class]="'tone-' + prioTone(w.Priority)">{{ w.Priority }}</span>
                      @if (w.SlaState === 'at_risk' || w.SlaState === 'breached') { <span class="pill" [class]="w.SlaState === 'breached' ? 'tone-error' : 'tone-warning'">SLA {{ sla[w.SlaState] }}</span> }</div>
                    <div class="job-title">{{ w.Title }}</div>
                    <div class="job-where"><i class="pi pi-map-marker"></i> {{ w.BuildingName }}{{ w.AssetName ? ' · ' + w.AssetName : '' }}{{ w.LocationText ? ' · ' + w.LocationText : '' }}</div>
                    <div class="job-meta">{{ status[w.Status] }}{{ w.DueDate ? ' · due ' + fmtDate(w.DueDate) : '' }}{{ w.TeamName && !w.AssigneeName ? ' · team ' + w.TeamName : '' }}</div>
                  </a>
                  <div class="job-actions">
                    @if (canStart(w)) { <button type="button" class="btn-primary" [disabled]="busy() === w.Id" (click)="start(w)">{{ busy() === w.Id ? 'Starting…' : 'Start' }}</button> }
                    @else if (w.Status === 'on_hold') { <button type="button" class="btn-outline" [disabled]="busy() === w.Id" (click)="resume(w)">Resume</button> }
                    <a class="btn-outline" [routerLink]="['/app/maintenance', w.Id]">Open</a>
                  </div>
                </article>
              }
            </section>
          }
        }
        @if (inspections().length) {
          <section class="group" id="inspections">
            <h2>Inspections <span class="count">{{ inspections().length }}</span></h2>
            @for (r of inspections(); track r.Id) {
              <a class="job card edge-info insp" [routerLink]="['/app/inspections', r.Id]">
                <div class="job-top"><span class="no">{{ r.TemplateName ?? 'Checklist' }}</span>@if (r.Overdue) { <span class="pill tone-error">Overdue</span> }</div>
                <div class="job-title">{{ r.Title }}</div>
                <div class="job-where"><i class="pi pi-map-marker"></i> {{ r.BuildingName }}{{ r.AssetName ? ' · ' + r.AssetName : '' }}</div>
                <div class="job-meta">{{ r.FindingsTotal - r.PendingCount }} of {{ r.FindingsTotal }} checked{{ r.ScheduledFor ? ' · ' + fmtDate(r.ScheduledFor) : '' }}</div>
              </a>
            }
          </section>
        }
      }
    </div>

    @if (scanning()) {
      <div class="dialog-backdrop" (click)="closeScanner()"></div>
      <div class="dialog scanner" role="dialog" aria-modal="true" aria-label="Scan an asset QR label">
        <h3>Scan an asset label</h3>
        @if (cameraOk()) {
          <video #video playsinline muted aria-label="Camera"></video>
          <p class="hint">Point the camera at the QR code on the asset.</p>
        } @else {
          <p class="hint">{{ cameraMessage() }}</p>
        }
        <form (ngSubmit)="findCode()" class="code-form">
          <label>Or type the asset code <input name="code" class="input" placeholder="AST-1021" autocomplete="off" [(ngModel)]="code" /></label>
          <button type="submit" class="btn-outline" [disabled]="!code.trim()">Find</button>
        </form>
        <div class="dialog-actions"><button type="button" class="btn-outline" (click)="closeScanner()">Close</button></div>
      </div>
    }
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @use "scss/mixins" as m;
    @include c.blocks;
    .hello { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 14px; h1 { margin: 0; } }
    .scan-btn { white-space: nowrap; }
    .chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
    .chip { border: 1px solid t.$color-border; background: #fff; border-radius: 20px; padding: 8px 14px; font-size: 13px; color: t.$color-text-body; text-decoration: none;
      strong { color: t.$color-text-strong; margin-right: 2px; } &.alert { border-color: t.$color-error; color: t.$color-error; strong { color: t.$color-error; } } }
    .group { margin-bottom: 22px; h2 { font-size: 15px; margin: 0 0 10px; display: flex; gap: 8px; align-items: center; } }
    .count { font-size: 12px; background: t.$color-border-soft; color: t.$color-text-muted; border-radius: 10px; padding: 1px 8px; }
    .job { display: flex; gap: 12px; align-items: center; justify-content: space-between; padding: 14px 16px; margin-bottom: 10px; border-left: 4px solid t.$color-border;
      &.edge-error { border-left-color: t.$color-error; } &.edge-warning { border-left-color: t.$color-warning; } &.edge-info { border-left-color: t.$color-primary; } &.edge-muted { border-left-color: t.$color-inactive; }
      @include m.mobile { flex-direction: column; align-items: stretch; } }
    .insp { flex-direction: column; align-items: flex-start; text-decoration: none; color: inherit; }
    .job-main { flex: 1; min-width: 0; text-decoration: none; color: inherit; display: flex; flex-direction: column; gap: 4px; }
    .job-top { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; .pill { text-transform: capitalize; } }
    .no { font-size: 12px; font-weight: 700; color: t.$color-text-muted; }
    .job-title { font-size: 15px; font-weight: 600; color: t.$color-text-strong; }
    .job-where, .job-meta { font-size: 13px; color: t.$color-text-muted; }
    .job-actions { display: flex; gap: 8px; flex: none; a, button { text-align: center; text-decoration: none; min-height: 40px; }
      @include m.mobile { > * { flex: 1; } } }
    .scanner video { width: 100%; border-radius: 10px; background: #000; aspect-ratio: 1; object-fit: cover; }
    .code-form { display: flex; gap: 8px; align-items: flex-end; margin-top: 10px; label { flex: 1; font-size: 13px; font-weight: 600; .input { margin-top: 6px; } } }
  `]
})
export class MyWorkComponent implements OnDestroy {
  private readonly workOrders = inject(WorkOrdersApi);
  private readonly inspectionsApi = inject(InspectionsApi);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  readonly status = STATUS_LABELS;
  readonly sla = SLA_LABELS;
  readonly fmtDate = formatDate;
  readonly todayLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' });

  readonly orders = signal<WorkOrderListItem[]>([]);
  readonly inspections = signal<InspectionRunListItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly busy = signal<string | null>(null);
  readonly scanning = signal(false);
  readonly cameraOk = signal(false);
  readonly cameraMessage = signal('');
  readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  code = '';
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  readonly firstName = computed(() => this.session.displayName().split(' ')[0] ?? '');
  readonly greeting = computed(() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; });
  private readonly todayIso = new Date().toLocaleDateString('en-CA');
  readonly overdue = computed(() => this.orders().filter(w => w.Status !== 'on_hold' && (w.Overdue || (!!w.DueDate && w.DueDate.slice(0, 10) < this.todayIso))));
  readonly today = computed(() => this.orders().filter(w => w.Status !== 'on_hold' && !this.overdue().includes(w) && (!w.DueDate || w.DueDate.slice(0, 10) === this.todayIso || w.Status === 'in_progress')));
  readonly paused = computed(() => this.orders().filter(w => w.Status === 'on_hold'));
  readonly upcoming = computed(() => this.orders().filter(w => !this.overdue().includes(w) && !this.today().includes(w) && !this.paused().includes(w)));
  readonly groups = computed<Group[]>(() => [
    { key: 'overdue', title: 'Overdue', items: this.overdue(), tone: 'error' },
    { key: 'today', title: 'Today', items: this.today(), tone: 'warning' },
    { key: 'upcoming', title: 'Coming up', items: this.upcoming(), tone: 'info' },
    { key: 'paused', title: 'Paused', items: this.paused(), tone: 'muted' }
  ]);
  readonly total = computed(() => this.orders().length + this.inspections().length);

  constructor() { this.load(); }

  load(): void {
    const me = this.session.profile()?.Id;
    forkJoin({
      orders: this.workOrders.list({ status: 'active', mine: true, sort: 'due', pageSize: 100 }),
      inspections: this.inspectionsApi.runs({ status: 'scheduled,in_progress', inspectorId: me, pageSize: 50 }).pipe(catchError(() => of({ Items: [] as InspectionRunListItem[] })))
    }).subscribe({
      next: r => { this.orders.set(r.orders.Items); this.inspections.set(r.inspections.Items); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load your work.')); }
    });
  }

  prioTone(p: string): string { return p === 'critical' ? 'error' : p === 'high' ? 'warning' : p === 'medium' ? 'info' : 'muted'; }
  canStart(w: WorkOrderListItem): boolean { return ['open', 'assigned', 'scheduled', 'overdue', 'under_amc'].includes(w.Status) && this.session.can('maintenance.edit'); }

  start(w: WorkOrderListItem): void { this.step(w, 'start', `${w.TaskNo} started.`); }
  resume(w: WorkOrderListItem): void { this.step(w, 'resume', `${w.TaskNo} resumed.`); }
  private step(w: WorkOrderListItem, action: 'start' | 'resume', message: string): void {
    this.busy.set(w.Id); this.error.set(''); this.notice.set('');
    this.workOrders.act(w.Id, action).subscribe({
      next: () => { this.busy.set(null); this.notice.set(message); this.load(); },
      error: e => { this.busy.set(null); this.error.set(apiErrorMessage(e, 'That did not work.')); }
    });
  }

  jump(event: Event, key: string): void {
    event.preventDefault();
    document.getElementById(key)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // --------------------------------------------------------- QR scanner
  async openScanner(): Promise<void> {
    this.scanning.set(true); this.code = '';
    if (typeof BarcodeDetector === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.cameraOk.set(false);
      this.cameraMessage.set('This browser cannot read QR codes in the page. Scan the label with the phone camera app instead, or type the code below.');
      return;
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      this.cameraOk.set(true);
      setTimeout(() => this.startDetecting(), 0);
    } catch {
      this.cameraOk.set(false);
      this.cameraMessage.set('The camera is not available (permission refused or no camera). Type the asset code below.');
    }
  }

  private startDetecting(): void {
    const el = this.video()?.nativeElement;
    if (!el || !this.stream || typeof BarcodeDetector === 'undefined') return;
    el.srcObject = this.stream; void el.play();
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    this.timer = setInterval(async () => {
      try {
        const found = await detector.detect(el);
        const value = found[0]?.rawValue;
        if (value) this.handleScan(value);
      } catch { /* frame not ready */ }
    }, 400);
  }

  /** Asset labels hold {origin}/q/{token}; the scan page sends staff to the asset. */
  handleScan(value: string): void {
    const match = /\/q\/([0-9a-f]{24})/i.exec(value);
    this.closeScanner();
    if (match) void this.router.navigateByUrl(`/q/${match[1].toLowerCase()}`);
    else this.error.set('That QR code is not a Facilio asset label.');
  }

  findCode(): void {
    const code = this.code.trim();
    if (!code) return;
    this.closeScanner();
    void this.router.navigate(['/app/assets'], { queryParams: { search: code } });
  }

  closeScanner(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.scanning.set(false);
  }

  ngOnDestroy(): void { this.closeScanner(); }
}

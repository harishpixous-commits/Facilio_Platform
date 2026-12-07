import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { ACCEPT_IMAGES, FilesApi } from '../../core/files/files.api';
import { formatDate, formatDateTime } from '../../core/format/format';
import {
  FindingResult, InspectionFinding, InspectionFindingRequest, InspectionOptions, InspectionRunDetail, InspectionsApi, RESULT_LABELS, STATUS_LABELS, STATUS_TONE
} from './inspections.api';

interface Row { id: string; title: string; required: boolean; result: FindingResult; remark: string; photoId: string | null; photoUrl: string | null;
  workOrderId: string | null; workOrderNo: string | null; workOrderStatus: string | null; workOrderVisible: boolean; dirty: boolean; }

/**
 * One inspection, worked on site (phone-friendly): mark each item pass, fail
 * or not applicable, say what is wrong and add a photo; progress is saved as
 * you go. Completing raises a work order for every failed item.
 */
@Component({
  selector: 'app-inspection-detail',
  standalone: true,
  imports: [FormsModule, RouterModule],
  template: `
    <div class="page">
      <div class="breadcrumb"><a routerLink="/app/inspections">Inspections</a><i class="pi pi-angle-right"></i><span>{{ d()?.Summary?.Title ?? 'Inspection' }}</span></div>
      @if (error()) { <div class="notice error" role="alert"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div> }
      @if (notice()) { <div class="notice success" role="status"><i class="pi pi-check-circle"></i> {{ notice() }}</div> }

      @if (d(); as d) {
        <div class="page-header">
          <div>
            <h1>{{ d.Summary.Title }} <span class="pill" [class]="'tone-' + tone[d.Summary.Status]">{{ labels[d.Summary.Status] }}</span>@if (d.Summary.Overdue) { <span class="pill tone-error">Overdue</span> }</h1>
            <p class="page-subtitle">{{ d.Summary.BuildingName }}{{ d.Summary.AssetName ? ' · ' + d.Summary.AssetName : '' }}{{ d.Summary.LocationText ? ' · ' + d.Summary.LocationText : '' }}
              · {{ d.Summary.InspectorName ?? 'No inspector yet' }} · scheduled {{ fmtDate(d.Summary.ScheduledFor) }}</p>
          </div>
          <div class="header-actions">
            @if (canEdit()) {
              @if (has('cancel')) { <button type="button" class="btn-text-danger" (click)="cancelling.set(true)">Cancel inspection</button> }
              @if (has('reopen')) { <button type="button" class="btn-outline" [disabled]="busy()" (click)="act('reopen')">Reopen</button> }
              @if (has('start') && !dirtyCount()) { <button type="button" class="btn-outline" [disabled]="busy()" (click)="act('start')">Start</button> }
              @if (has('record') && dirtyCount()) { <button type="button" class="btn-outline" [disabled]="busy()" (click)="save()">Save progress ({{ dirtyCount() }})</button> }
              @if (has('complete')) { <button type="button" class="btn-primary" [disabled]="busy()" (click)="complete()">Complete{{ failCount() ? ' and raise ' + failCount() + ' work order' + (failCount() === 1 ? '' : 's') : '' }}</button> }
            }
          </div>
        </div>

        <div class="summary card">
          <div class="progress"><span [style.width.%]="progress()"></span></div>
          <div class="counts">
            <span><strong>{{ checked() }}</strong> of {{ rows().length }} checked</span>
            <span class="pass"><i class="pi pi-check"></i> {{ count('pass') }} pass</span>
            <span class="fail"><i class="pi pi-times"></i> {{ count('fail') }} fail</span>
            <span class="muted">{{ count('na') }} n/a</span>
            @if (requiredLeft()) { <span class="warn">{{ requiredLeft() }} required item{{ requiredLeft() === 1 ? '' : 's' }} left</span> }
          </div>
          @if (d.Notes) { <p class="notes">{{ d.Notes }}</p> }
        </div>

        <ol class="items">
          @for (r of rows(); track r.id) {
            <li class="item card" [class.is-fail]="r.result === 'fail'" [class.is-pass]="r.result === 'pass'">
              <div class="item-head">
                <div class="item-title">{{ r.title }} @if (r.required) { <span class="req-tag">Required</span> }</div>
                <div class="choices" role="radiogroup" [attr.aria-label]="'Result for ' + r.title">
                  @for (choice of choices; track choice) {
                    <button type="button" role="radio" [attr.aria-checked]="r.result === choice" class="choice" [class]="'choice c-' + choice + (r.result === choice ? ' on' : '')"
                      [disabled]="!editable() || (!!r.workOrderId && choice !== 'fail')" (click)="setResult(r, choice)">{{ resultLabels[choice] }}</button>
                  }
                </div>
              </div>
              @if (r.result === 'fail' || r.remark || r.photoUrl) {
                <div class="item-body">
                  @if (editable()) {
                    <textarea class="input" rows="2" maxlength="400" [attr.aria-label]="'What is wrong: ' + r.title" [placeholder]="r.result === 'fail' ? 'What is wrong? (needed for the work order)' : 'Remark'"
                      [(ngModel)]="r.remark" (ngModelChange)="r.dirty = true; touch()"></textarea>
                  } @else if (r.remark) { <p class="remark">{{ r.remark }}</p> }
                  <div class="photo-row">
                    @if (r.photoUrl) { <a [href]="r.photoUrl" target="_blank" rel="noopener"><img [src]="r.photoUrl" alt="Photo for {{ r.title }}" /></a> }
                    @if (editable()) {
                      <label class="btn-outline small upload">{{ uploading() === r.id ? 'Uploading…' : (r.photoUrl ? 'Change photo' : 'Add photo') }}
                        <input type="file" [accept]="accept" capture="environment" (change)="upload(r, $event)" hidden /></label>
                    }
                    @if (r.workOrderId) {
                      @if (r.workOrderVisible) { <a class="wo-link" [routerLink]="['/app/maintenance', r.workOrderId]"><i class="pi pi-wrench"></i> {{ r.workOrderNo }} · {{ r.workOrderStatus }}</a> }
                      @else { <span class="wo-link plain"><i class="pi pi-wrench"></i> {{ r.workOrderNo }} raised · waiting to be assigned</span> }
                    }
                  </div>
                </div>
              }
            </li>
          }
        </ol>

        @if (editable()) {
          <form class="card add-item" (ngSubmit)="addItem()">
            <input name="newItem" class="input" maxlength="240" placeholder="Found something not on the list? Add it here" aria-label="Extra item" [(ngModel)]="newItem" />
            <button type="submit" class="btn-outline" [disabled]="!newItem.trim() || busy()">Add as failed</button>
          </form>
          <label class="notes-field">Notes for the record <textarea class="input" rows="2" maxlength="4000" [(ngModel)]="notes"></textarea></label>
        }
      } @else if (loading()) { <div class="card"><div class="row-skeleton"></div></div> }
    </div>

    @if (cancelling()) {
      <div class="dialog-backdrop" (click)="cancelling.set(false)"></div>
      <div class="dialog" role="dialog" aria-modal="true" aria-label="Cancel inspection">
        <h3>Cancel this inspection?</h3>
        <form (ngSubmit)="cancel()">
          <label>Why? <textarea name="why" class="input" rows="3" maxlength="400" [(ngModel)]="cancelReason"></textarea></label>
          <div class="dialog-actions">
            <button type="button" class="btn-outline" (click)="cancelling.set(false)">Back</button>
            <button type="submit" class="btn-primary" [disabled]="!cancelReason.trim() || busy()">Cancel inspection</button>
          </div>
        </form>
      </div>
    }
  `,
  styles: [`
    @use "scss/console" as c;
    @use "scss/tokens" as t;
    @use "scss/mixins" as m;
    @include c.blocks;
    .breadcrumb a { color: t.$color-primary; text-decoration: none; font-weight: 600; }
    h1 .pill { vertical-align: middle; margin-left: 8px; }
    .summary { display: flex; flex-direction: column; gap: 10px; }
    .progress { height: 8px; border-radius: 4px; background: t.$color-border; overflow: hidden; span { display: block; height: 100%; background: t.$color-primary; transition: width .2s; } }
    .counts { display: flex; gap: 16px; flex-wrap: wrap; font-size: 13.5px; color: t.$color-text-body; }
    .pass { color: t.$color-success; font-weight: 600; } .fail { color: t.$color-error; font-weight: 600; } .warn { color: t.$color-warning; font-weight: 600; } .muted { color: t.$color-text-muted; }
    .notes { margin: 0; font-size: 13px; white-space: pre-line; color: t.$color-text-muted; }
    .items { list-style: none; margin: 16px 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
    .item { padding: 14px 16px; border-left: 4px solid t.$color-border; &.is-pass { border-left-color: t.$color-success; } &.is-fail { border-left-color: t.$color-error; background: #fffafa; } }
    .item-head { display: flex; justify-content: space-between; gap: 12px; align-items: center; flex-wrap: wrap; }
    .item-title { font-weight: 600; font-size: 14px; color: t.$color-text-strong; flex: 1 1 260px; }
    .req-tag { font-size: 11px; font-weight: 600; color: t.$color-warning; background: #fdf6e3; border-radius: 10px; padding: 2px 8px; margin-left: 6px; }
    .choices { display: flex; gap: 6px; }
    .choice { min-width: 64px; min-height: 40px; padding: 0 12px; border-radius: 8px; border: 1px solid t.$color-border; background: #fff; font-weight: 600; font-size: 13px; cursor: pointer; color: t.$color-text-body;
      &:disabled { cursor: default; opacity: .6; }
      &.on.c-pass { background: t.$color-success; border-color: t.$color-success; color: #fff; }
      &.on.c-fail { background: t.$color-error; border-color: t.$color-error; color: #fff; }
      &.on.c-na { background: t.$color-text-muted; border-color: t.$color-text-muted; color: #fff; } }
    .choice.c-pending { display: none; }
    .item-body { margin-top: 10px; display: flex; flex-direction: column; gap: 8px; }
    .remark { margin: 0; font-size: 13px; color: t.$color-text-body; }
    .photo-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; img { width: 72px; height: 72px; object-fit: cover; border-radius: 8px; border: 1px solid t.$color-border; } }
    .upload { cursor: pointer; } .btn-outline.small { padding: 6px 12px; font-size: 12.5px; }
    .wo-link { color: t.$color-primary; font-weight: 600; text-decoration: none; font-size: 13px; &.plain { color: t.$color-text-muted; } }
    .add-item { display: flex; gap: 8px; > .input { flex: 1; min-width: 0; } @include m.mobile { flex-direction: column; } }
    .notes-field { display: block; margin-top: 14px; font-size: 13px; font-weight: 600; .input { margin-top: 6px; } }
    .dialog form { display: flex; flex-direction: column; gap: 12px; > label { display: block; font-size: 13px; font-weight: 600; .input { margin-top: 6px; } } }
    @include m.mobile { .choices { width: 100%; } .choice { flex: 1; } }
  `]
})
export class InspectionDetailComponent {
  readonly id = input.required<string>();
  private readonly api = inject(InspectionsApi);
  private readonly files = inject(FilesApi);
  private readonly session = inject(SessionService);
  readonly labels = STATUS_LABELS;
  readonly tone = STATUS_TONE;
  readonly resultLabels = RESULT_LABELS;
  readonly choices: FindingResult[] = ['pass', 'fail', 'na'];
  readonly accept = ACCEPT_IMAGES;
  readonly fmtDate = formatDate;
  readonly fmtDateTime = formatDateTime;

  readonly d = signal<InspectionRunDetail | null>(null);
  readonly rows = signal<Row[]>([]);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly uploading = signal<string | null>(null);
  readonly error = signal('');
  readonly notice = signal('');
  readonly cancelling = signal(false);
  private readonly version = signal(0);
  newItem = '';
  notes = '';
  cancelReason = '';

  readonly canEdit = computed(() => this.session.can('maintenance.edit'));
  readonly editable = computed(() => this.canEdit() && (this.d()?.Actions.includes('record') ?? false));
  readonly checked = computed(() => { this.version(); return this.rows().filter(r => r.result !== 'pending').length; });
  readonly progress = computed(() => this.rows().length ? Math.round(100 * this.checked() / this.rows().length) : 0);
  readonly requiredLeft = computed(() => { this.version(); return this.rows().filter(r => r.required && r.result === 'pending').length; });
  readonly failCount = computed(() => { this.version(); return this.rows().filter(r => r.result === 'fail' && !r.workOrderId).length; });
  readonly dirtyCount = computed(() => { this.version(); return this.rows().filter(r => r.dirty).length; });

  constructor() {
    effect(() => {
      const id = this.id();
      this.api.run(id).subscribe({
        next: d => { this.apply(d); this.loading.set(false); },
        error: e => { this.loading.set(false); this.error.set(e?.status === 404 ? 'This inspection does not exist or is not assigned to you.' : apiErrorMessage(e, 'Could not load the inspection.')); }
      });
    });
  }

  private apply(d: InspectionRunDetail): void {
    this.d.set(d);
    this.rows.set(d.Findings.map((f: InspectionFinding) => ({ id: f.Id, title: f.ItemTitle, required: f.Required, result: f.Result, remark: f.Remark ?? '',
      photoId: f.PhotoFileId, photoUrl: f.PhotoUrl, workOrderId: f.WorkOrderId, workOrderNo: f.WorkOrderNo, workOrderStatus: f.WorkOrderStatus, workOrderVisible: f.WorkOrderVisible !== false, dirty: false })));
    this.version.update(v => v + 1);
  }

  has(action: string): boolean { return this.d()?.Actions.includes(action) ?? false; }
  count(result: FindingResult): number { this.version(); return this.rows().filter(r => r.result === result).length; }
  touch(): void { this.version.update(v => v + 1); }

  setResult(r: Row, result: FindingResult): void {
    r.result = r.result === result ? 'pending' : result;
    r.dirty = true; this.touch();
    // Pass / N/A are saved straight away; a failure waits for its remark.
    if (r.result !== 'fail') this.save(true);
  }

  private changes(): InspectionFindingRequest[] {
    return this.rows().filter(r => r.dirty).map(r => ({ Id: r.id, Result: r.result, Remark: r.remark.trim() || null, PhotoFileId: r.photoId }));
  }

  save(quiet = false): void {
    const changes = this.changes();
    if (!changes.length) return;
    this.run(this.api.saveFindings(this.id(), changes), quiet ? '' : 'Progress saved.');
  }

  upload(r: Row, event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const problem = this.files.check(file, true);
    if (problem) { this.error.set(problem); return; }
    this.uploading.set(r.id);
    this.files.upload(file).subscribe({
      next: f => { r.photoId = f.Id; r.photoUrl = f.Url; r.dirty = true; this.uploading.set(null); this.save(true); },
      error: e => { this.uploading.set(null); this.error.set(apiErrorMessage(e, 'Could not upload the photo.')); }
    });
  }

  addItem(): void {
    const title = this.newItem.trim();
    if (!title) return;
    this.run(this.api.saveFindings(this.id(), [...this.changes(), { ItemTitle: title, Result: 'fail' }]), 'Item added as failed. Say what is wrong.', () => this.newItem = '');
  }

  complete(): void {
    const unexplained = this.rows().find(r => r.result === 'fail' && !r.remark.trim());
    if (unexplained) { this.error.set(`Say what is wrong with "${unexplained.title}".`); return; }
    if (this.requiredLeft()) { this.error.set(`Check the ${this.requiredLeft()} required item(s) left first.`); return; }
    const raising = this.failCount();
    this.busy.set(true); this.error.set(''); this.notice.set('');
    const finish = () => this.api.act(this.id(), 'complete', { Notes: this.notes.trim() || null }).subscribe({
      next: d => { this.busy.set(false); this.apply(d); this.notice.set(raising ? `Inspection completed. ${raising} work order${raising === 1 ? ' was' : 's were'} raised for the failed items.` : 'Inspection completed. Everything passed.'); },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not complete the inspection.')); }
    });
    const changes = this.changes();
    if (changes.length) this.api.saveFindings(this.id(), changes).subscribe({ next: d => { this.apply(d); finish(); }, error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not save the results.')); } });
    else finish();
  }

  act(verb: 'start' | 'reopen'): void { this.run(this.api.act(this.id(), verb), verb === 'start' ? 'Inspection started.' : 'Inspection reopened.'); }
  cancel(): void { this.run(this.api.act(this.id(), 'cancel', { Notes: this.cancelReason.trim() }), 'Inspection cancelled.', () => this.cancelling.set(false)); }

  private run(call: Observable<InspectionRunDetail>, message: string, done?: () => void): void {
    this.busy.set(true); this.error.set('');
    if (message) this.notice.set('');
    call.subscribe({
      next: d => {
        // Keep remarks still being typed on rows the server did not change.
        const typing = new Map(this.rows().filter(r => r.dirty && r.result === 'fail').map(r => [r.id, r]));
        this.apply(d);
        for (const r of this.rows()) { const t = typing.get(r.id); if (t && !r.remark) { r.remark = t.remark; r.result = t.result; r.dirty = true; } }
        this.busy.set(false); if (message) this.notice.set(message); done?.();
      },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'That did not work.')); }
    });
  }
}

import { Component, effect, inject, input, output, signal } from '@angular/core';
import { apiErrorMessage } from '../../core/api/api.config';
import { ACCEPT_IMAGES, FilesApi } from '../../core/files/files.api';
import { AssetsApi, FloorPlan } from './assets.api';

/**
 * AST-02 "Pin Location": shows the floor plan with the assets already pinned on
 * it; clicking places this asset (stored as % of width/height, so any image
 * size works). Without a plan, an asset manager can upload one here.
 */
@Component({
  selector: 'app-floor-plan-pin',
  standalone: true,
  template: `
    @if (!floorId()) {
      <p class="hint">Choose a floor to pin the asset on its plan.</p>
    } @else if (loading()) {
      <div class="plan skeleton"></div>
    } @else if (plan()?.PlanUrl; as url) {
      <div class="plan" [class.editable]="editable()" (click)="place($event)" role="img" [attr.aria-label]="'Floor plan of ' + plan()?.Label">
        <img [src]="url" alt="" draggable="false" (error)="refresh()" />
        @for (a of others(); track a.Id) {
          <span class="pin other" [style.left.%]="a.PinX" [style.top.%]="a.PinY" [title]="a.AssetCode + ' · ' + a.Name"></span>
        }
        @if (x() !== null && y() !== null) {
          <span class="pin mine" [style.left.%]="x()" [style.top.%]="y()" title="This asset"><i class="pi pi-map-marker"></i></span>
        }
      </div>
      <div class="plan-foot">
        <span class="hint">{{ editable() ? 'Click the plan to place the asset.' : '' }} {{ others().length }} other asset{{ others().length === 1 ? '' : 's' }} on this floor.</span>
        @if (editable() && x() !== null) { <button type="button" class="btn-text" (click)="clear()">Remove pin</button> }
        @if (editable()) { <label class="btn-text upload">Replace plan<input type="file" [accept]="accept" (change)="upload($event)" hidden /></label> }
      </div>
    } @else {
      <div class="no-plan">
        <i class="pi pi-image"></i>
        <span>No floor plan uploaded for {{ plan()?.Label ?? 'this floor' }} yet.</span>
        @if (editable()) { <label class="btn-outline">{{ uploading() ? 'Uploading…' : 'Upload floor plan image' }}<input type="file" [accept]="accept" (change)="upload($event)" hidden [disabled]="uploading()" /></label> }
      </div>
    }
    @if (error()) { <p class="field-error">{{ error() }}</p> }
  `,
  styles: [`
    :host { display: block; }
    .plan { position: relative; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; background: #f9fafb; user-select: none; }
    .plan.editable { cursor: crosshair; }
    .plan.skeleton { min-height: 220px; }
    .plan img { display: block; width: 100%; height: auto; max-height: 520px; object-fit: contain; }
    .pin { position: absolute; transform: translate(-50%, -50%); pointer-events: auto; }
    .pin.other { width: 10px; height: 10px; border-radius: 50%; background: #6b7280; border: 2px solid #fff; box-shadow: 0 0 0 1px #6b7280; }
    .pin.mine { transform: translate(-50%, -100%); color: #dc2626; font-size: 26px; line-height: 1; filter: drop-shadow(0 1px 1px rgba(0,0,0,.35)); }
    .plan-foot { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-top: 6px; }
    .hint { font-size: 12.5px; color: #6b7280; margin: 0; flex: 1; }
    .btn-text { border: none; background: none; color: #0e3aab; font-size: 13px; font-weight: 600; cursor: pointer; padding: 4px; }
    .no-plan { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 26px; border: 1px dashed #d1d5db; border-radius: 8px; color: #6b7280; font-size: 13px; text-align: center; }
    .no-plan i { font-size: 24px; }
    .btn-outline { display: inline-flex; padding: 8px 14px; border-radius: 8px; border: 1px solid #e5e7eb; background: #fff; font-size: 13px; font-weight: 500; cursor: pointer; color: #374151; }
    .field-error { font-size: 12px; color: #dc2626; margin: 4px 0 0; }
  `]
})
export class FloorPlanPinComponent {
  readonly floorId = input<string | null>(null);
  readonly assetId = input<string | null>(null);
  readonly x = input<number | null>(null);
  readonly y = input<number | null>(null);
  readonly editable = input(false);
  readonly pinChange = output<{ x: number | null; y: number | null }>();

  private readonly api = inject(AssetsApi);
  private readonly files = inject(FilesApi);
  readonly accept = ACCEPT_IMAGES;
  readonly plan = signal<FloorPlan | null>(null);
  readonly loading = signal(false);
  readonly uploading = signal(false);
  readonly error = signal('');

  constructor() {
    effect(() => { const id = this.floorId(); this.plan.set(null); if (id) this.load(id); });
  }

  others() { return (this.plan()?.Assets ?? []).filter(a => a.Id !== this.assetId()); }

  load(id: string): void {
    this.loading.set(true); this.error.set('');
    this.api.floorPlan(id).subscribe({
      next: p => { this.plan.set(p); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load the floor plan.')); }
    });
  }

  /** Signed image links expire; fetch a fresh one if the image fails. */
  refresh(): void { const id = this.floorId(); if (id && !this.loading()) this.load(id); }

  place(event: MouseEvent): void {
    if (!this.editable()) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const round = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 1000) / 1000;
    this.pinChange.emit({ x: round((event.clientX - box.left) / box.width * 100), y: round((event.clientY - box.top) / box.height * 100) });
  }

  clear(): void { this.pinChange.emit({ x: null, y: null }); }

  upload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const floor = this.floorId();
    if (!file || !floor) return;
    const problem = this.files.check(file, true);
    if (problem) { this.error.set(problem); return; }
    this.uploading.set(true); this.error.set('');
    this.files.upload(file).subscribe({
      next: f => this.api.setFloorPlan(floor, f.Id).subscribe({
        next: p => { this.plan.set(p); this.uploading.set(false); },
        error: e => { this.uploading.set(false); this.error.set(apiErrorMessage(e, 'Could not save the floor plan.')); }
      }),
      error: e => { this.uploading.set(false); this.error.set(apiErrorMessage(e, 'Could not upload the image.')); }
    });
  }
}

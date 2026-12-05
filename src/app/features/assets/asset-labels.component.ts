import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { AssetDetail, AssetsApi } from './assets.api';
import { QrLabelComponent } from './qr-label.component';

/** /app/assets/labels?ids=a,b: a sheet of QR labels to print and stick on equipment. */
@Component({
  selector: 'app-asset-labels',
  standalone: true,
  imports: [RouterModule, QrLabelComponent],
  template: `
    <div class="sheet-tools">
      <a routerLink="/app/assets" class="back"><i class="pi pi-arrow-left"></i> Assets</a>
      <span>{{ assets().length }} label{{ assets().length === 1 ? '' : 's' }}</span>
      <button type="button" class="print" (click)="print()" [disabled]="!assets().length"><i class="pi pi-print"></i> Print</button>
    </div>
    @if (error()) { <p class="error">{{ error() }}</p> }
    <div class="sheet">
      @for (d of assets(); track d.Asset.Id) {
        <app-qr-label [token]="d.QrToken" [code]="d.Asset.AssetCode" [name]="d.Asset.Name" [place]="joined(' · ', d.Asset.BuildingName, d.Asset.FloorLabel)" />
      }
    </div>
  `,
  styles: [`
    .sheet-tools { display: flex; align-items: center; gap: 14px; margin-bottom: 16px; font-size: 13.5px; color: #6b7280; }
    .back { color: #0e3aab; text-decoration: none; font-weight: 600; }
    .print { margin-left: auto; display: inline-flex; gap: 6px; align-items: center; padding: 9px 16px; border-radius: 8px; border: none; background: #0e3aab; color: #fff; font-weight: 600; cursor: pointer; }
    .sheet { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
    .error { color: #dc2626; }
    @media print {
      .sheet-tools { display: none; }
      .sheet { grid-template-columns: repeat(2, 1fr); gap: 8mm; }
    }
  `]
})
export class AssetLabelsComponent {
  /** Joins the parts that are present (template helper). */
  joined(sep: string, ...parts: (string | null | undefined)[]): string { return parts.filter(p => !!p).join(sep); }

  private readonly api = inject(AssetsApi);
  readonly assets = signal<AssetDetail[]>([]);
  readonly error = signal('');

  constructor() {
    const ids = (inject(ActivatedRoute).snapshot.queryParamMap.get('ids') ?? '').split(',').filter(Boolean).slice(0, 200);
    if (!ids.length) { this.error.set('Choose assets on the list first.'); return; }
    forkJoin(ids.map(id => this.api.get(id))).subscribe({
      next: list => this.assets.set(list),
      error: e => this.error.set(apiErrorMessage(e, 'Could not load the assets.'))
    });
  }

  print(): void { window.print(); }
}

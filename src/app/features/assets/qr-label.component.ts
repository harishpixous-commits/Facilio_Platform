import { Component, effect, input, signal } from '@angular/core';
import QRCode from 'qrcode';
import { qrUrl } from './assets.api';

/** A printable asset label: QR code (opens /q/{token}), asset ID and name. */
@Component({
  selector: 'app-qr-label',
  standalone: true,
  template: `
    <div class="label" [class.compact]="compact()">
      @if (src(); as s) { <img [src]="s" [alt]="'QR code for ' + code()" /> } @else { <div class="qr-empty"></div> }
      <div class="text">
        <strong>{{ code() }}</strong>
        <span class="name">{{ name() }}</span>
        @if (place()) { <span class="place">{{ place() }}</span> }
        <span class="cta">Scan to report a problem</span>
      </div>
    </div>
  `,
  styles: [`
    .label { display: flex; gap: 12px; align-items: center; padding: 10px; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; break-inside: avoid; }
    img, .qr-empty { width: 110px; height: 110px; flex: none; image-rendering: pixelated; }
    .text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
    strong { font-family: 'Poppins', sans-serif; font-size: 16px; letter-spacing: .02em; color: #111827; }
    .name { font-size: 13px; color: #111827; overflow-wrap: anywhere; }
    .place { font-size: 11.5px; color: #6b7280; }
    .cta { margin-top: 4px; font-size: 11px; font-weight: 600; color: #0e3aab; text-transform: uppercase; letter-spacing: .04em; }
    .compact img, .compact .qr-empty { width: 90px; height: 90px; }
  `]
})
export class QrLabelComponent {
  readonly token = input.required<string>();
  readonly code = input('');
  readonly name = input('');
  readonly place = input<string | null>(null);
  readonly compact = input(false);
  readonly src = signal<string | null>(null);

  constructor() {
    effect(() => {
      const url = qrUrl(this.token());
      QRCode.toDataURL(url, { margin: 1, width: 320, errorCorrectionLevel: 'M' })
        .then(data => this.src.set(data))
        .catch(() => this.src.set(null));
    });
  }
}

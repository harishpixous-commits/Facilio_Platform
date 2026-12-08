import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterModule } from '@angular/router';
import QRCode from 'qrcode';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDateTime } from '../../core/format/format';
import { VISITOR_STATUS, VisitorPass, WorkplaceApi } from './workplace.api';

/**
 * The visitor's pass (/visit/:token): what they show at reception on their phone.
 * Front-desk staff who are signed in and scan it are offered check-in or check-out.
 */
@Component({
  selector: 'app-visit-pass',
  standalone: true,
  imports: [RouterModule],
  template: `
    <main class="pass-page">
      @if (error()) {
        <div class="pass-card"><h1>Pass not found</h1><p>{{ error() }}</p></div>
      } @else if (pass(); as p) {
        <div class="pass-card" [style.border-top-color]="p.AccentColor">
          @if (p.LogoUrl) { <img class="logo" [src]="p.LogoUrl" alt="" /> }
          <div class="org">{{ p.OrgName }}</div>
          <div class="tag" [style.background]="p.AccentColor">VISITOR PASS</div>
          <h1>{{ p.FullName }}</h1>
          @if (p.CompanyName) { <div class="company">{{ p.CompanyName }}</div> }
          @if (qr()) { <img [src]="qr()" alt="QR code to show at reception" width="220" height="220" /> }
          <dl>
            <dt>Visiting</dt><dd>{{ p.HostLabel || '—' }}</dd>
            <dt>Where</dt><dd>{{ p.BuildingName }}</dd>
            <dt>When</dt><dd>{{ fmt(p.ExpectedAt) }}{{ p.ExpectedUntil ? ' – ' + fmt(p.ExpectedUntil) : '' }}</dd>
            <dt>Pass</dt><dd>{{ p.VisitorNo }}</dd>
            <dt>Status</dt><dd>{{ status[p.Status] }}</dd>
          </dl>
          @if (canDesk()) {
            <div class="desk">
              @if (p.Status === 'expected' || p.Status === 'no_show') { <button type="button" class="btn" [style.background]="p.AccentColor" [disabled]="busy()" (click)="act('check_in')">Check in</button> }
              @if (p.Status === 'checked_in') { <button type="button" class="btn" [style.background]="p.AccentColor" [disabled]="busy()" (click)="act('check_out')">Check out</button> }
              @if (done()) { <p class="ok" role="status">{{ done() }}</p> }
            </div>
          } @else {
            <p class="hint">Show this pass at reception.</p>
          }
        </div>
      } @else {
        <div class="pass-card"><p>Loading…</p></div>
      }
    </main>
  `,
  styles: [`
    .pass-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px 16px; background: #f1f4fb; font-family: Inter, system-ui, sans-serif; }
    .pass-card { background: #fff; border-radius: 18px; box-shadow: 0 10px 30px rgba(16,24,40,.12); padding: 28px 24px; width: min(380px, 100%); text-align: center; border-top: 6px solid #0e3aab; }
    .org { font-size: 13px; color: #6b7280; } .tag { display: inline-block; margin: 10px 0; background: #0e3aab; color: #fff; font-weight: 800; letter-spacing: .2em; font-size: 12px; padding: 4px 14px; border-radius: 6px; }
    .logo { max-height: 48px; max-width: 160px; object-fit: contain; display: block; margin: 0 auto 8px; }
    h1 { font-size: 24px; margin: 4px 0; color: #111827; } .company { color: #374151; } img { margin: 14px auto; display: block; }
    dl { display: grid; grid-template-columns: 90px 1fr; text-align: left; gap: 6px 10px; font-size: 14px; margin: 8px 0 0; dt { color: #6b7280; } dd { margin: 0; color: #111827; font-weight: 500; } }
    .hint { color: #6b7280; font-size: 13px; margin-top: 16px; }
    .desk { margin-top: 18px; } .btn { width: 100%; padding: 12px; border: none; border-radius: 10px; background: #0e3aab; color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; }
    .ok { color: #15803d; font-weight: 600; }
  `]
})
export class VisitPassComponent {
  private readonly api = inject(WorkplaceApi);
  private readonly session = inject(SessionService);
  readonly token = input.required<string>();
  readonly pass = signal<VisitorPass | null>(null);
  readonly qr = signal('');
  readonly error = signal('');
  readonly busy = signal(false);
  readonly done = signal('');
  readonly status = VISITOR_STATUS;
  readonly canDesk = computed(() => this.session.signedIn() && this.session.can('visitors.edit'));

  constructor() { queueMicrotask(() => this.load()); }

  load(): void {
    this.api.pass(this.token()).subscribe({
      next: p => {
        this.pass.set(p);
        QRCode.toDataURL(location.href, { margin: 1, width: 440, errorCorrectionLevel: 'M' }).then(u => this.qr.set(u)).catch(() => this.qr.set(''));
      },
      error: e => this.error.set(apiErrorMessage(e, 'This visitor pass is not valid.'))
    });
  }

  fmt(v: string): string { return formatDateTime(v); }

  act(action: 'check_in' | 'check_out'): void {
    const p = this.pass();
    if (!p) return;
    this.busy.set(true);
    this.api.act(p.Id, action).subscribe({
      next: v => { this.busy.set(false); this.done.set(`${v.FullName} ${action === 'check_in' ? 'checked in' : 'checked out'}.`); this.load(); },
      error: e => { this.busy.set(false); this.done.set(apiErrorMessage(e, 'That did not work.')); }
    });
  }
}

import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { AssetsApi, PublicAssetInfo } from './assets.api';

/**
 * /q/{token}: the page a QR label opens. Signed-in staff go straight to the
 * asset; anyone else sees what the equipment is and can report a problem,
 * which becomes a work order with source "qr".
 */
@Component({
  selector: 'app-public-scan',
  standalone: true,
  imports: [FormsModule],
  template: `
    <main class="scan">
      @if (loading()) {
        <p class="muted">Loading…</p>
      } @else if (missing()) {
        <section class="box"><h1>This label is not valid any more</h1><p class="muted">Please tell the building's maintenance desk.</p></section>
      } @else if (info(); as a) {
        <section class="box">
          <p class="org">{{ a.OrgName }}</p>
          <h1>{{ a.Name }}</h1>
          <p class="muted">{{ a.AssetCode }} · {{ joined(', ', a.BuildingName, a.FloorLabel, a.LocationText) }}</p>
          @if (a.OpenRequests) { <p class="known">The team is already working on {{ a.OpenRequests }} request{{ a.OpenRequests === 1 ? '' : 's' }} for this.</p> }
        </section>
        @if (done(); as d) {
          <section class="box ok" role="status"><h2>Request sent</h2><p>{{ d.Message }}</p><p>Your reference: <strong>{{ d.Reference }}</strong></p></section>
        } @else {
          <form class="box" (ngSubmit)="send()" novalidate>
            <h2>Report a problem</h2>
            <label>What is wrong? <textarea name="description" rows="4" maxlength="2000" [(ngModel)]="description" placeholder="e.g. Making a loud noise and not cooling" required></textarea></label>
            <label>Your name <input name="name" maxlength="120" [(ngModel)]="name" autocomplete="name" /></label>
            <label>Phone or email, if you want an update
              <input name="contact" maxlength="160" [(ngModel)]="contact" autocomplete="email" />
            </label>
            <input class="hp" name="website" tabindex="-1" autocomplete="off" [(ngModel)]="website" aria-hidden="true" />
            @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
            <button type="submit" [disabled]="sending()">{{ sending() ? 'Sending…' : 'Send to maintenance' }}</button>
          </form>
        }
      }
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f4f6fb; font-family: Inter, system-ui, sans-serif; color: #111827; }
    .scan { max-width: 480px; margin: 0 auto; padding: 24px 16px 40px; display: flex; flex-direction: column; gap: 14px; }
    .box { background: #fff; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(15,23,42,.08); display: flex; flex-direction: column; gap: 10px; }
    .box.ok { border-left: 4px solid #15803d; }
    h1 { font-size: 22px; margin: 0; } h2 { font-size: 17px; margin: 0; }
    .org { margin: 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #0e3aab; }
    .muted { color: #6b7280; margin: 0; font-size: 14px; }
    .known { margin: 0; font-size: 13.5px; background: #eff6ff; color: #0e3aab; padding: 8px 10px; border-radius: 8px; }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 600; }
    textarea, input { font: inherit; font-weight: 400; padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 8px; }
    textarea:focus, input:focus { outline: 2px solid #0e3aab; outline-offset: 0; }
    .hp { position: absolute; left: -9999px; width: 1px; height: 1px; }
    button { padding: 12px; border: none; border-radius: 8px; background: #0e3aab; color: #fff; font-weight: 700; font-size: 15px; cursor: pointer; }
    button:disabled { opacity: .6; }
    .err { color: #dc2626; margin: 0; font-size: 13.5px; }
  `]
})
export class PublicScanComponent {
  /** Joins the parts that are present (template helper). */
  joined(sep: string, ...parts: (string | null | undefined)[]): string { return parts.filter(p => !!p).join(sep); }

  private readonly api = inject(AssetsApi);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';

  readonly info = signal<PublicAssetInfo | null>(null);
  readonly loading = signal(true);
  readonly missing = signal(false);
  readonly sending = signal(false);
  readonly error = signal('');
  readonly done = signal<{ Reference: string; Message: string } | null>(null);
  description = ''; name = ''; contact = ''; website = '';

  constructor() {
    document.documentElement.classList.remove('site-mode');
    if (this.session.signedIn() && (this.session.can('assets.view') || this.session.can('maintenance.view'))) {
      this.api.scan(this.token).subscribe({
        next: r => void this.router.navigate(['/app/assets', r.AssetId], { replaceUrl: true }),
        error: () => this.loadPublic()
      });
    } else this.loadPublic();
  }

  private loadPublic(): void {
    this.api.publicInfo(this.token).subscribe({
      next: i => { this.info.set(i); this.loading.set(false); },
      error: () => { this.missing.set(true); this.loading.set(false); }
    });
  }

  send(): void {
    if (this.description.trim().length < 5) { this.error.set('Tell us what is wrong (a few words).'); return; }
    const contact = this.contact.trim();
    const isEmail = contact.includes('@');
    this.sending.set(true); this.error.set('');
    this.api.publicRequest(this.token, {
      Description: this.description.trim(), Name: this.name.trim() || undefined,
      Email: isEmail ? contact : undefined, Phone: !isEmail && contact ? contact : undefined, Website: this.website || undefined
    }).subscribe({
      next: r => { this.sending.set(false); this.done.set(r); },
      error: e => { this.sending.set(false); this.error.set(e?.status === 429 ? 'Too many requests from this device. Please try again in a minute.' : apiErrorMessage(e, 'Could not send. Please try again.')); }
    });
  }
}

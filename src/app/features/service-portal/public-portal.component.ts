import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { apiErrorMessage } from '../../core/api/api.config';
import { formatDate } from '../../core/format/format';
import { PortalInfo, PortalStatus, ServicePortalApi } from './service-portal.api';

/**
 * /portal/{token}: the page a building shares with its tenants. Anyone can
 * raise a service request without signing in; it becomes a work order with
 * source "portal" and a matching service request in the console.
 */
@Component({
  selector: 'app-public-portal',
  standalone: true,
  imports: [FormsModule],
  template: `
    <main class="portal">
      @if (loading()) {
        <p class="muted">Loading…</p>
      } @else if (missing()) {
        <section class="box"><h1>This portal link is not valid any more</h1><p class="muted">Please contact the building's management team.</p></section>
      } @else if (info(); as p) {
        <section class="box">
          <p class="org">{{ p.OrgName }}</p>
          <h1>{{ p.BuildingName }}</h1>
          @if (p.Address) { <p class="muted">{{ p.Address }}</p> }
        </section>
        @if (done(); as d) {
          <section class="box ok" role="status">
            <h2>Request received</h2>
            <p>{{ d.Message }}</p>
            <p>Your reference: <strong>{{ d.Reference }}</strong></p>
            @if (contact.trim()) { <p class="muted">Check its progress below with this number and {{ contact.includes('@') ? 'your email' : 'your phone' }}.</p> }
            <button type="button" class="link" (click)="another()">Raise another request</button>
          </section>
        } @else {
          <form class="box" (ngSubmit)="send()" novalidate>
            <h2>Raise a service request</h2>
            <label>What do you need help with?
              <select name="category" [(ngModel)]="category">
                @for (c of p.Categories; track c.Value) { <option [value]="c.Value">{{ c.Label }}</option> }
              </select>
            </label>
            <label>Describe it <textarea name="description" rows="4" maxlength="2000" [(ngModel)]="description" placeholder="e.g. Water leaking under the kitchen sink" required></textarea></label>
            <label>Priority
              <select name="priority" [(ngModel)]="priority">
                <option value="low">Low</option>
                <option value="medium">Normal</option>
                <option value="high">High</option>
                <option value="critical">Urgent</option>
              </select>
            </label>
            <label>Your name <input name="name" maxlength="120" [(ngModel)]="name" autocomplete="name" /></label>
            <label>Email or phone, if you want an update
              <input name="contact" maxlength="160" [(ngModel)]="contact" autocomplete="email" />
            </label>
            <label>Photo or document (optional)
              <input name="file" type="file" (change)="onFile($event)" accept="image/*,.pdf,.docx,.xlsx,.csv,.txt" />
              @if (uploading()) { <span class="muted small">Uploading…</span> } @else if (attachmentName()) { <span class="muted small">Attached: {{ attachmentName() }}</span> }
            </label>
            <input class="hp" name="website" tabindex="-1" autocomplete="off" [(ngModel)]="website" aria-hidden="true" />
            @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
            <button type="submit" [disabled]="sending() || uploading()">{{ sending() ? 'Sending…' : uploading() ? 'Uploading the file…' : 'Send request' }}</button>
          </form>
        }
        <form class="box" (ngSubmit)="check()" novalidate>
          <h2>Check a request</h2>
          <div class="row">
            <label>Reference <input name="ref" maxlength="20" placeholder="WO-00012" [(ngModel)]="checkRef" autocomplete="off" /></label>
            <label>Email or phone you gave <input name="checkContact" maxlength="160" [(ngModel)]="checkContact" /></label>
          </div>
          @if (checkError()) { <p class="err" role="alert">{{ checkError() }}</p> }
          <button type="submit" class="secondary" [disabled]="checking() || !checkRef.trim() || !checkContact.trim()">{{ checking() ? 'Checking…' : 'Check status' }}</button>
          @if (status(); as st) {
            <div class="status" role="status">
              <div class="status-head"><strong>{{ st.Reference }}</strong> · {{ st.Category }} <span class="pill" [class]="'s-' + st.Status">{{ statusLabel[st.Status] }}</span></div>
              @if (st.LastUpdate) { <p>{{ st.LastUpdate }} <span class="muted small">{{ fmtDate(st.LastUpdateAt) }}</span></p> }
              <p class="muted small">Raised {{ fmtDate(st.CreatedAt) }}@if (st.ResolvedAt) { · finished {{ fmtDate(st.ResolvedAt) }} }@if (st.ScheduledFor) { · planned by {{ fmtDate(st.ScheduledFor) }} }</p>
            </div>
          }
        </form>
      }
    </main>
  `,
  styles: [`
    :host { display: block; min-height: 100vh; background: #f4f6fb; font-family: Inter, system-ui, sans-serif; color: #111827; }
    .portal { max-width: 520px; margin: 0 auto; padding: 24px 16px 40px; display: flex; flex-direction: column; gap: 14px; }
    .box { background: #fff; border-radius: 12px; padding: 20px; box-shadow: 0 1px 3px rgba(15,23,42,.08); display: flex; flex-direction: column; gap: 10px; }
    .box.ok { border-left: 4px solid #15803d; p { margin: 0; } }
    h1 { font-size: 22px; margin: 0; } h2 { font-size: 17px; margin: 0; }
    .org { margin: 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #0e3aab; }
    .muted { color: #6b7280; margin: 0; font-size: 14px; }
    label { display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 600; }
    textarea, input, select { font: inherit; font-weight: 400; padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; }
    textarea:focus, input:focus, select:focus { outline: 2px solid #0e3aab; outline-offset: 0; }
    .hp { position: absolute; left: -9999px; width: 1px; height: 1px; }
    button { padding: 12px; border: none; border-radius: 8px; background: #0e3aab; color: #fff; font-weight: 700; font-size: 15px; cursor: pointer; }
    button:disabled { opacity: .6; }
    .err { color: #dc2626; margin: 0; font-size: 13.5px; }
    .small { font-size: 12.5px; font-weight: 400; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    @media (max-width: 480px) { .row { grid-template-columns: 1fr; } }
    button.secondary { background: #fff; color: #0e3aab; border: 1px solid #0e3aab; }
    button.link { background: none; color: #0e3aab; padding: 0; text-align: left; font-size: 14px; }
    .status { border-top: 1px solid #e5e7eb; padding-top: 10px; display: flex; flex-direction: column; gap: 6px; p { margin: 0; font-size: 14px; } }
    .status-head { font-size: 14px; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .pill { font-size: 12px; font-weight: 600; border-radius: 10px; padding: 2px 10px; background: #eef2ff; color: #0e3aab; }
    .pill.s-resolved { background: #e8f5ec; color: #15803d; } .pill.s-closed { background: #f3f4f6; color: #6b7280; } .pill.s-in_progress { background: #fdf6e3; color: #a27d17; }
  `]
})
export class PublicPortalComponent {
  private readonly api = inject(ServicePortalApi);
  private readonly token = inject(ActivatedRoute).snapshot.paramMap.get('token') ?? '';

  readonly info = signal<PortalInfo | null>(null);
  readonly loading = signal(true);
  readonly missing = signal(false);
  readonly sending = signal(false);
  readonly error = signal('');
  readonly done = signal<{ Reference: string; Message: string } | null>(null);
  readonly uploading = signal(false);
  readonly attachmentName = signal('');
  readonly checking = signal(false);
  readonly checkError = signal('');
  readonly status = signal<PortalStatus | null>(null);
  readonly statusLabel: Record<PortalStatus['Status'], string> = { open: 'Received', in_progress: 'In progress', resolved: 'Done', closed: 'Closed' };
  readonly fmtDate = formatDate;
  checkRef = '';
  checkContact = '';

  category = 'other';
  priority = 'medium';
  description = '';
  name = '';
  contact = '';
  website = '';
  private attachmentId: string | null = null;

  constructor() {
    document.documentElement.classList.remove('site-mode');
    this.api.publicInfo(this.token).subscribe({
      next: i => { this.info.set(i); this.category = i.Categories[0]?.Value ?? 'other'; this.loading.set(false); },
      error: () => { this.missing.set(true); this.loading.set(false); }
    });
  }

  onFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.error.set(''); this.attachmentId = null; this.attachmentName.set('');
    if (file.size > 15 * 1024 * 1024) { this.error.set('The file is too large (up to 15 MB).'); input.value = ''; return; }
    this.uploading.set(true);
    this.api.upload(this.token, file).subscribe({
      next: r => { this.attachmentId = r.Id; this.attachmentName.set(r.Filename ?? file.name); this.uploading.set(false); },
      error: e => { this.attachmentId = null; this.uploading.set(false); input.value = ''; this.error.set(apiErrorMessage(e, 'Could not upload the file.')); }
    });
  }

  send(): void {
    if (this.description.trim().length < 5) { this.error.set('Tell us what you need help with (a few words).'); return; }
    const contact = this.contact.trim();
    const isEmail = contact.includes('@');
    this.sending.set(true); this.error.set('');
    this.api.submit(this.token, {
      Category: this.category,
      Description: this.description.trim(),
      Priority: this.priority,
      Name: this.name.trim() || undefined,
      Email: isEmail ? contact : undefined,
      Phone: !isEmail && contact ? contact : undefined,
      AttachmentFileId: this.attachmentId,
      Website: this.website || undefined
    }).subscribe({
      next: r => { this.sending.set(false); this.done.set(r); this.checkRef = r.Reference; this.checkContact = contact; },
      error: e => { this.sending.set(false); this.error.set(e?.status === 429 ? 'Too many requests from this device. Please try again in a minute.' : apiErrorMessage(e, 'Could not send. Please try again.')); }
    });
  }

  another(): void {
    this.done.set(null); this.description = ''; this.attachmentId = null; this.attachmentName.set(''); this.priority = 'medium';
  }

  check(): void {
    this.checking.set(true); this.checkError.set(''); this.status.set(null);
    this.api.status(this.token, this.checkRef, this.checkContact).subscribe({
      next: st => { this.checking.set(false); this.status.set(st); },
      error: e => { this.checking.set(false); this.checkError.set(e?.status === 429 ? 'Too many checks from this device. Please try again in a minute.' : apiErrorMessage(e, 'We could not find a request with that number and contact.')); }
    });
  }
}

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SiteApiService } from '../data/site-api.service';

/** Contact and demo request. Posts to the real site submissions API. */
@Component({
  selector: 'site-v3-contact',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Talk to us</span>
        <h1>Bring one building. We will do the rest.</h1>
        <p>A demo uses a loaded database with your building type: open jobs, tenants, stock and the ledger. Tell us what you run and which modules hurt the most.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-form-wrap">
        <form class="v3-form" (submit)="submit(); $event.preventDefault()">
          @if (sent()) {
            <div class="v3-notice">Thank you. Your request is with the team, and we reply within one working day.</div>
          }
          @if (error()) {
            <div class="v3-notice is-error">{{ error() }}</div>
          }

          <div class="v3-field-row">
            <div class="v3-field">
              <label for="v3-name">Full name</label>
              <input id="v3-name" name="name" [value]="name()" (input)="name.set($any($event.target).value)" placeholder="Your name" required />
            </div>
            <div class="v3-field">
              <label for="v3-company">Company</label>
              <input id="v3-company" name="company" [value]="company()" (input)="company.set($any($event.target).value)" placeholder="Company name" />
            </div>
          </div>

          <div class="v3-field-row">
            <div class="v3-field">
              <label for="v3-email">Work email</label>
              <input id="v3-email" type="email" name="email" [value]="email()" (input)="email.set($any($event.target).value)" placeholder="you@company.com" required />
            </div>
            <div class="v3-field">
              <label for="v3-phone">Phone</label>
              <input id="v3-phone" name="phone" [value]="phone()" (input)="phone.set($any($event.target).value)" placeholder="+91" />
            </div>
          </div>

          <div class="v3-field">
            <label for="v3-size">Portfolio size</label>
            <select id="v3-size" name="size" [value]="size()" (change)="size.set($any($event.target).value)">
              <option value="1">One building</option>
              <option value="2-10">2 to 10 buildings</option>
              <option value="11-50">11 to 50 buildings</option>
              <option value="50+">More than 50 buildings</option>
            </select>
          </div>

          <div class="v3-field">
            <label for="v3-message">What should we look at?</label>
            <textarea id="v3-message" name="message" [value]="message()" (input)="message.set($any($event.target).value)" placeholder="Maintenance backlog, tenant billing, inspections, parking…"></textarea>
          </div>

          <div class="v3-hp" aria-hidden="true">
            <label for="v3-website">Website</label>
            <input id="v3-website" name="website" [value]="website()" (input)="website.set($any($event.target).value)" tabindex="-1" autocomplete="off" />
          </div>

          <button class="v3-btn v3-btn-solid" type="submit" [disabled]="busy()">
            {{ busy() ? 'Sending…' : 'Send request' }}
          </button>
          <p class="v3-form-note">We use your details only to answer this request. No newsletter, no list sharing.</p>
        </form>

        <aside class="v3-aside-card">
          <img src="/site-assets/v3/operations-room.webp" alt="A team watching building status on a large display" loading="lazy" />
          <div class="v3-aside-body">
            <h3>What happens next</h3>
            <p>1. We reply within one working day with two times.</p>
            <p>2. On the call we load one of your buildings into the console.</p>
            <p>3. You get a written plan: modules, roles, data to load and a date.</p>
            <a class="v3-btn v3-btn-line" href="/login">Already a customer? Sign in</a>
          </div>
        </aside>
      </div>
    </section>
  `
})
export class SiteV3ContactComponent {
  private readonly api = inject(SiteApiService);
  private readonly router = inject(Router);

  readonly name = signal('');
  readonly company = signal('');
  readonly email = signal('');
  readonly phone = signal('');
  readonly size = signal('1');
  readonly message = signal('');
  readonly website = signal('');
  readonly busy = signal(false);
  readonly sent = signal(false);
  readonly error = signal('');

  submit(): void {
    if (this.busy()) return;
    if (!this.name().trim() || !this.email().trim()) {
      this.error.set('Add your name and work email.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.api.submit({
      kind: 'demo',
      formId: 'v3-demo',
      pagePath: this.router.url,
      fullName: this.name().trim(),
      firstName: this.name().trim().split(' ')[0] ?? '',
      lastName: this.name().trim().split(' ').slice(1).join(' '),
      email: this.email().trim(),
      phone: this.phone().trim(),
      company: this.company().trim(),
      source: 'website-v3',
      message: this.message().trim(),
      fields: { portfolio: this.size() },
      website: this.website().trim() || undefined
    }).subscribe({
      next: () => {
        this.busy.set(false);
        this.sent.set(true);
        this.name.set(''); this.company.set(''); this.email.set('');
        this.phone.set(''); this.message.set('');
      },
      error: () => {
        this.busy.set(false);
        this.error.set('We could not send the form. Please try again in a moment.');
      }
    });
  }
}

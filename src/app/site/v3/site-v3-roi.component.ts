import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatInr, formatNumber } from '../../core/format/format';

@Component({
  selector: 'site-v3-roi',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">ROI calculator</span>
        <h1>What a spreadsheet costs you.</h1>
        <p>Move the numbers to match your portfolio. The result is an estimate, not a quote — send it to us and we will refine it with real data.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-form-wrap">
        <form class="v3-form" (submit)="$event.preventDefault()">
          <div class="v3-field-row">
            <div class="v3-field">
              <label for="roi-buildings">Buildings</label>
              <input id="roi-buildings" type="number" min="1" [value]="buildings()" (input)="buildings.set(num($event))" />
            </div>
            <div class="v3-field">
              <label for="roi-techs">Technicians</label>
              <input id="roi-techs" type="number" min="1" [value]="techs()" (input)="techs.set(num($event))" />
            </div>
          </div>
          <div class="v3-field-row">
            <div class="v3-field">
              <label for="roi-jobs">Work orders per month</label>
              <input id="roi-jobs" type="number" min="0" [value]="jobs()" (input)="jobs.set(num($event))" />
            </div>
            <div class="v3-field">
              <label for="roi-hours">Hours per work order</label>
              <input id="roi-hours" type="number" min="0" step="0.5" [value]="hours()" (input)="hours.set(num($event))" />
            </div>
          </div>
          <div class="v3-field-row">
            <div class="v3-field">
              <label for="roi-rate">Technician hourly cost</label>
              <input id="roi-rate" type="number" min="0" [value]="rate()" (input)="rate.set(num($event))" />
            </div>
            <div class="v3-field">
              <label for="roi-admin">Admin hours per month</label>
              <input id="roi-admin" type="number" min="0" [value]="admin()" (input)="admin.set(num($event))" />
            </div>
          </div>
        </form>

        <aside class="v3-aside-card">
          <img src="/site-assets/v3/portrait-manager.webp" alt="A facilities manager reviewing operations on a tablet" loading="lazy" />
          <div class="v3-aside-body">
            <h3>Estimated yearly saving</h3>
            <div class="v3-plan-price">{{ inr(saving()) }}<small> estimated per year</small></div>
            <ul class="v3-list">
              <li>Technician time saved: {{ n(techSaving()) }}</li>
              <li>Admin time saved: {{ n(adminSaving()) }}</li>
              <li>Reactive work avoided: {{ n(reactive()) }}</li>
            </ul>
            <a class="v3-btn v3-btn-solid" routerLink="/request-demo">Send me this estimate</a>
          </div>
        </aside>
      </div>
    </section>

    <section class="v3-section">
      <div class="v3-section-head">
        <span class="v3-eyebrow">How we counted</span>
        <h2>The assumptions, in plain words.</h2>
      </div>
      <div class="v3-grid v3-grid-3">
        @for (a of assumptions; track a.q) {
          <article class="v3-card">
            <h3>{{ a.q }}</h3>
            <p>{{ a.a }}</p>
          </article>
        }
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Want the real number?</h2>
        <p>Send these inputs and we will run them against a sample of your own work orders.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/contact">Talk to us</a>
        <a class="v3-btn v3-btn-line" routerLink="/request-demo">Book a demo</a>
      </div>
    </section>
  `
})
export class SiteV3RoiComponent {
  readonly inr = formatInr;
  readonly n = formatNumber;
  readonly buildings = signal(3);
  readonly techs = signal(8);
  readonly jobs = signal(120);
  readonly hours = signal(2.5);
  readonly rate = signal(400);
  readonly admin = signal(40);

  num(e: Event): number {
    const v = Number((e.target as HTMLInputElement).value);
    return Number.isFinite(v) ? v : 0;
  }

  readonly techSaving = computed(() => this.jobs() * this.hours() * this.rate() * 0.25 * 12);
  readonly adminSaving = computed(() => this.admin() * this.rate() * 0.4 * 12);
  readonly reactive = computed(() => this.jobs() * this.rate() * 0.1 * 12);
  readonly saving = computed(() => this.techSaving() + this.adminSaving() + this.reactive());

  readonly assumptions = [
    { q: '25% less time per job', a: 'From checklists, parts on hand and one queue instead of phone calls and WhatsApp groups.' },
    { q: '40% less admin', a: 'From invoices, receipts and reminders that follow the job instead of being rebuilt by hand.' },
    { q: '10% fewer reactive jobs', a: 'From inspections and meter readings that catch a fault before it becomes an emergency.' },
    { q: 'Labour cost only', a: 'Parts, vendor and energy savings are not counted here. They usually add more.' }
  ];
}

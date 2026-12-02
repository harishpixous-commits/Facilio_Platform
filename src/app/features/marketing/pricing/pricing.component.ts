import { Component, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { SiteChromeComponent } from '../shared/site-chrome.component';
import { RevealDirective } from '../shared/reveal.directive';

interface Plan {
  id: string;
  name: string;
  tagline: string;
  pricePerSqft: number;
  features: string[];
  recommended?: boolean;
}

@Component({
  selector: 'app-pricing',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, SiteChromeComponent, RevealDirective],
  template: `
    <app-site-chrome>
      <main class="pricing">
        <header class="pricing-head" appReveal>
          <span class="eyebrow">Pricing</span>
          <h1>Plans that scale with your portfolio</h1>
          <p>
            Priced per square foot, billed annually. Every plan includes the Core FM suite; the
            agentic AI layer is included from Advanced.
          </p>

          <div class="toggle">
            <button [class.active]="!yearly()" (click)="yearly.set(false)">Monthly</button>
            <button [class.active]="yearly()" (click)="yearly.set(true)">
              Yearly <span class="save">save 20%</span>
            </button>
          </div>
        </header>

        <div class="plans">
          @for (plan of plans; track plan.id) {
            <article class="plan" [class.recommended]="plan.recommended" appReveal>
              @if (plan.recommended) { <span class="tag">Most popular</span> }
              <h2>{{ plan.name }}</h2>
              <p class="tagline">{{ plan.tagline }}</p>
              <div class="price">
                <strong>₹{{ price(plan) }}</strong>
                <span>per sq.ft / month</span>
              </div>
              <ul>
                @for (feature of plan.features; track feature) {
                  <li><span class="tick">✓</span>{{ feature }}</li>
                }
              </ul>
              <button class="btn" [class.btn-dark]="!plan.recommended" (click)="choose(plan)">
                {{ plan.recommended ? 'Choose ' + plan.name : 'Select ' + plan.name }}
              </button>
            </article>
          }
        </div>

        <section class="compare" appReveal>
          <h2>Compare plans</h2>
          <table>
            <thead>
              <tr><th>Capability</th><th>Essential</th><th>Advanced</th><th>Enterprise</th></tr>
            </thead>
            <tbody>
              @for (row of comparison; track row.label) {
                <tr>
                  <td>{{ row.label }}</td>
                  @for (value of row.values; track $index) {
                    <td [class.on]="value">{{ value ? '✓' : '—' }}</td>
                  }
                </tr>
              }
            </tbody>
          </table>
        </section>

        <section class="faq" appReveal>
          <h2>Pricing questions</h2>
          @for (item of faqs; track item.q) {
            <details>
              <summary>{{ item.q }}</summary>
              <p>{{ item.a }}</p>
            </details>
          }
        </section>

        @if (selectedPlan(); as plan) {
          <div class="checkout-backdrop" (click)="selectedPlan.set(null)"></div>
          <aside class="checkout">
            <header>
              <h2>{{ plan.name }}</h2>
              <button (click)="selectedPlan.set(null)" aria-label="Close">×</button>
            </header>

            @if (!purchased()) {
              <p class="checkout-copy">
                Signed in. Confirm the plan and billing period, and we will provision the tenant for
                {{ plan.name }}.
              </p>

              <label>
                <span>Managed area (sq.ft)</span>
                <input type="number" min="1000" step="1000" [ngModel]="area()"
                       (ngModelChange)="area.set(+$event)" />
              </label>

              <label>
                <span>Billing period</span>
                <select [ngModel]="yearly() ? 'yearly' : 'monthly'"
                        (ngModelChange)="yearly.set($event === 'yearly')">
                  <option value="yearly">Yearly — save 20%</option>
                  <option value="monthly">Monthly</option>
                </select>
              </label>

              <div class="summary">
                <div><span>Rate</span><strong>₹{{ price(plan) }}/sq.ft</strong></div>
                <div><span>Area</span><strong>{{ area() | number }} sq.ft</strong></div>
                <div class="total">
                  <span>Due today</span>
                  <strong>₹{{ due(plan) | number: '1.0-0' }}</strong>
                </div>
              </div>

              <button class="btn btn-dark" (click)="confirm(plan)">Confirm purchase</button>
              <p class="checkout-note">
                Payment is collected on the invoice step. Selecting a plan only reserves it for your
                organisation.
              </p>
            } @else {
              <div class="done">
                <span class="tick big">✓</span>
                <h3>{{ plan.name }} reserved</h3>
                <p>
                  Your tenant is queued for provisioning. Continue in the console to finish billing
                  setup.
                </p>
                <a class="btn btn-dark" routerLink="/app">Open the console</a>
              </div>
            }
          </aside>
        }
      </main>
    </app-site-chrome>
  `,
  styles: [`
    :host {
      --ink: #0a0a0a;
      --muted: #737373;
      --line: #e5e5e5;
      --paper: #fefcf6;
      display: block;
    }

    .pricing { padding: 64px 40px 80px; max-width: 1240px; margin: 0 auto; color: var(--ink); }

    .pricing-head { text-align: center; max-width: 720px; margin: 0 auto 40px; }
    .eyebrow { font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: #8a7f68; }
    .pricing-head h1 {
      margin: 12px 0 14px;
      font-family: 'Libre Caslon Display', Georgia, serif;
      font-weight: 400;
      font-size: clamp(34px, 4.4vw, 54px);
      line-height: 1.08;
      letter-spacing: -0.015em;
    }
    .pricing-head p { margin: 0 auto 24px; font-size: 15.5px; line-height: 1.6; color: var(--muted); }

    .toggle { display: inline-flex; padding: 4px; border: 1px solid var(--line); border-radius: 999px; }
    .toggle button {
      border: 0;
      background: none;
      padding: 9px 18px;
      border-radius: 999px;
      font-size: 13.5px;
      font-weight: 500;
      color: #525252;
      cursor: pointer;
    }
    .toggle button.active { background: var(--ink); color: #fff; }
    .save { font-size: 11px; opacity: 0.75; margin-left: 4px; }

    .plans {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 20px;
      align-items: start;
    }

    .plan {
      position: relative;
      padding: 32px 28px;
      border: 1px solid #e9e5da;
      border-radius: 16px;
      background: #fff;
      display: grid;
      gap: 14px;
      transition: transform 0.25s ease, box-shadow 0.25s ease;
    }
    .plan:hover { transform: translateY(-3px); box-shadow: 0 30px 60px rgba(0, 0, 0, 0.07); }
    .plan.recommended { background: #0a0a0a; color: #f6f5f1; border-color: #0a0a0a; }
    .tag {
      position: absolute;
      top: 18px;
      right: 20px;
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #cfc7b2;
    }
    .plan h2 { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: -0.01em; }
    .tagline { margin: 0; font-size: 13.5px; line-height: 1.55; color: var(--muted); }
    .plan.recommended .tagline { color: #b9b5ab; }
    .price { display: flex; align-items: baseline; gap: 8px; margin: 6px 0 4px; }
    .price strong { font-size: 34px; font-weight: 600; letter-spacing: -0.03em; }
    .price span { font-size: 12.5px; color: var(--muted); }
    .plan.recommended .price span { color: #a9a498; }

    .plan ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 9px; font-size: 13.5px; }
    .plan li { display: flex; gap: 9px; line-height: 1.5; color: #3f3f3f; }
    .plan.recommended li { color: #ddd9cf; }
    .tick { color: #2e9e5b; font-weight: 700; }
    .plan.recommended .tick { color: #8fe0ae; }
    .plan .btn { width: 100%; height: 46px; margin-top: 6px; }
    .plan.recommended .btn { background: #fff; color: #0a0a0a; border-color: #fff; }

    .compare { margin-top: 64px; }
    .compare h2, .faq h2 { font-size: 24px; font-weight: 600; margin: 0 0 18px; letter-spacing: -0.02em; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { text-align: left; padding: 13px 12px; border-bottom: 1px solid #eeebe3; }
    th { font-weight: 600; color: #3f3f3f; font-size: 13px; }
    td.on { color: #2e9e5b; font-weight: 600; }
    th:not(:first-child), td:not(:first-child) { text-align: center; width: 150px; }

    .faq { margin-top: 56px; max-width: 820px; }
    details { border-bottom: 1px solid #eeebe3; padding: 14px 0; }
    summary { cursor: pointer; font-size: 15px; font-weight: 500; }
    details p { margin: 10px 0 0; font-size: 14px; line-height: 1.65; color: var(--muted); }

    .checkout-backdrop { position: fixed; inset: 0; background: rgba(10, 10, 10, 0.35); z-index: 70; }
    .checkout {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: 420px;
      max-width: 100vw;
      background: #fff;
      z-index: 71;
      padding: 26px 26px 32px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      overflow-y: auto;
      box-shadow: -30px 0 60px rgba(0, 0, 0, 0.18);
    }
    .checkout header { display: flex; align-items: center; justify-content: space-between; }
    .checkout h2 { margin: 0; font-size: 21px; }
    .checkout header button { border: 0; background: none; font-size: 22px; cursor: pointer; color: #737373; }
    .checkout-copy { margin: 0; font-size: 13.5px; line-height: 1.6; color: var(--muted); }
    .checkout label { display: grid; gap: 6px; font-size: 13px; color: #404040; }
    .checkout label span { font-weight: 600; }
    .checkout input, .checkout select {
      padding: 10px 12px;
      border: 1px solid #e2ded4;
      border-radius: 8px;
      font-size: 14px;
      font-family: inherit;
    }
    .summary { display: grid; gap: 10px; padding: 16px; border: 1px solid #eeeae1; border-radius: 10px; background: #fdfbf6; }
    .summary div { display: flex; justify-content: space-between; font-size: 13.5px; color: #525252; }
    .summary .total { border-top: 1px solid #e8e3d8; padding-top: 10px; font-size: 15px; color: var(--ink); }
    .checkout-note { margin: 0; font-size: 11.5px; color: #8a857c; }
    .done { display: grid; gap: 12px; justify-items: start; padding-top: 10px; }
    .tick.big { font-size: 34px; }
    .done h3 { margin: 0; font-size: 19px; }
    .done p { margin: 0; font-size: 13.5px; line-height: 1.6; color: var(--muted); }

    @media (max-width: 720px) {
      .pricing { padding: 40px 20px 60px; }
      .checkout { width: 100%; }
    }
  `]
})
export class PricingComponent implements OnInit {
  yearly = signal(true);
  area = signal(250000);
  signedIn = signal(false);
  selectedPlan = signal<Plan | null>(null);
  purchased = signal(false);

  plans: Plan[] = [
    {
      id: 'essential',
      name: 'Essential',
      tagline: 'Core CMMS and facility operations for a single-site team.',
      pricePerSqft: 0.9,
      features: ['Work orders and assets', 'Preventive schedules', 'Tenant requests', 'Standard reports', 'Email support']
    },
    {
      id: 'advanced',
      name: 'Advanced',
      tagline: 'Connected buildings and the agentic AI layer.',
      pricePerSqft: 1.6,
      recommended: true,
      features: ['Everything in Essential', 'Energy and sustainability', 'Atom AI agents', 'Approvals and SLA tracking', 'API access', 'Priority support']
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      tagline: 'Multi-site portfolios, integrations and dedicated support.',
      pricePerSqft: 2.4,
      features: ['Everything in Advanced', 'Unlimited buildings and spaces', 'ERP and accounting integrations', 'SSO and audit exports', 'Dedicated success manager']
    }
  ];

  comparison = [
    { label: 'Work orders and assets', values: [true, true, true] },
    { label: 'Tenant and parking management', values: [true, true, true] },
    { label: 'Billing, payments and ledger', values: [true, true, true] },
    { label: 'Energy and sustainability', values: [false, true, true] },
    { label: 'Atom AI agents', values: [false, true, true] },
    { label: 'API and webhooks', values: [false, true, true] },
    { label: 'ERP, accounting and SSO', values: [false, false, true] },
    { label: 'Dedicated success manager', values: [false, false, true] }
  ];

  faqs = [
    {
      q: 'How is Facilio priced?',
      a: 'Per square foot of managed area, billed monthly or yearly. The plan and area you set on this page decide the rate; there are no per-user fees.'
    },
    {
      q: 'Why do I need to sign in to choose a plan?',
      a: 'A plan belongs to an organisation and a tenant. Signing in links the selection to your organisation so provisioning, billing and permissions are scoped correctly.'
    },
    {
      q: 'What happens after I confirm?',
      a: 'The plan is reserved for your organisation and a tenant is queued for provisioning. Billing details and payment are completed in the console.'
    },
    {
      q: 'Can I change plan later?',
      a: 'Yes. Plans upgrade or downgrade at the next billing period, and the console keeps the same data and audit history.'
    }
  ];

  constructor(private router: Router, private route: ActivatedRoute) {}

  ngOnInit() {
    this.signedIn.set(!!localStorage.getItem('facilio.session'));

    const requested = this.route.snapshot.queryParamMap.get('plan');
    const plan = this.plans.find(p => p.id === requested);
    if (plan && this.signedIn()) this.selectedPlan.set(plan);
  }

  price(plan: Plan): number {
    const base = plan.pricePerSqft * (this.yearly() ? 0.8 : 1);
    return Math.round(base * 100) / 100;
  }

  due(plan: Plan): number {
    const months = this.yearly() ? 12 : 1;
    return Math.round(plan.pricePerSqft * (this.yearly() ? 0.8 : 1) * this.area() * months);
  }

  choose(plan: Plan) {
    if (!localStorage.getItem('facilio.session')) {
      this.router.navigate(['/login'], {
        queryParams: { plan: plan.id, returnUrl: '/pricing' }
      });
      return;
    }

    this.purchased.set(false);
    this.selectedPlan.set(plan);
  }

  confirm(plan: Plan) {
    localStorage.setItem('facilio.plan', JSON.stringify({
      plan: plan.id,
      area: this.area(),
      yearly: this.yearly(),
      due: this.due(plan),
      at: new Date().toISOString()
    }));
    this.purchased.set(true);
  }
}

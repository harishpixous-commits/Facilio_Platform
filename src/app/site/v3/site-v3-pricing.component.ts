import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-pricing',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Pricing</span>
        <h1>Pay for the buildings you run, not for seats.</h1>
        <p>Every plan includes the full console, the API, the public pages and updates. The difference is the size of the portfolio and the support you need.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-plans">
        @for (p of plans; track p.name) {
          <article class="v3-plan" [class.is-featured]="p.featured">
            <span class="v3-plan-tag">{{ p.tag }}</span>
            <h2>{{ p.name }}</h2>
            <div class="v3-plan-price">{{ p.price }}<small>{{ p.unit }}</small></div>
            <ul class="v3-list">
              @for (f of p.features; track f) { <li>{{ f }}</li> }
            </ul>
            <a class="v3-btn" [class.v3-btn-solid]="p.featured" [class.v3-btn-line]="!p.featured"
               routerLink="/request-demo">{{ p.cta }}</a>
          </article>
        }
      </div>
      <p class="v3-form-note" style="margin-top: 22px;">
        All plans are quoted for your portfolio. Setup, data loading and training are included in the first year.
        There is no per-user fee and no charge for the tenant portal.
      </p>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-included">
        <span class="v3-eyebrow">In every plan</span>
        <ul class="v3-included-list">
          <li>Full console and API</li>
          <li>Tenant portal</li>
          <li>Public QR pages</li>
          <li>Six role views</li>
          <li>Audit trail</li>
          <li>Data export</li>
          <li>Updates</li>
        </ul>
      </div>
    </section>

    <section class="v3-section">
      <div class="v3-section-head">
        <span class="v3-eyebrow">Questions we get asked</span>
        <h2>Before you talk to us.</h2>
      </div>
      <div class="v3-grid v3-grid-3">
        @for (q of faqs; track q.q) {
          <article class="v3-card">
            <h3>{{ q.q }}</h3>
            <p>{{ q.a }}</p>
          </article>
        }
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Get a quote for your portfolio.</h2>
        <p>Send the number of buildings, the modules you need and how many people will use it.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/request-demo">Request a quote</a>
        <a class="v3-btn v3-btn-line" routerLink="/contact">Contact the team</a>
      </div>
    </section>
  `
})
export class SiteV3PricingComponent {
  readonly plans = [
    {
      tag: 'For a single building',
      name: 'Team',
      price: 'Quoted per building',
      unit: 'Billed yearly · unlimited users',
      featured: false,
      cta: 'Start with one building',
      features: [
        'Full console and API',
        'Maintenance, assets and inspections',
        'Tenant portal and QR labels',
        'Six role views with audit trail',
        'Email support, next business day'
      ]
    },
    {
      tag: 'Most chosen',
      name: 'Business',
      price: 'Quoted per portfolio',
      unit: 'Billed yearly · unlimited users',
      featured: true,
      cta: 'Book a demo',
      features: [
        'Everything in Team',
        'Leasing, quotations and billing',
        'Inventory, purchasing and vendors',
        'Background jobs, exports and reports',
        'Data loading help in the first month',
        'Priority support with a named contact'
      ]
    },
    {
      tag: 'For groups and institutions',
      name: 'Enterprise',
      price: 'Custom',
      unit: 'Annual agreement',
      featured: false,
      cta: 'Talk to us',
      features: [
        'Everything in Business',
        'Multiple organisations and brands',
        'On-premise or private hosting review',
        'Custom modules and integrations',
        'Onboarding across many buildings',
        'Support agreement with response targets'
      ]
    }
  ];

  readonly faqs = [
    { q: 'Do we pay per user?', a: 'No. A building licence covers its team, including technicians and the tenant portal.' },
    { q: 'What does setup include?', a: 'We load your buildings, assets, tenants and opening balances with you, then train each role.' },
    { q: 'Can we start small?', a: 'Yes. Most teams start with maintenance and assets on one building, then add money and tenants.' },
    { q: 'Where does the data live?', a: 'In a MySQL database that you control. The console and the API run on your server or ours.' },
    { q: 'Is there a contract?', a: 'An annual agreement with a monthly option for a single building. No lock-in on your data.' },
    { q: 'What about the public website?', a: 'The site, QR pages and the tenant portal are part of the platform, not a separate product.' }
  ];
}

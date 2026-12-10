import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-partner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Partners</span>
        <h1>Grow with us in your market.</h1>
        <p>Facilio is sold and implemented by partners who know their buildings. If you run a facilities, IT or property-services business, we would like to talk.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-grid v3-grid-3">
        @for (p of programs; track p.title) {
          <article class="v3-card">
            <h3>{{ p.title }}</h3>
            <p>{{ p.text }}</p>
            <ul class="v3-list">
              @for (i of p.items; track i) { <li>{{ i }}</li> }
            </ul>
          </article>
        }
      </div>
    </section>

    <section class="v3-section">
      <div class="v3-section-head">
        <span class="v3-eyebrow">What you get</span>
        <h2>Everything to sell and deliver.</h2>
      </div>
      <div class="v3-grid v3-grid-3">
        @for (b of benefits; track b.title) {
          <article class="v3-card">
            <h3>{{ b.title }}</h3>
            <p>{{ b.text }}</p>
          </article>
        }
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Become a partner.</h2>
        <p>Tell us about your market, your customers and the services you already deliver.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/contact">Apply as a partner</a>
        <a class="v3-btn v3-btn-line" routerLink="/request-demo">Book a demo</a>
      </div>
    </section>
  `
})
export class SiteV3PartnerComponent {
  readonly programs = [
    {
      title: 'Reseller',
      text: 'Sell Facilio into your customer base with our support.',
      items: ['Discounted licensing', 'Sales and demo support', 'Co-branded materials', 'Deal registration']
    },
    {
      title: 'Implementation partner',
      text: 'Deliver Facilio for customers in your region.',
      items: ['Training and certification', 'Implementation playbooks', 'Direct engineering line', 'Revenue share on services']
    },
    {
      title: 'Technology partner',
      text: 'Build an integration that customers can switch on.',
      items: ['API access and docs', 'Co-marketing', 'Listing in the integrations page', 'Joint case studies']
    }
  ];
  readonly benefits = [
    { title: 'Training', text: 'Product, sales and implementation training, online and on site.' },
    { title: 'Support', text: 'A named partner manager and a direct line to engineering.' },
    { title: 'Marketing', text: 'Co-branded campaigns, case studies and event support.' },
    { title: 'Revenue', text: 'Recurring revenue on licences and services you deliver.' }
  ];
}

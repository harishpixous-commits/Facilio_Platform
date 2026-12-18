import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-resources',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Resources</span>
        <h1>Notes from buildings that run on one system.</h1>
        <p>Short pieces on maintenance, billing, inspections and the money side of facilities. Written for people who do the work.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-grid v3-grid-3">
        @for (a of articles; track a.title) {
          <article class="v3-card">
            <span class="v3-eyebrow">{{ a.tag }}</span>
            <h3>{{ a.title }}</h3>
            <p>{{ a.text }}</p>
            <span class="v3-form-note">{{ a.read }}</span>
          </article>
        }
      </div>
    </section>

    <section class="v3-band">
      <div class="v3-band-inner">
        <div>
          <span class="v3-eyebrow v3-eyebrow-light">Start here</span>
          <h2>Three reads if you run a portfolio.</h2>
          <ul class="v3-steps">
            <li><span class="v3-step-n">01</span><div><h3>One queue for all work</h3><p>How a single list with an owner and a clock beats four channels and a spreadsheet.</p></div></li>
            <li><span class="v3-step-n">02</span><div><h3>Cost per asset</h3><p>Parts and labour on one job cost line, so the next budget review starts from fact.</p></div></li>
            <li><span class="v3-step-n">03</span><div><h3>Offline that actually works</h3><p>What it takes for a technician app to survive a basement with no signal.</p></div></li>
          </ul>
        </div>
        <div class="v3-band-art">
          <img src="/site-assets/v3/dashboard-mockup.webp" alt="Facilio facility management dashboard on a large display" loading="lazy" />
        </div>
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Want these in your inbox?</h2>
        <p>We send one short note a month. No marketing, just notes from the field.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/contact">Subscribe</a>
        <a class="v3-btn v3-btn-line" routerLink="/request-demo">Book a demo</a>
      </div>
    </section>
  `
})
export class SiteV3ResourcesComponent {
  readonly articles = [
    { tag: 'Maintenance', title: 'The work order that writes itself', text: 'How a fault code becomes a job with a clock, a checklist and the parts it needs — before anyone reads the message.', read: '6 min read' },
    { tag: 'Billing', title: 'One customer record, not three', text: 'Why leases, invoices and service charges break when they live in separate files, and how to fix it.', read: '5 min read' },
    { tag: 'Inspections', title: 'Photo proof that holds up', text: 'What a good inspection looks like on a phone, and why failed items should raise work orders on their own.', read: '4 min read' },
    { tag: 'Inventory', title: 'Parts that leave a trail', text: 'Stock, purchase requests and receipts on one ledger, so a job cost is never a guess.', read: '5 min read' },
    { tag: 'Tenants', title: 'The portal that ends the phone line', text: 'What changes when tenants raise requests, see status and pay from one place.', read: '4 min read' },
    { tag: 'Offline', title: 'Working in a basement', text: 'How the technician app queues actions and sends them when the signal returns.', read: '3 min read' },
    { tag: 'Energy', title: 'Meters that trigger work', text: 'Turning a spike in usage into an inspection instead of a surprise invoice.', read: '4 min read' },
    { tag: 'Roles', title: 'Six roles, no surprises', text: 'Why permissions belong in the API, and what happens when a screen never shows a number a role may not read.', read: '5 min read' },
    { tag: 'AI', title: 'Agents that do the paperwork', text: 'Service intake, dispatch, invoice validation and the rest — what they read, what they write, and where a human stays in the loop.', read: '7 min read' }
  ];
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-customers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Customers</span>
        <h1>Buildings that stopped running on spreadsheets.</h1>
        <p>These are the deployments the product was shaped around: mixed portfolios where the maintenance desk, the tenant file and the accounts team had never shared a record.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-grid v3-grid-3" style="margin-bottom: 28px;">
        @for (m of metrics; track m.label) {
          <article class="v3-card">
            <div class="v3-plan-price">{{ m.value }}</div>
            <h3>{{ m.label }}</h3>
            <p>{{ m.text }}</p>
          </article>
        }
      </div>
      <div class="v3-cases">
        @for (c of cases; track c.title) {
          <article class="v3-case">
            <img [src]="c.image" [alt]="c.alt" loading="lazy" />
            <div class="v3-case-body">
              <span class="v3-eyebrow">{{ c.kind }}</span>
              <h2>{{ c.title }}</h2>
              <p>{{ c.text }}</p>
              <div class="v3-case-tags">
                @for (t of c.tags; track t) { <span>{{ t }}</span> }
              </div>
            </div>
          </article>
        }
      </div>
    </section>

    <section class="v3-band">
      <div class="v3-band-inner">
        <div>
          <span class="v3-eyebrow v3-eyebrow-light">What changes in month one</span>
          <h2>The list of open jobs is written by the people doing them.</h2>
          <ul class="v3-steps">
            <li><span class="v3-step-n">01</span><div><h3>One queue</h3><p>Phone calls, portal requests, inspections and planned work land in the same list, with an owner and a clock.</p></div></li>
            <li><span class="v3-step-n">02</span><div><h3>One cost</h3><p>Parts, labour and vendor invoices point at the asset, so the next budget review starts from fact.</p></div></li>
            <li><span class="v3-step-n">03</span><div><h3>One report</h3><p>Exports leave the system ready for the board, not rebuilt by hand the night before.</p></div></li>
          </ul>
        </div>
        <div class="v3-band-art">
          <img src="/site-assets/v3/operations-room.webp" alt="An operations team watching building status on one large display" loading="lazy" />
        </div>
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Visit a live deployment.</h2>
        <p>We will show a real portfolio, not a slide deck: open jobs, tenant requests, stock and the ledger.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/request-demo">Book a demo</a>
        <a class="v3-btn v3-btn-line" routerLink="/contact">Ask a question</a>
      </div>
    </section>
  `
})
export class SiteV3CustomersComponent {
  readonly metrics = [
    { value: '42%', label: 'Less reactive work', text: 'After inspections and meter readings start raising work orders on their own.' },
    { value: '3 days', label: 'Faster month close', text: 'When leases, invoices and receipts share one customer record.' },
    { value: '1 queue', label: 'One list for all work', text: 'Phone calls, portal requests, inspections and planned work in the same place.' }
  ];
  readonly cases = [
    {
      kind: 'Office campus',
      title: 'Three towers, one maintenance desk',
      text: 'A campus with shared plant rooms moved work orders, inspections and vendor contracts into one console. Technicians work from a phone, and the tenant portal replaced a phone line.',
      tags: ['Maintenance', 'Inspections', 'Tenant portal', 'Vendors'],
      image: '/site-assets/v3/office-interior.webp',
      alt: 'A bright shared office floor with people talking near glass walls'
    },
    {
      kind: 'Retail portfolio',
      title: 'Many tenants, one rent run',
      text: 'A retail group keeps leases, invoices, receipts and service charges on the same customer record, with reminders that follow each building’s billing cycle.',
      tags: ['Leasing', 'Billing', 'Payments', 'Parking'],
      image: '/site-assets/v3/retail-mall.webp',
      alt: 'A shopping mall atrium with shopfronts and a glass roof'
    },
    {
      kind: 'Industrial',
      title: 'A warehouse kept running offline',
      text: 'A distribution site with poor mobile coverage runs inspections and job updates offline. Actions queue on the device and send when the signal returns.',
      tags: ['My work', 'Offline', 'Inventory', 'Assets'],
      image: '/site-assets/v3/warehouse.webp',
      alt: 'A modern warehouse with loading bays at sunset'
    },
    {
      kind: 'Managed offices',
      title: 'Move-ins that finish on time',
      text: 'Quotations, space availability and fit-out tasks share a record, so a new tenant sees the same dates the operations team sees.',
      tags: ['Quotations', 'Spaces', 'Bookings', 'Visitors'],
      image: '/site-assets/v3/visitor-desk.webp',
      alt: 'A visitor showing a QR pass at a reception desk'
    },
    {
      kind: 'Residential community',
      title: 'Residents see the same numbers',
      text: 'A community association publishes maintenance status and expense reports from the same system that runs the work, which ended the monthly argument about the accounts.',
      tags: ['Service requests', 'Reports', 'Vendors', 'Audit'],
      image: '/site-assets/v3/residential.webp',
      alt: 'A residential community courtyard lit at dusk'
    },
    {
      kind: 'Mixed use',
      title: 'Energy, cost and comfort together',
      text: 'Meter readings feed both maintenance triggers and tenant billing, so a spike in usage becomes an inspection instead of a surprise invoice.',
      tags: ['Meters', 'Billing', 'Assets', 'Dashboard'],
      image: '/site-assets/v3/technician-phone.webp',
      alt: 'A technician reading an equipment label with a phone'
    }
  ];
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-solutions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-head">
      <span class="v3-eyebrow">Solutions</span>
      <h1>Different buildings. The same operating core.</h1>
      <p>The register, the job and the bill do not change between an office tower and a cold store. The configuration does.</p>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-solutions">
        @for (s of solutions; track s.name) {
          <article class="v3-solution">
            <img class="v3-solution-img" [src]="s.image" [alt]="s.alt" loading="lazy" />
            <div class="v3-solution-body">
              <h2>{{ s.name }}</h2>
              <p class="v3-solution-what">{{ s.what }}</p>
              <ul class="v3-list">
                @for (line of s.lines; track line) { <li>{{ line }}</li> }
              </ul>
            </div>
          </article>
        }
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Tell us what you manage.</h2>
        <p>We will show the same core configured for your building type.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/request-demo">Book a demo</a>
        <a class="v3-btn v3-btn-line" routerLink="/contact">Contact the team</a>
      </div>
    </section>
  `
})
export class SiteV3SolutionsComponent {
  readonly solutions = [
    {
      name: 'Office campuses',
      what: 'Multi-tower portfolios with shared services and tenant experience.',
      image: '/site-assets/v3/office-interior.webp',
      alt: 'People talking on a bright office floor',
      lines: ['Building and floor hierarchy with space allocation', 'Tenant portal and service requests with SLA', 'Visitor passes and meeting-room booking', 'Lease renewals and invoice reminders']
    },
    {
      name: 'Retail and malls',
      what: 'High footfall, strict uptime, many small tenants.',
      image: '/site-assets/v3/retail-mall.webp',
      alt: 'A shopping mall atrium at dusk',
      lines: ['Asset criticality and preventive plans', 'Vendor contracts and AMC expiry alerts', 'Metered utilities per space', 'Billing cycles and late-fee policy']
    },
    {
      name: 'Warehouses and industrial',
      what: 'Large footprints, few people on site, heavy equipment.',
      image: '/site-assets/v3/warehouse.webp',
      alt: 'A warehouse with loading bays at sunset',
      lines: ['Usage-based maintenance from meter readings', 'Inventory stores and purchase approvals', 'Inspection rounds with photo proof', 'Offline work on the floor']
    },
    {
      name: 'Co-working and managed offices',
      what: 'Fast fit-outs, frequent moves, on-demand services.',
      image: '/site-assets/v3/parking-bay.webp',
      alt: 'A clean parking bay with an electric charger',
      lines: ['Space availability and allocation wizard', 'Quotations and move-in dates', 'Recurring invoices per member', 'Service catalogue for members']
    },
    {
      name: 'Residential communities',
      what: 'Residents, common areas and a managing committee.',
      image: '/site-assets/v3/residential.webp',
      alt: 'A residential courtyard lit at dusk',
      lines: ['Common-area maintenance and complaints', 'Visitor management with QR passes', 'Vendor scorecards for housekeeping and security', 'Transparent expense reports']
    },
    {
      name: 'Education and healthcare',
      what: 'Compliance-heavy sites where proof matters.',
      image: '/site-assets/v3/visitor-desk.webp',
      alt: 'A visitor showing a pass at a reception desk',
      lines: ['Inspection templates with due dates', 'Document expiry and certificate alerts', 'Audit trail for every change', 'Role-based visibility for staff and contractors']
    }
  ];
}

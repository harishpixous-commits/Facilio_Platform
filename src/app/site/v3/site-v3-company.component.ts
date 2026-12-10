import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-company',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Company</span>
        <h1>We build the record a building deserves.</h1>
        <p>Facilio is the building operations platform from PIXOUS Technologies. Our team has run facilities, written maintenance systems and closed the books at month end. The product is the sum of those three views.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-about">
        <img src="/site-assets/v3/team-room.webp" alt="The Facilio product team in a working session" loading="lazy" />
        <div>
          <h2 style="font-size: 26px; margin-bottom: 14px;">Why we started</h2>
          <p style="color: var(--muted); line-height: 1.7; margin-bottom: 14px;">
            Most buildings already have data. It is in a register nobody updates, a job sheet on a clipboard
            and an invoice in a mailbox. The cost is not the software it replaces — it is the hours spent
            finding out what is true.
          </p>
          <p style="color: var(--muted); line-height: 1.7;">
            So we built one record per building and one console for every role. Nothing is a mock: a failed
            inspection raises a real job, the job takes real stock, the stock reaches a real invoice. If a
            number is shown, the API produced it for that person’s permissions.
          </p>
        </div>
      </div>
    </section>

    <section class="v3-section">
      <div class="v3-section-head">
        <span class="v3-eyebrow">How we work</span>
        <h2>Three rules we do not trade away.</h2>
      </div>
      <div class="v3-principles">
        <div class="v3-principle">
          <h3>Real data or nothing</h3>
          <p>No sample screens in the product. A demo uses a loaded database, and every list can be exported.</p>
        </div>
        <div class="v3-principle">
          <h3>Security is a feature</h3>
          <p>Permissions are checked in the API, not hidden in the interface. Out-of-scope records answer 404.</p>
        </div>
        <div class="v3-principle">
          <h3>Proof before promises</h3>
          <p>Every feature ships with a test that runs against a fresh database. If it is not tested, it is not done.</p>
        </div>
      </div>
    </section>

    <section class="v3-band">
      <div class="v3-band-inner">
        <div>
          <span class="v3-eyebrow v3-eyebrow-light">The product in numbers</span>
          <h2>Built from a working system, not a concept.</h2>
          <ul class="v3-steps">
            <li><span class="v3-step-n">01</span><div><h3>8 operating modules</h3><p>Assets, maintenance, inspections, leasing, billing, inventory, vendors and workplace.</p></div></li>
            <li><span class="v3-step-n">02</span><div><h3>6 role views</h3><p>Owner, manager, accountant, technician, viewer and tenant, each with its own limits.</p></div></li>
            <li><span class="v3-step-n">03</span><div><h3>1 database</h3><p>A single MySQL record, with migrations and an audit log that survive upgrades.</p></div></li>
          </ul>
        </div>
        <div class="v3-band-art">
          <img src="/site-assets/v3/facade-wide.webp" alt="A glass office facade at golden hour" loading="lazy" />
        </div>
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Work with the team that built it.</h2>
        <p>No reseller in the middle. The people who answer your call can change the product.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/contact">Contact us</a>
        <a class="v3-btn v3-btn-line" routerLink="/request-demo">Book a demo</a>
      </div>
    </section>
  `
})
export class SiteV3CompanyComponent {}

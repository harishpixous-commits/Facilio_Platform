import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-security',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Security and compliance</span>
        <h1>Your buildings' data stays yours.</h1>
        <p>Facilities data is sensitive: who is in the building, what it costs, what failed. The platform is built so that a screen never shows a number a role may not read, and every change leaves a trail.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-grid v3-grid-3">
        @for (c of controls; track c.title) {
          <article class="v3-card">
            <h3>{{ c.title }}</h3>
            <p>{{ c.text }}</p>
          </article>
        }
      </div>
    </section>

    <section class="v3-band">
      <div class="v3-band-inner">
        <div>
          <span class="v3-eyebrow v3-eyebrow-light">Data and hosting</span>
          <h2>Hosted where you choose, on a database you control.</h2>
          <ul class="v3-steps">
            <li><span class="v3-step-n">01</span><div><h3>Your database</h3><p>MySQL on your server or ours. Backups, restores and exports are yours to run.</p></div></li>
            <li><span class="v3-step-n">02</span><div><h3>Encryption</h3><p>TLS in transit. Encryption at rest on the database and file storage you choose.</p></div></li>
            <li><span class="v3-step-n">03</span><div><h3>Data export</h3><p>Every record leaves as CSV or JSON on request. No lock-in on your data.</p></div></li>
          </ul>
        </div>
        <div class="v3-band-art">
          <img src="/site-assets/v3/security-shield.webp" alt="A translucent security shield with SOC 2 and ISO 27001 certification badges" loading="lazy" />
        </div>
      </div>
    </section>

    <section class="v3-section">
      <div class="v3-section-head">
        <span class="v3-eyebrow">Compliance documents</span>
        <h2>What we can share.</h2>
      </div>
      <div class="v3-grid v3-grid-3">
        @for (d of docs; track d.title) {
          <article class="v3-card">
            <h3>{{ d.title }}</h3>
            <p>{{ d.text }}</p>
          </article>
        }
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Need a security review?</h2>
        <p>Send your questionnaire and we will answer it line by line, with the evidence attached.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/contact">Request the pack</a>
        <a class="v3-btn v3-btn-line" routerLink="/request-demo">Book a demo</a>
      </div>
    </section>
  `
})
export class SiteV3SecurityComponent {
  readonly controls = [
    { title: 'Six roles, enforced in the API', text: 'Owner, facility manager, accountant, technician, viewer and tenant. Permissions are checked on the server, so a screen never shows a number a role may not read.' },
    { title: 'Audit trail', text: 'Every create, edit and status change is recorded with who, when and from where. Exports leave the system ready for an auditor.' },
    { title: 'Multi-organisation', text: 'Each organisation is isolated. A user sees only the buildings and records their role allows.' },
    { title: 'Session and token control', text: 'Signed tokens with expiry. Revocation on sign-out. Failed attempts are rate limited.' },
    { title: 'Input validation', text: 'Every form field is validated and clipped on the server. File uploads are type and size checked.' },
    { title: 'Rate limiting', text: 'Public forms and the assistant are rate limited per connection to stop abuse.' }
  ];
  readonly docs = [
    { title: 'Security questionnaire', text: 'We answer standard questionnaires (CAIQ, SIG) line by line with evidence.' },
    { title: 'Data processing agreement', text: 'Available for customers who need it, with sub-processor list.' },
    { title: 'Backup and recovery', text: 'Backup schedule, restore test cadence and recovery targets, shared on request.' },
    { title: 'Vulnerability handling', text: 'Report a suspected issue by email; we acknowledge within one working day.' }
  ];
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-integrations',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Integrations</span>
        <h1>It works with what you already run.</h1>
        <p>Buildings come with their own systems. Facilio reads from them and writes back, so the console becomes the one record instead of another silo.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-grid v3-grid-3">
        @for (g of groups; track g.title) {
          <article class="v3-card">
            <h3>{{ g.title }}</h3>
            <p>{{ g.text }}</p>
            <ul class="v3-list">
              @for (i of g.items; track i) { <li>{{ i }}</li> }
            </ul>
          </article>
        }
      </div>
    </section>

    <section class="v3-band">
      <div class="v3-band-inner">
        <div>
          <span class="v3-eyebrow v3-eyebrow-light">How it connects</span>
          <h2>Read, write, or both — on your terms.</h2>
          <ul class="v3-steps">
            <li><span class="v3-step-n">01</span><div><h3>REST and webhooks</h3><p>A documented API with keys per organisation. Push events out or pull records in, with the same permission rules as the console.</p></div></li>
            <li><span class="v3-step-n">02</span><div><h3>File and meter feeds</h3><p>CSV, Excel and meter readings land on a schedule. Failed rows are listed, not swallowed.</p></div></li>
            <li><span class="v3-step-n">03</span><div><h3>Custom modules</h3><p>When a building needs a field we do not ship, add it to the module and it shows up in the API, the exports and the reports.</p></div></li>
          </ul>
        </div>
        <div class="v3-band-art">
          <img src="/site-assets/v3/operations-room.webp" alt="An operations team watching building status on one large display" loading="lazy" />
        </div>
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Have a system we should talk to?</h2>
        <p>Send the name of it and the data you want to move. We will tell you what already works and what needs a small build.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/contact">Ask about an integration</a>
        <a class="v3-btn v3-btn-line" routerLink="/request-demo">Book a demo</a>
      </div>
    </section>
  `
})
export class SiteV3IntegrationsComponent {
  readonly groups = [
    {
      title: 'Building systems (BMS)',
      text: 'Read meters, alarms and setpoints. Write back where the vendor allows it.',
      items: ['Modbus and BACnet gateways', 'Meter and sensor feeds', 'Alarm and event streams', 'Scheduled polling with retries']
    },
    {
      title: 'Finance and ERP',
      text: 'Move invoices, receipts and ledgers into the accounts system your finance team already uses.',
      items: ['Tally and Zoho Books', 'SAP and Oracle (via file or API)', 'GST and tax reports', 'Bank reconciliation exports']
    },
    {
      title: 'Identity and access',
      text: 'Single sign-on for staff and tenants, with the same role list as the console.',
      items: ['SSO via SAML and OIDC', 'SCIM user provisioning', 'Role mapping to console roles', 'Audit log of every access']
    },
    {
      title: 'Documents and storage',
      text: 'Certificates, photos and contracts stay where you keep them, linked to the asset or job.',
      items: ['S3 and Azure Blob', 'Google Drive and SharePoint', 'Signed, expiring links', 'Version history on attachments']
    },
    {
      title: 'Notifications',
      text: 'Send the right message to the right person on the channel they already read.',
      items: ['Email and SMS', 'WhatsApp business messages', 'Slack and Teams webhooks', 'Per-role and per-building rules']
    },
    {
      title: 'Maps and location',
      text: 'Find the asset, the technician and the building on one map.',
      items: ['Google Maps', 'Asset and technician positions', 'Geofenced check-ins', 'Offline map tiles on the phone']
    }
  ];
}

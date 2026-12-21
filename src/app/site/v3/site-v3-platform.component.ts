import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface PlatformAgent {
  name: string;
  summary: string;
  icon: string;
  bg: string;
}

@Component({
  selector: 'site-v3-platform',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  styles: [
    `
      :host { display: block; }
      .plat-hero-cta { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 28px; }
      .plat-modules { margin-top: 20px; }
      .plat-module { padding: 22px; }
      .plat-module h3 { margin-top: 0; }
      .plat-module p { margin: 0; }
      .plat-module-tag {
        display: inline-block; margin-bottom: 12px; padding: 3px 9px; border-radius: 99px;
        background: rgba(31, 94, 255, 0.08); color: var(--blue);
        font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      }
      .plat-agent { display: flex; flex-direction: column; }
      .plat-agent-head { display: flex; align-items: center; gap: 12px; }
      .plat-agent-icon {
        display: inline-flex; align-items: center; justify-content: center; flex: none;
        width: 38px; height: 38px; border-radius: 11px; color: #fff;
      }
      .plat-agent-icon svg { width: 19px; height: 19px; }
      .plat-agent h3 { margin: 0; font-size: 17px; }
      .plat-agent p { margin-top: 12px; }
      .plat-ai-note {
        display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
        gap: 16px 24px; margin-top: 24px; padding: 22px 24px;
        border: 1px solid var(--line); border-radius: var(--radius);
        background: linear-gradient(135deg, #f6f9ff, #ffffff);
      }
      .plat-ai-note p { margin: 0; max-width: 62ch; color: var(--muted); font-size: 14.5px; line-height: 1.6; }
      .plat-ai-note strong { display: block; margin-bottom: 4px; color: var(--ink); font-size: 15.5px; }
      .plat-ai-actions { display: flex; flex-wrap: wrap; gap: 10px; }
      .plat-ai-actions .v3-btn-solid { box-shadow: 0 8px 20px rgba(4, 7, 15, 0.16); }
    `
  ],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Platform</span>
        <h1>One system of record for the whole building.</h1>
        <p>Facilio joins the disciplines that usually live in separate tools: the asset register, the maintenance desk, the tenant file and the money. The console is the front end; the API and the database hold the truth.</p>
        <div class="plat-hero-cta">
          <a class="v3-btn v3-btn-solid" routerLink="/request-demo">Book a demo</a>
          <a class="v3-btn v3-btn-line" routerLink="/platform" fragment="ai">Meet the AI agents →</a>
        </div>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-art-frame" style="aspect-ratio: 21 / 9; position: relative;">
        <video muted playsinline autoplay loop [muted]="true"
               poster="/site-assets/v3/operations-room.webp"
               aria-hidden="true" tabindex="-1"
               style="width: 100%; height: 100%; object-fit: cover;">
          <source src="/site-assets/v3/building-timelapse.mp4" type="video/mp4" />
        </video>
      </div>
    </section>

    <section class="v3-section v3-section-tight" id="modules">
      <div class="v3-section-head">
        <span class="v3-eyebrow">The module map</span>
        <h2>Two desks, one building record.</h2>
        <p>Operations keeps the building running; property and money keeps the tenants and the rent roll honest. Both write to the same asset, space and company record.</p>
      </div>

      <div class="v3-split">
        <div>
          <h2>Operations</h2>
          <p>Work orders carry an SLA clock, a checklist, parts, labour and a cost approval. Preventive plans generate work by date or by meter reading. Inspections run on a phone and turn failed findings into jobs.</p>
          <ul class="v3-list">
            <li>Work orders with hold, resume and pause-aware SLA</li>
            <li>Preventive plans: calendar, usage and recurring inspections</li>
            <li>Asset hierarchy, meters, documents and QR labels</li>
            <li>Inventory: stores, stock ledger, purchase requests and orders</li>
            <li>Vendors, contracts and AMC renewal alerts</li>
          </ul>
        </div>
        <div>
          <h2>Property and money</h2>
          <p>The tenant file drives the lease, the lease drives the invoice, and the invoice drives the ledger. Space allocation, quotations and renewals sit on the same customer record.</p>
          <ul class="v3-list">
            <li>Buildings, floors, spaces and parking allocations</li>
            <li>Companies, contacts, leads and the sales pipeline</li>
            <li>Quotations with items, follow-ups and expiry</li>
            <li>Billing cycles, invoices, payments and receipts</li>
            <li>Double-entry ledger and trial balance</li>
          </ul>
        </div>
      </div>

      <div class="v3-grid plat-modules">
        @for (m of modules; track m.title) {
          <article class="v3-card plat-module">
            <span class="plat-module-tag">{{ m.tag }}</span>
            <h3>{{ m.title }}</h3>
            <p>{{ m.text }}</p>
          </article>
        }
      </div>
    </section>

    <section class="v3-section" id="ai">
      <div class="v3-section-head">
        <span class="v3-eyebrow"><span class="v3-dot"></span> Facilio AI</span>
        <h2>Eight agents. Zero manual steps.</h2>
        <p>Each agent owns one discipline end-to-end — intake, dispatch, compliance, invoicing, procurement, reporting, vendor follow-up and alarm triage — and acts on the same records your team sees.</p>
      </div>

      <div class="v3-grid">
        @for (a of agents; track a.name) {
          <article class="v3-card plat-agent">
            <div class="plat-agent-head">
              <span class="plat-agent-icon" [style.background]="a.bg" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"
                     stroke-linecap="round" stroke-linejoin="round"><path [attr.d]="a.icon" /></svg>
              </span>
              <h3>{{ a.name }} agent</h3>
            </div>
            <p>{{ a.summary }}</p>
          </article>
        }
      </div>

      <div class="plat-ai-note">
        <p>
          <strong>Agents read and write under the same permissions as your team.</strong>
          Every action lands in the audit log with the record it changed, so a manager can see what the agent did and why. Connect any MCP-ready assistant to the same building record.
        </p>
        <div class="plat-ai-actions">
          <a class="v3-btn v3-btn-solid v3-btn-sm" routerLink="/demos">See the agents in action</a>
          <a class="v3-btn v3-btn-line v3-btn-sm" routerLink="/integrations">Connect via MCP</a>
        </div>
      </div>
    </section>

    <section class="v3-section">
      <div class="v3-section-head">
        <span class="v3-eyebrow">Built for real operations</span>
        <h2>The details that decide whether a team keeps using it.</h2>
      </div>
      <div class="v3-grid v3-grid-3">
        <article class="v3-card"><h3>Scope by building</h3><p>A technician assigned to one tower cannot read another. The API answers 404 outside the scope, so nothing leaks through a list or an export.</p></article>
        <article class="v3-card"><h3>Offline My work</h3><p>Start, resume and complete survive a basement. Actions queue on the phone and send when the signal returns, with refusals reported.</p></article>
        <article class="v3-card"><h3>Audit everything</h3><p>Who changed what, before and after, from settings to a single meter reading. Export the log for an audit.</p></article>
        <article class="v3-card"><h3>Numbering that holds</h3><p>Work orders, invoices, receipts and passes come from atomic sequences, not from "last number plus one".</p></article>
        <article class="v3-card"><h3>Background jobs</h3><p>Nightly status, monthly bills, reminders, expiry alerts and exports run in the API and report their last and next run.</p></article>
        <article class="v3-card"><h3>Public surfaces</h3><p>A QR label, a visitor pass and a tenant portal — public pages that never expose the console.</p></article>
      </div>
    </section>

    <section class="v3-section">
      <div class="v3-split">
        <div class="v3-art-frame">
          <img src="/site-assets/v3/phone-work-order.webp" width="1600" height="900" loading="lazy"
               alt="A technician completing a work order checklist on a phone" />
        </div>
        <div>
          <span class="v3-eyebrow">In the field</span>
          <h2 style="margin-top: 14px;">The job is done where the fault is.</h2>
          <p>My work opens the jobs assigned to a role and a building. One tap starts the clock, a checklist proves the work, photos attach as evidence, and a scan opens the asset record. In a basement with no signal, the actions queue and send when the phone is back.</p>
          <ul class="v3-list">
            <li>Start, hold, resume and complete from a phone</li>
            <li>Checklists that block completion until done</li>
            <li>Parts and labour recorded against the job</li>
            <li>Offline queue with refusals reported</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="v3-band">
      <div class="v3-band-inner">
        <div>
          <span class="v3-eyebrow v3-eyebrow-light">Open by design</span>
          <h2>Every agent answers to the same record.</h2>
          <ul class="v3-steps">
            <li><span class="v3-step-n">01</span><div><h3>Model Context Protocol</h3><p>Any MCP-ready assistant can query buildings, work orders, leases and invoices in real time, inside the role and building scope you grant.</p></div></li>
            <li><span class="v3-step-n">02</span><div><h3>Role-aware API</h3><p>One documented API for the console, the phone and your own systems. Tokens carry a role and scope; nothing outside it is readable.</p></div></li>
            <li><span class="v3-step-n">03</span><div><h3>Audit and exports</h3><p>Every change writes a before-and-after record. Reports and exports run as background jobs with real CSV, Excel and PDF files.</p></div></li>
          </ul>
        </div>
        <div class="v3-band-art">
          <img src="/site-assets/v3/dashboard-mockup.webp" alt="Facilio operations dashboard on a large display" loading="lazy" />
          <div class="v3-band-chip">
            <i></i>
            <div>
              One record, every surface
              <span>Console · phone · tenant portal · API</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Map your portfolio to the modules.</h2>
        <p>Fifteen minutes with one building is enough to show where the hours go today.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/request-demo">Book a demo</a>
        <a class="v3-btn v3-btn-line" routerLink="/pricing">See pricing</a>
      </div>
    </section>
  `
})
export class SiteV3PlatformComponent {
  readonly modules = [
    { tag: 'Register', title: 'Assets', text: 'Hierarchy, meters, documents, QR labels and a public scan page — with warranty and AMC expiry alerts.' },
    { tag: 'Operations', title: 'Maintenance', text: 'Work orders with pause-aware SLA clocks, checklists, parts, labour and cost approval.' },
    { tag: 'Field', title: 'Inspections', text: 'Phone checklists with photo proof. Failed items turn into work orders with one tap.' },
    { tag: 'Property', title: 'Tenants & leasing', text: 'Companies, spaces, parking, quotations and renewals on one tenant file.' },
    { tag: 'Finance', title: 'Billing', text: 'Invoices, receipts, late fees and reminders, with a double-entry ledger behind them.' },
    { tag: 'Stores', title: 'Inventory', text: 'Stores, stock ledger, reorder points, purchase requests, orders and receipts.' },
    { tag: 'Partners', title: 'Vendors', text: 'Contracts, AMC renewals and a scorecard built from the jobs they actually did.' },
    { tag: 'Experience', title: 'Workplace', text: 'Visitor passes, room and desk booking, and the tenant service portal.' }
  ];

  readonly agents: PlatformAgent[] = [
    { name: 'Service intake', summary: 'Turns calls, emails and messages into prioritised work orders, 24/7.', bg: '#e87c3e', icon: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z' },
    { name: 'Service dispatch', summary: 'Matches every job to the right technician by skill, distance and SLA.', bg: '#6366f1', icon: 'M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085' },
    { name: 'Vendor coordination', summary: 'Briefs the vendor, compares quotes against contract rates and books the visit.', bg: '#0ea5e9', icon: 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z' },
    { name: 'Invoice processing', summary: 'Validates every invoice line against the PO, contract and completed work.', bg: '#a855f7', icon: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z' },
    { name: 'Building compliance', summary: 'Tracks certificates, inspections and readings against each rule before deadlines.', bg: '#16a34a', icon: 'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z' },
    { name: 'Procurement & sourcing', summary: 'Raises purchase requests from reorder points, compares quotes and routes approvals.', bg: '#f59e0b', icon: 'M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z' },
    { name: 'Reporting', summary: 'Answers plain-word questions from the same records and cites the source of every figure.', bg: '#3b82f6', icon: 'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z' },
    { name: 'Alarm & fault triage', summary: 'Classifies BMS alarms, suppresses false positives and opens the right job.', bg: '#ef4444', icon: 'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z' }
  ];
}

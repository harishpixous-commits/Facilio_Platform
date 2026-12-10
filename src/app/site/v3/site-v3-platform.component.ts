import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-platform',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Platform</span>
        <h1>One system of record for the whole building.</h1>
        <p>Facilio joins the disciplines that usually live in separate tools: the asset register, the maintenance desk, the tenant file and the money. The console is the front end; the API and the database hold the truth.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-art-frame">
        <img src="/site-assets/v3/operations-room.webp" width="1600" height="900" loading="lazy"
             alt="An operations team watching building status on one large display" style="aspect-ratio: 21 / 9;" />
      </div>
    </section>

    <section class="v3-section v3-section-tight" id="modules">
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
          <img src="/site-assets/v3/technician-phone.webp" width="1600" height="900" loading="lazy"
               alt="A technician checking an equipment label with a phone in a plant room" />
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
export class SiteV3PlatformComponent {}

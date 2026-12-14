import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteV3AiConsoleComponent } from './site-v3-ai-console.component';

@Component({
  selector: 'site-v3-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SiteV3AiConsoleComponent],
  templateUrl: './site-v3-home.component.html'
})
export class SiteV3HomeComponent {
  readonly modules = [
    { title: 'Assets', text: 'Register, hierarchy, meters, QR labels and the public scan page.', to: '/assets' },
    { title: 'Maintenance', text: 'Work orders with SLA clocks, checklists, parts, labour and approval.', to: '/maintenance' },
    { title: 'Inspections', text: 'Phone checklists, photo proof, failed items that raise work orders.', to: '/inspections' },
    { title: 'Tenants & leasing', text: 'Companies, spaces, allocations, quotations and renewals.', to: '/business-hub' },
    { title: 'Billing', text: 'Invoices, receipts, reminders and the money view per building.', to: '/billing' },
    { title: 'Inventory', text: 'Stores, stock ledger, purchase requests, orders and receipts.', to: '/inventory' },
    { title: 'Vendors', text: 'Contracts, AMC renewals and a scorecard built from real jobs.', to: '/vendors' },
    { title: 'Workplace', text: 'Visitor passes, room booking and the tenant service portal.', to: '/visitors' }
  ];

  readonly chain = [
    { step: '01', title: 'The fault', text: 'Rooftop unit 3 reports a fault code. The asset record already holds its service history, warranty and meter.', role: 'Technician' },
    { step: '02', title: 'The job', text: 'The code opens a work order with an SLA clock, a checklist and the parts it needs. Approval follows the cost rule.', role: 'Facility manager' },
    { step: '03', title: 'The cost', text: 'The part leaves the store and the hours are logged. Part and labour meet on one job cost line.', role: 'Accountant' },
    { step: '04', title: 'The bill', text: 'The cost reaches the ledger, and the tenant sees the service in the portal — not a surprise invoice.', role: 'Owner' }
  ];

  readonly agents = [
    {
      name: 'Service intake',
      role: 'Requests to work orders',
      video: '/site-assets/files/videos/helpdesk-ai/service-intake-hero.mp4',
      poster: '/site-assets/v3/ai/agent-service-intake.jpg',
      title: 'A request becomes a job before anyone reads it.',
      text: 'The agent reads the message, finds the requester, the location and the asset, then opens a work order with the right priority and the right trade.'
    },
    {
      name: 'Service dispatch',
      role: 'The right technician',
      video: '/site-assets/files/videos/helpdesk-ai/dispatch-hero.mp4',
      poster: '/site-assets/v3/ai/agent-dispatch.jpg',
      title: 'Dispatch weighs skill, distance and the SLA clock.',
      text: 'Every open job is matched to the technicians who can do it, who are free, and who are closest — so the first visit is the only visit.'
    },
    {
      name: 'Vendor coordination',
      role: 'Quotes and site access',
      video: '/site-assets/files/videos/helpdesk-ai/vendor-coordination-hero.mp4',
      poster: '/site-assets/v3/ai/agent-vendor.jpg',
      title: 'The vendor gets the scope, the gate code and the date.',
      text: 'The agent asks for quotes, compares them against the contract rate, books the visit and records the arrival against the job.'
    },
    {
      name: 'Invoice validation',
      role: 'Every line checked',
      video: '/site-assets/files/videos/finance-ai/invoice-validation-hero.mp4',
      poster: '/site-assets/v3/ai/agent-invoice.jpg',
      title: 'Invoices are audited before a rupee leaves.',
      text: 'The agent runs your rules on each invoice, passes the clean ones unopened, and returns the rest with every difference marked.'
    },
    {
      name: 'Building compliance',
      role: 'Evidence on file',
      video: '/site-assets/files/videos/compliance-ai/building-compliance-hero.mp4',
      poster: '/site-assets/v3/ai/agent-compliance.jpg',
      title: 'Compliance asks for proof, not promises.',
      text: 'Certificates, inspections and readings are collected against each rule, with the gap and the owner named before the deadline.'
    },
    {
      name: 'Reporting',
      role: 'Answers, not exports',
      video: '/site-assets/files/videos/reporting-ai/reporting-ai-hero.mp4',
      poster: '/site-assets/v3/ai/agent-reporting.jpg',
      title: 'Ask a question, get the building’s own numbers.',
      text: 'The agent reads the same records your team reads and answers with the building, the period and the source of every figure.'
    }
  ];

  readonly activeAgent = signal(0);
  readonly currentAgent = () => this.agents[this.activeAgent()];

  readonly activeLayer = signal(0);

  readonly platformLayers = [
    {
      key: 'ai',
      icon: '✨',
      title: 'Atom Suite of AI Agents',
      headline: 'Scale portfolio value without the operational chaos',
      text: 'Agents absorb intake, dispatch, vendor follow-up and invoice checks, so every new site runs as smoothly as the first.',
      tags: ['Service Dispatch', 'Building Compliance', 'Invoice Validation', 'Vendor Coordination'],
      link: '/platform',
      cta: 'Explore the AI Suite'
    },
    {
      key: 'modules',
      icon: '📊',
      title: 'Connected Operations Software',
      headline: 'Eight modules. One building record.',
      text: 'Operations, property and money share one set of records. A failed inspection becomes a work order, the work order consumes stock, the stock reaches an invoice.',
      tags: ['Assets & CMMS', 'Inspections', 'Leasing & Billing', 'Inventory'],
      link: '/platform',
      cta: 'See the modules'
    },
    {
      key: 'platform',
      icon: '🏛️',
      title: 'Facilio Platform',
      headline: 'The record every role reads from',
      text: 'Assets, tenants, leases and costs held once, audited on every change, and scoped by role. Property owners, facility managers, tenants and technicians all read from the same source.',
      tags: ['Property owners', 'Facility managers', 'Tenants', 'Technicians'],
      link: '/platform',
      cta: 'Learn about the platform'
    }
  ];

  readonly steps = [
    { n: '01', title: 'Connect', text: 'Load buildings, assets and tenants once. The register becomes the source of truth for every module.' },
    { n: '02', title: 'Operate', text: 'Technicians work from a phone. Managers see SLA risk before it becomes a complaint.' },
    { n: '03', title: 'Account', text: 'Leases, invoices and vendor costs land in one ledger, so a building has a profit line, not a folder.' }
  ];

  readonly trustLogos = [
    { name: 'Prestige Group' },
    { name: 'DLF' },
    { name: 'Brigade' },
    { name: 'Embassy' },
    { name: 'Godrej Properties' },
    { name: 'Sobha' },
    { name: 'Mahindra Lifespace' },
    { name: 'L&T Realty' },
    { name: 'Tata Housing' },
    { name: 'Puravankara' },
    { name: 'Salarpuria Sattva' },
    { name: 'RMZ Corp' }
  ];

  readonly metrics = [
    { before: '4–6 hrs', after: '< 15 min', label: 'Time to assign a work order' },
    { before: '3 spreadsheets', after: '1 record', label: 'Systems for one building' },
    { before: '72 hrs', after: '< 4 hrs', label: 'Invoice reconciliation time' },
    { before: 'Unknown', after: '94%', label: 'SLA compliance visibility' }
  ];

  readonly testimonials = [
    {
      text: 'We stopped asking which sheet was right. The building has one record now — the job, the part, the bill and the tenant all point at the same asset.',
      name: 'Rajesh K.',
      title: 'Facilities lead, commercial portfolio',
      initials: 'RK'
    },
    {
      text: 'Our technicians finish twice as many jobs per day because they never walk back to a desk. The offline mode was the moment they trusted the app.',
      name: 'Priya M.',
      title: 'Operations manager, residential campus',
      initials: 'PM'
    },
    {
      text: 'Invoice disputes dropped to near zero. The agent validates every line before anyone signs off, and the audit trail settles the rest.',
      name: 'Anil S.',
      title: 'Finance controller, mixed-use development',
      initials: 'AS'
    }
  ];

  readonly integrations = [
    { icon: '⚙', name: 'BMS / SCADA', desc: 'Read faults and meter values from any building management system.' },
    { icon: '⚡', name: 'IoT sensors', desc: 'Temperature, humidity, occupancy and energy in real time.' },
    { icon: '📧', name: 'Email & SMS', desc: 'Service requests arrive by email and become work orders.' },
    { icon: '📈', name: 'ERP / Tally', desc: 'Push invoices and receipts into your accounting system.' },
    { icon: '🔐', name: 'SSO / LDAP', desc: 'Single sign-on with your corporate directory.' },
    { icon: '📱', name: 'WhatsApp', desc: 'Tenant updates and technician alerts on WhatsApp.' }
  ];

  readonly securityBadges = [
    { icon: '🔒', label: 'Encrypted at rest', desc: 'AES-256 encryption for all stored data.' },
    { icon: '🛡️', label: 'TLS 1.3 in transit', desc: 'All traffic encrypted end-to-end.' },
    { icon: '📝', label: 'Full audit trail', desc: 'Every action logged with user, time and IP.' },
    { icon: '👤', label: 'Row-level security', desc: 'Roles see only the records they own.' }
  ];

  readonly faqs = [
    { q: 'How long does a typical rollout take?', a: 'Most teams go live in two to three weeks. We load your buildings and assets in the first session, and your team starts creating work orders the same day.' },
    { q: 'Can we start with just maintenance and add billing later?', a: 'Yes. Each module is independent. Most teams start with assets and maintenance, then add inspections, then billing. The same building record carries across all of them.' },
    { q: 'What happens to our existing data?', a: 'We import your asset register, tenant list and open work orders from spreadsheets or your current system. Nothing is lost, and historical records stay searchable.' },
    { q: 'How does role-based access work?', a: 'Facilio has six built-in roles with 150 permission keys. Each role controls what a user can see, edit and approve. A technician never sees revenue; a viewer never gets an edit button.' },
    { q: 'Is Facilio available on mobile?', a: 'Yes. The technician view is built for phones and works offline. Checklists, photos, QR scans and job status updates all work without a signal.' },
    { q: 'Do you offer a free trial?', a: 'We offer a guided demo with your own building data loaded into the system. Book a demo and we walk your team through a full month of operations.' }
  ];
}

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
      text: 'Handle requests as they arrive, 24/7. The agent turns calls, emails and messages into prioritised work orders.',
      demo: {
        woNum: 27,
        woTitle: 'Generator alarm and loss of main power',
        fields: [
          { label: 'Status', value: 'Created', urgent: false },
          { label: 'Requester', value: 'Dana Hughes', urgent: false },
          { label: 'Urgency', value: 'Emergency', urgent: true },
          { label: 'Location', value: 'City Centre Mall · Level 2', urgent: false },
          { label: 'Category', value: 'Electrical › Generator', urgent: false },
          { label: 'Source', value: 'Phone call', urgent: false }
        ]
      }
    },
    {
      name: 'Service dispatch',
      text: 'Match every job to the right technician based on skill, distance and the SLA clock — so the first visit is the only visit.',
      demo: {
        woNum: 28,
        woTitle: 'Chiller 2 high-pressure alarm',
        fields: [
          { label: 'Status', value: 'Dispatched', urgent: false },
          { label: 'Assigned to', value: 'Ravi K. (HVAC)', urgent: false },
          { label: 'Urgency', value: 'P1 — Critical', urgent: true },
          { label: 'Location', value: 'Tower One · Roof', urgent: false },
          { label: 'SLA', value: '2 hrs remaining', urgent: true },
          { label: 'Distance', value: '1.2 km away', urgent: false }
        ]
      }
    },
    {
      name: 'Vendor coordination',
      text: 'The vendor gets the scope, the gate code and the date. Quotes are compared against the contract rate automatically.',
      demo: {
        woNum: 31,
        woTitle: 'Annual fire system inspection',
        fields: [
          { label: 'Status', value: 'Vendor scheduled', urgent: false },
          { label: 'Vendor', value: 'SafeGuard Fire Systems', urgent: false },
          { label: 'Quote', value: '₹1,24,500', urgent: false },
          { label: 'Contract rate', value: '₹1,18,000', urgent: false },
          { label: 'Visit date', value: '18 Dec 2026', urgent: false },
          { label: 'Gate code', value: 'Sent to vendor', urgent: false }
        ]
      }
    },
    {
      name: 'Invoice processing',
      text: 'Every invoice line is validated against the contract, the PO and the work done. Clean invoices pass; exceptions are flagged.',
      demo: {
        woNum: 44,
        woTitle: 'Lift maintenance — quarterly service',
        fields: [
          { label: 'Invoice', value: 'INV-2026-0891', urgent: false },
          { label: 'Amount', value: '₹2,46,800', urgent: false },
          { label: 'PO match', value: 'Verified', urgent: false },
          { label: 'Rate check', value: 'Within contract', urgent: false },
          { label: 'Exceptions', value: '0 found', urgent: false },
          { label: 'Result', value: 'Auto-approved', urgent: false }
        ]
      }
    },
    {
      name: 'Building compliance',
      text: 'Certificates, inspections and readings are collected against each rule, with the gap and the owner named before the deadline.',
      demo: {
        woNum: 52,
        woTitle: 'Fire NOC renewal — Tower One',
        fields: [
          { label: 'Compliance', value: 'Fire safety', urgent: false },
          { label: 'Certificate', value: 'NOC #FD-2024-118', urgent: false },
          { label: 'Expiry', value: '31 Jan 2027', urgent: true },
          { label: 'Evidence', value: '4 of 6 collected', urgent: false },
          { label: 'Gap', value: 'Hydrant test pending', urgent: true },
          { label: 'Owner', value: 'FM — Suresh M.', urgent: false }
        ]
      }
    },
    {
      name: 'Procurement & sourcing',
      text: 'Reorder points trigger purchase requests. The agent collects quotes, compares vendors, and routes for approval.',
      demo: {
        woNum: 67,
        woTitle: 'HVAC filter restock — 50 units',
        fields: [
          { label: 'Item', value: 'MERV-13 filter 24×24', urgent: false },
          { label: 'Stock', value: '4 remaining', urgent: true },
          { label: 'Reorder point', value: '10 units', urgent: false },
          { label: 'Best quote', value: '₹18,750 (AirTech)', urgent: false },
          { label: 'Quotes received', value: '3 of 3', urgent: false },
          { label: 'Status', value: 'Pending approval', urgent: false }
        ]
      }
    },
    {
      name: 'Reporting',
      text: 'Ask a question in plain words. The agent reads the same records your team reads and answers with the source of every figure.',
      demo: {
        woNum: 0,
        woTitle: 'Monthly operations summary — Nov 2026',
        fields: [
          { label: 'Work orders', value: '142 closed', urgent: false },
          { label: 'SLA met', value: '94.3%', urgent: false },
          { label: 'Avg resolution', value: '4.2 hours', urgent: false },
          { label: 'Top category', value: 'HVAC (38%)', urgent: false },
          { label: 'Cost', value: '₹12,48,600', urgent: false },
          { label: 'Trend', value: '↓ 12% vs Oct', urgent: false }
        ]
      }
    },
    {
      name: 'Alarm & fault triage',
      text: 'BMS alarms are classified, deduplicated and routed. False positives are suppressed; real faults become work orders.',
      demo: {
        woNum: 73,
        woTitle: 'AHU-7 supply air temperature fault',
        fields: [
          { label: 'Alarm', value: 'High supply temp', urgent: true },
          { label: 'Asset', value: 'AHU-7 · Tower Two', urgent: false },
          { label: 'Classification', value: 'Real fault', urgent: true },
          { label: 'Similar alarms', value: '3 suppressed', urgent: false },
          { label: 'Action', value: 'WO created', urgent: false },
          { label: 'Priority', value: 'P2 — High', urgent: true }
        ]
      }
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

  readonly mcpNodes = {
    left: [
      { name: 'Claude', icon: '🟣' },
      { name: 'ChatGPT', icon: '🟢' },
      { name: 'Gemini', icon: '🔵' }
    ],
    right: [
      { name: 'Microsoft Copilot', icon: '🔷' },
      { name: 'Cursor', icon: '⚡' },
      { name: 'Any MCP-ready assistant', icon: '🔗', dashed: true }
    ]
  };

  readonly mcpSteps = [
    { n: '01', title: 'Get instant answers', text: 'Ask about any building, work order or lease from the AI you already use. Facilio answers with live data.' },
    { n: '02', title: 'Update work from chat', text: 'Create a work order, change a status or pull a report — without leaving your assistant.' },
    { n: '03', title: 'Secure from the first query', text: 'Every call runs through Facilio permissions. The assistant sees only what your role allows.' }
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

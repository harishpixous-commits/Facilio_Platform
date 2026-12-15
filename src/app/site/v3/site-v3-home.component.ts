import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteV3AiConsoleComponent } from './site-v3-ai-console.component';
import { AgentAnimationsService } from '../behaviors/agent-animations.service';

/** The old facilio.com agent animations draw the old sparkle icon in these slots. */
const OLD_AGENT_ICON = '.ial-sd, .dal-ai, .vca-ai, .ica-ai, .cpa-ai, .pra-ai, .rpa-ai, .trg-ai';
const ORB_ICON_HTML =
  '<span class="v3-orb v3-ai-orb" aria-hidden="true">' +
    '<span class="v3-orb-fluid">' +
      '<span class="v3-orb-blob v3-orb-a"></span>' +
      '<span class="v3-orb-blob v3-orb-b"></span>' +
      '<span class="v3-orb-blob v3-orb-c"></span>' +
      '<span class="v3-orb-blob v3-orb-d"></span>' +
    '</span>' +
    '<svg class="v3-orb-star" viewBox="0 0 16 16">' +
      '<path d="M8 0C8.7 5.1 10.9 7.3 16 8C10.9 8.7 8.7 10.9 8 16C7.3 10.9 5.1 8.7 0 8C5.1 7.3 7.3 5.1 8 0Z" fill="#fff" />' +
    '</svg>' +
  '</span>';

/** Swaps every old sparkle icon inside the animation for the new Facilio orb. */
function swapAgentIcons(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>(OLD_AGENT_ICON).forEach(el => {
    if (el.classList.contains('v3-ai-icon-swapped')) { return; }
    el.classList.add('v3-ai-icon-swapped');
    el.style.background = 'transparent';
    el.style.boxShadow = 'none';
    el.innerHTML = ORB_ICON_HTML;
  });
}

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

  readonly agentIcons: Record<string, { d: string; bg: string }> = {
    'Service intake': { d: 'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z', bg: '#e87c3e' },
    'Service dispatch': { d: 'M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085', bg: '#6366f1' },
    'Vendor coordination': { d: 'M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z', bg: '#0ea5e9' },
    'Invoice processing': { d: 'M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z', bg: '#a855f7' },
    'Building compliance': { d: 'M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z', bg: '#16a34a' },
    'Procurement & sourcing': { d: 'M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z', bg: '#f59e0b' },
    'Reporting': { d: 'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z', bg: '#3b82f6' },
    'Alarm & fault triage': { d: 'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z', bg: '#ef4444' }
  };

  readonly agents = [
    {
      name: 'Service intake',
      video: 'helpdesk-ai/service-intake-hero',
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
      video: 'helpdesk-ai/dispatch-hero',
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
      video: 'helpdesk-ai/vendor-coordination-hero',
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
      video: 'finance-ai/invoice-validation-hero',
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
      video: 'compliance-ai/building-compliance-hero',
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
      video: '',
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
      video: 'reporting-ai/reporting-ai-hero',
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
      video: '',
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

  /** The old site's agent animation in the stage. It restarts when the tab changes. */
  private readonly animations = inject(AgentAnimationsService);
  private readonly stageAnim = viewChild<ElementRef<HTMLElement>>('stageAnim');

  constructor() {
    effect(onCleanup => {
      const index = this.activeAgent();
      const host = this.stageAnim()?.nativeElement;
      if (!host) { return; }
      let cancelled = false;
      let stop: (() => void) | undefined;
      let observer: MutationObserver | undefined;
      host.innerHTML = '';

      this.animations.mountAgent(host, index).then(cleanup => {
        if (cancelled) { cleanup(); return; }
        stop = cleanup;
        swapAgentIcons(host);
        // The animation rewrites some of its own markup; keep the new orb in place.
        observer = new MutationObserver(() => swapAgentIcons(host));
        observer.observe(host, { childList: true, subtree: true });
      });

      onCleanup(() => {
        cancelled = true;
        observer?.disconnect();
        stop?.();
        host.innerHTML = '';
      });
    });
  }

  readonly activeLayer = signal(0);

  readonly platformLayers = [
    {
      key: 'ai',
      icon: '✨',
      title: 'Facilio AI Agents',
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
      { name: 'Claude', icon: '/site-assets/images/homepage-2026/mcp/claude.svg' },
      { name: 'ChatGPT', icon: '/site-assets/images/homepage-2026/mcp/chatgpt.svg' },
      { name: 'Gemini', icon: '/site-assets/images/homepage-2026/mcp/gemini.svg' }
    ],
    right: [
      { name: 'Microsoft Copilot', icon: '/site-assets/images/homepage-2026/mcp/copilot.svg' },
      { name: 'Cursor', icon: '/site-assets/images/homepage-2026/mcp/cursor.svg' },
      { name: 'Any MCP-ready assistant', icon: '', dashed: true }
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

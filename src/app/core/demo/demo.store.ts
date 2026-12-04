import { Injectable, computed, signal } from '@angular/core';

export interface DemoAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  role: string;
  product: string;
  summary: string;
}

export interface DemoProduct {
  id: string;
  name: string;
  tagline: string;
  description: string;
  price: number;
  unit: string;
  icon: string;
  highlights: string[];
  accountEmail: string;
}

export type DemoStatus = 'pending' | 'scheduled' | 'completed' | 'cancelled';
export type PaymentProvider = 'razorpay' | 'payment-link' | 'manual' | 'test';

export interface DemoRequest {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  source: string;
  interest: string;
  note: string;
  status: DemoStatus;
  createdAt: string;
  scheduledAt?: string;
  accountEmail?: string;
  accessCode?: string;
  accessExpiresAt?: string;
  accessUsedAt?: string;
}

export interface PaymentSettings {
  provider: PaymentProvider;
  keyId: string;
  keySecret: string;
  paymentLink: string;
  currency: 'INR' | 'USD' | 'AED' | 'GBP';
  demoMinutes: number;
  businessName: string;
  supportEmail: string;
  notes: string;
  prices: Record<string, number>;
  updatedAt?: string;
}

export interface CheckoutItem {
  id: string;
  name: string;
  price: number;
  unit: string;
}

export interface ProductOrder {
  id: string;
  itemId: string;
  itemName: string;
  unit: string;
  plan: string;
  seats: number;
  total: number;
  name: string;
  email: string;
  company: string;
  paymentProvider: PaymentProvider;
  paymentRef?: string;
  status: 'pending' | 'paid' | 'cancelled';
  createdAt: string;
  paidAt?: string;
}

export interface DemoSession {
  account: DemoAccount;
  mode: 'demo' | 'paid';
  startedAt: string;
  expiresAt?: string;
  orderId?: string;
}

export interface DemoRequestInput {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  source: string;
  interest: string;
  note: string;
}

interface DemoState {
  requests: DemoRequest[];
  orders: ProductOrder[];
  settings: PaymentSettings;
  session: DemoSession | null;
}

const KEY = 'facilio.demo.v2';
const DAY = 86_400_000;

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { id: 'owner', name: 'Aarav Menon', email: 'demo.owner@facilio.dev', password: 'Owner@2026', role: 'Owner', product: 'Full platform', summary: 'Everything, including billing, roles and organisation settings.' },
  { id: 'fm', name: 'Diya Sharma', email: 'demo.fm@facilio.dev', password: 'Facility@2026', role: 'Facility Manager', product: 'AI Maintenance Insights', summary: 'Buildings, spaces, parking, assets and maintenance workflows.' },
  { id: 'accountant', name: 'Rohan Iyer', email: 'demo.accountant@facilio.dev', password: 'Ledger@2026', role: 'Accountant', product: 'Quotation Copilot', summary: 'Quotations, billing, payments and the double-entry ledger.' },
  { id: 'technician', name: 'Meera Krishnan', email: 'demo.tech@facilio.dev', password: 'Fixit@2026', role: 'Technician', product: 'AI Dispatch Agent', summary: 'Only the assigned work orders, checklists and approvals.' },
  { id: 'viewer', name: 'Kabir Nair', email: 'demo.viewer@facilio.dev', password: 'Viewer@2026', role: 'Viewer', product: 'AI Reporting Copilot', summary: 'Read-only dashboards, reports and portfolio insights.' }
];

export const DEMO_PRODUCTS: DemoProduct[] = [
  { id: 'service-intake', name: 'Service intake agent', tagline: 'Every request captured, classified and routed', description: 'Reads email, WhatsApp, forms, calls and QR requests, classifies the issue and opens a complete service request without manual triage.', price: 18000, unit: 'per workspace / month', icon: 'pi-inbox', highlights: ['Omnichannel request capture', 'Category and priority detection', 'Duplicate and spam filtering'], accountEmail: 'demo.fm@facilio.dev' },
  { id: 'service-dispatch', name: 'Service dispatch agent', tagline: 'The right technician, first time', description: 'Matches skills, availability, SLA and location, assigns the work order and keeps the technician and requester updated.', price: 22000, unit: 'per workspace / month', icon: 'pi-send', highlights: ['Skill and SLA-based assignment', 'Travel-aware scheduling', 'Automatic status updates'], accountEmail: 'demo.tech@facilio.dev' },
  { id: 'vendor-coordination', name: 'Vendor coordination agent', tagline: 'Vendors chased, quotes compared', description: 'Requests quotes, compares vendors, follows up on delivery and keeps purchase orders and service records in sync.', price: 15000, unit: 'per workspace / month', icon: 'pi-users', highlights: ['Quote requests and comparison', 'Delivery follow-ups', 'Vendor scorecards'], accountEmail: 'demo.fm@facilio.dev' },
  { id: 'invoice-processing', name: 'Invoice processing agent', tagline: 'Invoices matched before they are paid', description: 'Extracts invoice lines, matches them to the PO and service entry, and flags price, tax and quantity exceptions for approval.', price: 20000, unit: 'per workspace / month', icon: 'pi-file-edit', highlights: ['Invoice data extraction', 'Three-way matching', 'Exception approval routing'], accountEmail: 'demo.accountant@facilio.dev' },
  { id: 'building-compliance', name: 'Building compliance agent', tagline: 'Stay audit-ready all year', description: 'Tracks statutory inspections, collects evidence and gives every building a live compliance score with the gaps that need action.', price: 19000, unit: 'per workspace / month', icon: 'pi-shield', highlights: ['Inspection calendars', 'Evidence collection', 'Live compliance scoring'], accountEmail: 'demo.owner@facilio.dev' },
  { id: 'procurement-sourcing', name: 'Procurement & sourcing agent', tagline: 'Reorder before the shelf is empty', description: 'Watches parts and consumption, recommends reorder points and sources the best supplier against budget and lead time.', price: 17000, unit: 'per workspace / month', icon: 'pi-shopping-cart', highlights: ['Reorder point recommendations', 'Supplier comparison', 'Budget checks before PO'], accountEmail: 'demo.accountant@facilio.dev' },
  { id: 'reporting-agent', name: 'Reporting agent', tagline: 'Ask the portfolio a question', description: 'Answers natural-language questions across buildings, leases, billing and maintenance, then builds the chart and schedules the export.', price: 14000, unit: 'per workspace / month', icon: 'pi-chart-bar', highlights: ['Natural-language questions', 'Cross-module answers', 'Scheduled exports and alerts'], accountEmail: 'demo.viewer@facilio.dev' },
  { id: 'alarm-triage', name: 'Alarm and fault triage agent', tagline: 'From alarm to work order in seconds', description: 'Correlates BMS and equipment alarms, suppresses noise, diagnoses the likely fault and raises the right work order with context.', price: 21000, unit: 'per workspace / month', icon: 'pi-bell', highlights: ['Alarm correlation', 'False-alarm suppression', 'Work order with diagnostics'], accountEmail: 'demo.tech@facilio.dev' }
];

export const DEMO_PLANS: DemoProduct[] = [
  { id: 'plan-starter', name: 'Starter workspace', tagline: 'One portfolio, up to 25 users', description: 'The full platform for a single property team with all eight AI agents and standard support.', price: 25000, unit: 'per workspace / month', icon: 'pi-box', highlights: ['1 building or portfolio', 'Up to 25 users', 'All eight AI agents'], accountEmail: 'demo.owner@facilio.dev' },
  { id: 'plan-growth', name: 'Growth workspace', tagline: 'Multi-site operations at scale', description: 'Unlimited buildings, 100 users, priority AI usage, audit exports and a named success manager.', price: 65000, unit: 'per workspace / month', icon: 'pi-chart-line', highlights: ['Unlimited buildings', 'Up to 100 users', 'Priority AI usage'], accountEmail: 'demo.owner@facilio.dev' },
  { id: 'plan-enterprise', name: 'Enterprise', tagline: 'Your controls, your cloud', description: 'Unlimited users, SSO, private AI deployment, custom SLAs and a dedicated solution architect.', price: 150000, unit: 'per workspace / month', icon: 'pi-building', highlights: ['Unlimited users and SSO', 'Private AI deployment', 'Dedicated solution architect'], accountEmail: 'demo.owner@facilio.dev' }
];

function defaultSettings(): PaymentSettings {
  return {
    provider: 'test',
    keyId: '',
    keySecret: '',
    paymentLink: '',
    currency: 'INR',
    demoMinutes: 20,
    businessName: 'Facilio by PIXOUS',
    supportEmail: 'sales@facilio.dev',
    notes: 'Demo access opens the assigned account for a limited time. A paid order keeps the workspace active.',
    prices: {},
    updatedAt: undefined
  };
}

function seedState(): DemoState {
  const created = new Date(Date.now() - 3 * DAY).toISOString();
  const scheduledAt = new Date(Date.now() + DAY);
  scheduledAt.setHours(10, 30, 0, 0);
  const expires = new Date(Date.now() + 7 * DAY).toISOString();
  return {
    requests: [
      { id: 'FPX-R-1042', firstName: 'Nisha', lastName: 'Raman', email: 'nisha@northgate.example', phone: '+91 98400 12345', company: 'NorthGate Properties', source: 'LinkedIn', interest: 'AI Maintenance Insights', note: 'Two towers, 180 assets. Wants to see preventive scheduling.', status: 'pending', createdAt: created },
      { id: 'FPX-R-1043', firstName: 'Karthik', lastName: 'Subramani', email: 'karthik@meridian.example', phone: '+91 90000 22118', company: 'Meridian Facilities', source: 'Google Search', interest: 'AI Dispatch Agent', note: 'Demo pre-scheduled for testing. Use code FAC-TEST once.', status: 'scheduled', createdAt: created, scheduledAt: scheduledAt.toISOString(), accountEmail: 'demo.fm@facilio.dev', accessCode: 'FAC-TEST', accessExpiresAt: expires }
    ],
    orders: [],
    settings: defaultSettings(),
    session: null
  };
}

@Injectable({ providedIn: 'root' })
export class DemoStore {
  readonly accounts = DEMO_ACCOUNTS;
  readonly products = DEMO_PRODUCTS;
  readonly plans = DEMO_PLANS;

  private state = signal<DemoState>(this.load());

  readonly requests = computed(() => this.state().requests);
  readonly orders = computed(() => this.state().orders);
  readonly settings = computed(() => this.state().settings);
  readonly session = computed(() => this.state().session);

  readonly pendingCount = computed(() => this.requests().filter(r => r.status === 'pending').length);
  readonly scheduledCount = computed(() => this.requests().filter(r => r.status === 'scheduled').length);
  readonly completedCount = computed(() => this.requests().filter(r => r.status === 'completed').length);
  readonly paidOrders = computed(() => this.orders().filter(o => o.status === 'paid').length);
  readonly orderCount = computed(() => this.orders().length);

  constructor() {
    window.addEventListener('storage', event => {
      if (event.key === KEY) this.state.set(this.load());
    });
  }

  private load(): DemoState {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DemoState>;
        if (Array.isArray(parsed.requests) && Array.isArray(parsed.orders)) {
          return {
            requests: parsed.requests,
            orders: parsed.orders,
            settings: { ...defaultSettings(), ...(parsed.settings ?? {}) },
            session: parsed.session ?? null
          };
        }
      }
    } catch {
      /* corrupted storage falls back to the seed */
    }
    return seedState();
  }

  private save() {
    localStorage.setItem(KEY, JSON.stringify(this.state()));
  }

  priceOf(item: { id: string; price: number }): number {
    return this.state().settings.prices[item.id] ?? item.price;
  }

  findRequest(id: string): DemoRequest | undefined {
    return this.requests().find(request => request.id === id);
  }

  account(email: string | undefined): DemoAccount | undefined {
    if (!email) return undefined;
    return this.accounts.find(account => account.email.toLowerCase() === email.toLowerCase());
  }

  createRequest(input: DemoRequestInput): DemoRequest {
    const request: DemoRequest = {
      id: this.newId('FPX-R'),
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: input.email.trim(),
      phone: input.phone.trim(),
      company: input.company.trim(),
      source: input.source,
      interest: input.interest,
      note: input.note.trim(),
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    this.state.update(state => ({ ...state, requests: [request, ...state.requests] }));
    this.save();
    return request;
  }

  schedule(id: string, when: string, accountEmail: string): DemoRequest | null {
    const account = this.account(accountEmail);
    if (!account) return null;
    const code = this.newCode();
    let updated: DemoRequest | null = null;
    this.state.update(state => ({
      ...state,
      requests: state.requests.map(request => {
        if (request.id !== id) return request;
        updated = { ...request, status: 'scheduled', scheduledAt: when, accountEmail: account.email, accessCode: code, accessExpiresAt: new Date(Date.now() + 2 * DAY).toISOString(), accessUsedAt: undefined };
        return updated;
      })
    }));
    this.save();
    return updated;
  }

  reissueAccess(id: string): DemoRequest | null {
    const existing = this.findRequest(id);
    if (!existing) return null;
    const code = this.newCode();
    let updated: DemoRequest | null = null;
    this.state.update(state => ({
      ...state,
      requests: state.requests.map(request => {
        if (request.id !== id) return request;
        updated = { ...request, status: 'scheduled', accessCode: code, accessExpiresAt: new Date(Date.now() + 2 * DAY).toISOString(), accessUsedAt: undefined };
        return updated;
      })
    }));
    this.save();
    return updated;
  }

  setStatus(id: string, status: DemoStatus) {
    this.state.update(state => ({
      ...state,
      requests: state.requests.map(request => (request.id === id ? { ...request, status } : request))
    }));
    this.save();
  }

  redeem(rawCode: string):
    | { ok: true; request: DemoRequest; account: DemoAccount }
    | { ok: false; error: string } {
    const code = rawCode.trim().toUpperCase();
    if (!code) return { ok: false, error: 'Enter the one-time demo code from your email.' };
    const request = this.requests().find(item => (item.accessCode ?? '').toUpperCase() === code);
    if (!request) return { ok: false, error: 'That code is not recognised. Check the email our team sent you.' };
    if (request.accessUsedAt) return { ok: false, error: 'This one-time code has already been used. Ask your account manager to reissue it.' };
    if (request.status === 'cancelled') return { ok: false, error: 'This demo was cancelled. Book a new demo and we will assign a fresh code.' };
    if (request.accessExpiresAt && new Date(request.accessExpiresAt).getTime() < Date.now()) return { ok: false, error: 'This demo code has expired. Ask your account manager to reissue it.' };
    const account = this.account(request.accountEmail);
    if (!account) return { ok: false, error: 'No demo account is assigned yet. Your account manager will confirm shortly.' };
    return { ok: true, request, account };
  }

  consumeAccess(requestId: string): DemoRequest | null {
    let consumed: DemoRequest | null = null;
    this.state.update(state => ({
      ...state,
      requests: state.requests.map(request => {
        if (request.id !== requestId) return request;
        consumed = { ...request, status: 'completed', accessUsedAt: new Date().toISOString() };
        return consumed;
      })
    }));
    this.save();
    return consumed;
  }

  startDemo(account: DemoAccount) {
    const settings = this.state().settings;
    const started = Date.now();
    const minutes = Math.max(1, Math.round(settings.demoMinutes));
    this.state.update(state => ({
      ...state,
      session: { account, mode: 'demo', startedAt: new Date(started).toISOString(), expiresAt: new Date(started + minutes * 60_000).toISOString() }
    }));
    this.save();
  }

  startPaid(order: ProductOrder) {
    const account: DemoAccount = { id: 'paid', name: order.name, email: order.email, password: '', role: 'Customer workspace', product: order.itemName, summary: `${order.itemName} · paid workspace` };
    this.state.update(state => ({
      ...state,
      session: { account, mode: 'paid', startedAt: new Date().toISOString(), orderId: order.id }
    }));
    this.save();
  }

  endSession() {
    this.state.update(state => ({ ...state, session: null }));
    this.save();
  }

  expired(session: DemoSession | null = this.session()): boolean {
    if (!session || session.mode !== 'demo' || !session.expiresAt) return false;
    return new Date(session.expiresAt).getTime() <= Date.now();
  }

  remainingSeconds(session: DemoSession | null = this.session()): number {
    if (!session || session.mode !== 'demo' || !session.expiresAt) return 0;
    return Math.max(0, Math.ceil((new Date(session.expiresAt).getTime() - Date.now()) / 1000));
  }

  updateSettings(patch: Partial<PaymentSettings>) {
    this.state.update(state => ({
      ...state,
      settings: { ...state.settings, ...patch, demoMinutes: Math.max(1, Math.round(patch.demoMinutes ?? state.settings.demoMinutes)), updatedAt: new Date().toISOString() }
    }));
    this.save();
  }

  purchase(item: CheckoutItem, seats: number, name: string, email: string, company: string): ProductOrder {
    const count = Math.max(1, Math.round(seats));
    const order: ProductOrder = {
      id: this.newId('FPX-O'),
      itemId: item.id,
      itemName: item.name,
      unit: item.unit,
      plan: 'monthly',
      seats: count,
      total: this.priceOf(item) * count,
      name: name.trim(),
      email: email.trim(),
      company: company.trim(),
      paymentProvider: this.state().settings.provider,
      status: 'pending',
      createdAt: new Date().toISOString()
    };
    this.state.update(state => ({ ...state, orders: [order, ...state.orders] }));
    this.save();
    return order;
  }

  completeOrder(id: string, paymentRef = ''): ProductOrder | null {
    let paid: ProductOrder | null = null;
    this.state.update(state => ({
      ...state,
      orders: state.orders.map(order => {
        if (order.id !== id) return order;
        paid = { ...order, status: 'paid', paidAt: new Date().toISOString(), paymentRef: paymentRef || order.paymentRef };
        return paid;
      })
    }));
    this.save();
    return paid;
  }

  setOrderStatus(id: string, status: 'pending' | 'paid' | 'cancelled') {
    this.state.update(state => ({
      ...state,
      orders: state.orders.map(order => (order.id === id ? { ...order, status, paidAt: status === 'paid' ? new Date().toISOString() : order.paidAt } : order))
    }));
    this.save();
  }

  activateOrder(id: string): ProductOrder | null {
    const order = this.orders().find(item => item.id.toLowerCase() === id.trim().toLowerCase());
    if (!order || order.status !== 'paid') return null;
    this.startPaid(order);
    return order;
  }

  resetDemoData() {
    const session = this.state().session;
    this.state.set({ ...seedState(), session });
    this.save();
  }

  private newId(prefix: string): string {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
  }

  private newCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    let code = 'FAC-';
    for (const byte of bytes) code += alphabet[byte % alphabet.length];
    return code;
  }
}

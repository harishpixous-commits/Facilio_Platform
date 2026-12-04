import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { DemoRequest, DemoStore, PaymentProvider, PaymentSettings } from '../../../core/demo/demo.store';

type Tab = 'requests' | 'orders' | 'settings';

@Component({
  selector: 'app-demo-sales',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="sales-page">
      <div class="page-header">
        <div>
          <h1>Demo and payments</h1>
          <p>Schedule demo requests, issue one-time access and configure how customers pay.</p>
        </div>
        <a class="back" routerLink="/app/settings"><i class="pi pi-arrow-left"></i> Settings</a>
      </div>

      <div class="stats">
        <div class="stat"><span>Pending requests</span><b>{{ store.pendingCount() }}</b><small>Waiting for a slot</small></div>
        <div class="stat"><span>Scheduled</span><b>{{ store.scheduledCount() }}</b><small>Code issued, not opened</small></div>
        <div class="stat"><span>Demos completed</span><b>{{ store.completedCount() }}</b><small>One-time code used</small></div>
        <div class="stat"><span>Paid workspaces</span><b>{{ store.paidOrders() }}</b><small>Across {{ store.orderCount() }} orders</small></div>
      </div>

      <div class="tabs">
        <button type="button" [class.active]="tab() === 'requests'" (click)="tab.set('requests')">
          Demo requests <span>{{ store.requests().length }}</span>
        </button>
        <button type="button" [class.active]="tab() === 'orders'" (click)="tab.set('orders')">
          Product orders <span>{{ store.orders().length }}</span>
        </button>
        <button type="button" [class.active]="tab() === 'settings'" (click)="tab.set('settings')">
          Payment settings
        </button>
      </div>

      @if (tab() !== 'settings') {
        <div class="toolbar">
          <div class="search"><i class="pi pi-search"></i><input type="search" placeholder="Search by name, company or code"
            [ngModel]="query()" (ngModelChange)="query.set($event)" /></div>
          <span>Session length: <b>{{ store.settings().demoMinutes }} min</b> · Demo code valid 48 h</span>
        </div>
      }

      @if (tab() === 'requests') {
        @if (scheduling()) {
          <div class="schedule-panel">
            <div>
              <h3>Schedule {{ schedulingName() }}</h3>
              <p>Pick a slot and the demo account. A one-time code is generated for the customer email.</p>
            </div>
            <div class="schedule-grid">
              <label>Date and time<input type="datetime-local" [ngModel]="scheduleWhen()" (ngModelChange)="scheduleWhen.set($event)" /></label>
              <label>Demo account
                <select [ngModel]="scheduleAccount()" (ngModelChange)="scheduleAccount.set($event)">
                  @for (account of store.accounts; track account.email) {
                    <option [value]="account.email">{{ account.name }} · {{ account.role }} · {{ account.product }}</option>
                  }
                </select>
              </label>
            </div>
            <div class="schedule-actions">
              <button class="btn-dark" type="button" (click)="saveSchedule()">Create slot and code</button>
              <button class="btn-ghost" type="button" (click)="scheduling.set(null)">Cancel</button>
            </div>
          </div>
        }

        @for (request of filteredRequests(); track request.id) {
          <article class="request" [class]="'is-' + request.status">
            <div class="request-top">
              <div class="who">
                <div class="avatar">{{ initials(request) }}</div>
                <div>
                  <h3>{{ request.firstName }} {{ request.lastName }}</h3>
                  <p>{{ request.company }} · {{ request.email }}</p>
                </div>
              </div>
              <span class="badge" [class]="request.status">{{ statusLabel(request.status) }}</span>
            </div>

            <div class="request-meta">
              <span><i class="pi pi-phone"></i> {{ request.phone || 'No phone' }}</span>
              <span><i class="pi pi-sparkles"></i> {{ request.interest }}</span>
              <span><i class="pi pi-calendar"></i> Requested {{ request.createdAt | date: 'dd MMM yyyy, HH:mm' }}</span>
              <span><i class="pi pi-tag"></i> {{ request.id }} · {{ request.source || 'Unknown source' }}</span>
            </div>

            @if (request.note) { <p class="note">“{{ request.note }}”</p> }

            @if (request.status === 'scheduled' || request.status === 'completed') {
              <div class="access">
                <div class="access-info">
                  <span>Slot <b>{{ request.scheduledAt | date: 'dd MMM yyyy, HH:mm' }}</b></span>
                  <span>Account <b>{{ request.accountEmail }}</b></span>
                </div>
                @if (request.accessCode) {
                  <div class="code-row">
                    <code>{{ request.accessCode }}</code>
                    <button type="button" class="icon-btn" title="Copy code" (click)="copy(request.accessCode)"><i class="pi pi-copy"></i></button>
                    <button type="button" class="icon-btn" title="Copy one-time link" (click)="copy(linkFor(request))"><i class="pi pi-link"></i></button>
                    @if (request.accessUsedAt) {
                      <span class="used">Used {{ request.accessUsedAt | date: 'dd MMM, HH:mm' }}</span>
                    } @else {
                      <span class="fresh">Unused · expires {{ request.accessExpiresAt | date: 'dd MMM, HH:mm' }}</span>
                    }
                  </div>
                  <div class="link">{{ linkFor(request) }}</div>
                }
              </div>
            }

            <div class="request-actions">
              <button class="btn-ghost" type="button" (click)="startSchedule(request)">
                {{ request.status === 'scheduled' ? 'Reschedule' : 'Schedule demo' }}
              </button>
              @if (request.accessCode) {
                <button class="btn-ghost" type="button" (click)="reissue(request)">New code</button>
              }
              @if (request.status !== 'completed' && request.status !== 'cancelled') {
                <button class="btn-ghost" type="button" (click)="store.setStatus(request.id, 'completed')">Mark completed</button>
              }
              @if (request.status !== 'cancelled') {
                <button class="btn-ghost danger" type="button" (click)="store.setStatus(request.id, 'cancelled')">Cancel</button>
              }
            </div>
          </article>
        } @empty {
          <div class="empty">No demo requests match that search.</div>
        }
      }

      @if (tab() === 'orders') {
        @for (order of filteredOrders(); track order.id) {
          <article class="order" [class]="'is-' + order.status">
            <div class="order-main">
              <div>
                <h3>{{ order.itemName }}</h3>
                <p>{{ order.company }} · {{ order.name }} · {{ order.email }}</p>
              </div>
              <div class="order-money">
                <b>{{ order.total | currency: store.settings().currency : 'symbol' : '1.0-0' }}</b>
                <span>{{ order.seats }} seat{{ order.seats === 1 ? '' : 's' }} · {{ order.plan }}</span>
              </div>
            </div>
            <div class="order-meta">
              <span>Order <b>{{ order.id }}</b></span>
              <span>{{ order.createdAt | date: 'dd MMM yyyy, HH:mm' }}</span>
              <span>Gateway {{ order.paymentProvider }}</span>
              @if (order.paymentRef) { <span>Ref <b>{{ order.paymentRef }}</b></span> }
              <span class="badge" [class]="order.status">{{ order.status }}</span>
            </div>
            <div class="order-actions">
              @if (order.status !== 'paid') {
                <button class="btn-dark" type="button" (click)="store.setOrderStatus(order.id, 'paid')">Mark paid</button>
              }
              @if (order.status !== 'cancelled') {
                <button class="btn-ghost danger" type="button" (click)="store.setOrderStatus(order.id, 'cancelled')">Cancel</button>
              }
              <button class="btn-ghost" type="button" (click)="copy(order.id)">Copy order ID</button>
            </div>
          </article>
        } @empty {
          <div class="empty">No product orders yet. They appear when a customer buys an agent or a plan.</div>
        }
      }

      @if (tab() === 'settings') {
        <div class="settings">
          <section class="panel">
            <div class="panel-head">
              <h2>Payment gateway</h2>
              <p>Paste the provider credentials. Razorpay opens the real checkout; a payment link works with any
                gateway that gives you a hosted link.</p>
            </div>

            <div class="provider-grid">
              @for (option of providers; track option.id) {
                <button type="button" class="provider" [class.active]="provider() === option.id"
                        (click)="provider.set(option.id)">
                  <i class="pi" [class]="option.icon"></i>
                  <b>{{ option.label }}</b>
                  <span>{{ option.hint }}</span>
                </button>
              }
            </div>

            @if (provider() === 'razorpay') {
              <div class="grid two">
                <label>Razorpay key ID<input type="text" placeholder="rzp_test_XXXXXXXXXXXX" [ngModel]="keyId()"
                  (ngModelChange)="keyId.set($event)" autocomplete="off" /></label>
                <label>Razorpay key secret<input type="password" placeholder="Paste the secret from the Razorpay dashboard"
                  [ngModel]="keySecret()" (ngModelChange)="keySecret.set($event)" autocomplete="off" /></label>
              </div>
              <p class="hint"><i class="pi pi-info-circle"></i> The key secret is stored only in this browser for the
                local demo. In production keep it in the API's protected payment settings, never in client code.</p>
            } @else if (provider() === 'payment-link') {
              <label>Hosted payment link<input type="url" placeholder="https://rzp.io/l/facilio-growth"
                [ngModel]="paymentLink()" (ngModelChange)="paymentLink.set($event)" /></label>
              <p class="hint"><i class="pi pi-info-circle"></i> Create a payment link or payment page in Razorpay,
                Stripe or PayPal and paste it here. Customers open it from checkout.</p>
            } @else if (provider() === 'manual') {
              <label>Payment instructions shown at checkout
                <textarea rows="4" placeholder="Bank name, account number, IFSC, UPI ID and what to send us."
                  [ngModel]="notes()" (ngModelChange)="notes.set($event)"></textarea>
              </label>
            } @else {
              <p class="hint"><i class="pi pi-bolt"></i> Test mode completes orders without money moving. Use it to
                demo the full purchase and activation flow.</p>
            }
          </section>

          <section class="panel">
            <div class="panel-head">
              <h2>Demo session</h2>
              <p>Controls every one-time demo link, and the countdown that ends the demo and sends the customer to
                the plans.</p>
            </div>
            <div class="grid two">
              <label>Demo length (minutes)
                <input type="number" min="1" max="240" [ngModel]="demoMinutes()" (ngModelChange)="demoMinutes.set($event)" />
              </label>
              <label>Currency
                <select [ngModel]="currency()" (ngModelChange)="currency.set($event)">
                  @for (code of currencies; track code) { <option [value]="code">{{ code }}</option> }
                </select>
              </label>
              <label>Billing name<input type="text" [ngModel]="businessName()" (ngModelChange)="businessName.set($event)" /></label>
              <label>Support email<input type="email" [ngModel]="supportEmail()" (ngModelChange)="supportEmail.set($event)" /></label>
            </div>
            <p class="hint"><i class="pi pi-clock"></i> The console checks every second and returns the customer to
              the plans as soon as the demo time is over.</p>
          </section>

          <section class="panel">
            <div class="panel-head">
              <h2>Product prices</h2>
              <p>Every price is editable and is used on the product page, the plans and the checkout total.</p>
            </div>
            <div class="price-grid">
              @for (product of store.products; track product.id) {
                <label>{{ product.name }}<input type="number" min="0" step="500"
                  [ngModel]="price(product.id, product.price)" (ngModelChange)="setPrice(product.id, $event)" /></label>
              }
              @for (plan of store.plans; track plan.id) {
                <label>{{ plan.name }}<input type="number" min="0" step="500"
                  [ngModel]="price(plan.id, plan.price)" (ngModelChange)="setPrice(plan.id, $event)" /></label>
              }
            </div>
          </section>

          <div class="settings-actions">
            <button class="btn-dark" type="button" (click)="saveSettings()"><i class="pi pi-save"></i> Save settings</button>
            <span class="saved">{{ savedAt() ? 'Saved ' + (savedAt() | date: 'HH:mm') : 'Changes are stored in this browser' }}</span>
            <button class="btn-ghost danger push-right" type="button" (click)="resetData()">Reset demo data</button>
          </div>
        </div>
      }

      @if (toast()) {
        <div class="toast"><i class="pi pi-check-circle"></i> {{ toast() }}</div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; }
    .sales-page { padding: 8px 4px 60px; max-width: 1180px; color: #111827; font-family: Inter, sans-serif; position: relative; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; margin-bottom: 22px; }
    .page-header h1 { margin: 0 0 6px; font: 600 26px/1.2 'Poppins', Inter, sans-serif; letter-spacing: -.02em; }
    .page-header p { margin: 0; font-size: 13px; color: #6b7280; }
    .back { display: inline-flex; gap: 6px; align-items: center; font-size: 12px; font-weight: 600; color: #0e3aab; text-decoration: none; white-space: nowrap; margin-top: 5px; }
    .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
    .stat { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px 16px; }
    .stat span { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #6b7280; }
    .stat b { display: block; font: 700 25px/1.2 'Poppins', Inter, sans-serif; margin: 3px 0; }
    .stat small { font-size: 10.5px; color: #9ca3af; }
    .tabs { display: flex; gap: 6px; border-bottom: 1px solid #e5e7eb; margin-bottom: 16px; flex-wrap: wrap; }
    .tabs button { border: none; background: none; padding: 10px 13px; font-size: 12.5px; font-weight: 600; color: #6b7280; cursor: pointer; border-bottom: 2px solid transparent; }
    .tabs button span { display: inline-block; background: #f3f4f6; border-radius: 999px; padding: 1px 6px; font-size: 10px; margin-left: 4px; }
    .tabs button.active { color: #0e3aab; border-bottom-color: #0e3aab; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; gap: 14px; margin-bottom: 14px; font-size: 11.5px; color: #6b7280; flex-wrap: wrap; }
    .search { display: flex; align-items: center; gap: 8px; background: #fff; border: 1px solid #d1d5db; border-radius: 7px; padding: 0 10px; height: 38px; min-width: 300px; }
    .search i { color: #9ca3af; font-size: 13px; }
    .search input { border: none; outline: none; flex: 1; font-size: 12.5px; background: none; }
    .schedule-panel { background: #fff; border: 1px solid #c7d2fe; border-radius: 12px; padding: 18px; margin-bottom: 14px; box-shadow: 0 10px 30px rgba(14,58,171,.07); }
    .schedule-panel h3 { margin: 0 0 4px; font: 600 16px/1.3 'Poppins', Inter, sans-serif; }
    .schedule-panel p { margin: 0 0 12px; font-size: 12px; color: #6b7280; }
    .schedule-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; max-width: 720px; }
    .schedule-panel label, .settings label { display: block; font-size: 11px; font-weight: 600; color: #374151; }
    .schedule-panel input, .schedule-panel select, .settings input, .settings select, .settings textarea { width: 100%; height: 38px; border: 1px solid #d1d5db; border-radius: 6px; margin-top: 5px; padding: 0 10px; font-size: 12.5px; box-sizing: border-box; background: #fff; }
    .settings textarea { height: auto; padding: 9px 10px; resize: vertical; font-family: inherit; }
    .settings select { appearance: auto; }
    .schedule-actions { display: flex; gap: 8px; margin-top: 14px; }
    .btn-dark { display: inline-flex; align-items: center; gap: 6px; height: 36px; border: none; border-radius: 6px; background: #0e3aab; color: #fff; font-weight: 600; font-size: 11.5px; padding: 0 13px; cursor: pointer; text-decoration: none; }
    .btn-dark:hover { background: #0c2f8c; }
    .btn-ghost { height: 34px; border: 1px solid #d1d5db; border-radius: 6px; background: #fff; color: #374151; font-weight: 600; font-size: 11px; padding: 0 10px; cursor: pointer; }
    .btn-ghost:hover { border-color: #0e3aab; color: #0e3aab; }
    .btn-ghost.danger { color: #b91c1c; border-color: #fecaca; }
    .request, .order { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 15px 17px; margin-bottom: 10px; }
    .request.is-scheduled { border-left: 3px solid #0e3aab; }
    .request.is-completed { border-left: 3px solid #15803d; }
    .request.is-cancelled { opacity: .6; }
    .request-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .who { display: flex; gap: 10px; align-items: center; }
    .avatar { width: 38px; height: 38px; border-radius: 50%; background: #eff6ff; color: #0e3aab; display: grid; place-items: center; font-weight: 700; font-size: 12px; flex: none; }
    .who h3 { margin: 0 0 2px; font: 600 14px/1.3 'Poppins', Inter, sans-serif; }
    .who p { margin: 0; font-size: 11px; color: #6b7280; }
    .badge { display: inline-block; border-radius: 999px; padding: 3px 8px; font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; white-space: nowrap; }
    .badge.pending { background: #fffbeb; color: #b45309; }
    .badge.scheduled { background: #eff6ff; color: #0e3aab; }
    .badge.completed, .badge.paid { background: #ecfdf5; color: #15803d; }
    .badge.cancelled { background: #f3f4f6; color: #6b7280; }
    .request-meta { display: flex; flex-wrap: wrap; gap: 6px 16px; margin-top: 10px; font-size: 11px; color: #6b7280; }
    .request-meta i { font-size: 10px; margin-right: 3px; color: #9ca3af; }
    .note { margin: 9px 0 0; font-size: 11.5px; color: #6b7280; font-style: italic; }
    .access { background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; margin-top: 11px; }
    .access-info { display: flex; gap: 18px; flex-wrap: wrap; font-size: 11px; color: #6b7280; margin-bottom: 8px; }
    .access-info b { color: #111827; }
    .code-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
    .code-row code { font: 700 14px/1 Consolas, monospace; letter-spacing: .1em; color: #0e3aab; background: #eff6ff; border-radius: 4px; padding: 5px 8px; }
    .icon-btn { width: 27px; height: 27px; border: 1px solid #e5e7eb; border-radius: 5px; background: #fff; color: #4b5563; cursor: pointer; display: grid; place-items: center; font-size: 11px; }
    .icon-btn:hover { color: #0e3aab; border-color: #c7d2fe; }
    .fresh { font-size: 10px; color: #15803d; }
    .used { font-size: 10px; color: #6b7280; }
    .link { margin-top: 6px; font-size: 10px; color: #9ca3af; word-break: break-all; }
    .request-actions { display: flex; gap: 7px; flex-wrap: wrap; margin-top: 11px; }
    .order-main { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; }
    .order-main h3 { margin: 0 0 3px; font: 600 14px/1.3 'Poppins', Inter, sans-serif; }
    .order-main p { margin: 0; font-size: 11px; color: #6b7280; }
    .order-money { text-align: right; }
    .order-money b { display: block; font: 700 18px/1.1 'Poppins', Inter, sans-serif; }
    .order-money span { font-size: 10.5px; color: #9ca3af; }
    .order-meta { display: flex; gap: 14px; flex-wrap: wrap; align-items: center; font-size: 11px; color: #6b7280; margin-top: 9px; }
    .order-meta b { color: #111827; }
    .order-actions { display: flex; gap: 7px; margin-top: 10px; flex-wrap: wrap; }
    .order-actions .btn-dark { background: #15803d; }
    .empty { padding: 30px; text-align: center; font-size: 12.5px; color: #9ca3af; background: #fff; border: 1px dashed #e5e7eb; border-radius: 10px; }
    .settings { display: grid; gap: 14px; max-width: 900px; }
    .panel { background: #fff; border: 1px solid #e5e7eb; border-radius: 10px; padding: 18px; }
    .panel-head { margin-bottom: 14px; }
    .panel-head h2 { margin: 0 0 4px; font: 600 17px/1.3 'Poppins', Inter, sans-serif; }
    .panel-head p { margin: 0; font-size: 11.5px; color: #6b7280; line-height: 1.5; }
    .provider-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
    .provider { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; padding: 11px; text-align: left; cursor: pointer; }
    .provider i { color: #0e3aab; font-size: 16px; }
    .provider b { font-size: 11.5px; color: #111827; }
    .provider span { font-size: 9.5px; color: #9ca3af; line-height: 1.35; }
    .provider.active { border-color: #0e3aab; box-shadow: 0 0 0 2px rgba(14,58,171,.08); }
    .grid.two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .settings input[type=number] { width: 110px; }
    .settings .grid.two input[type=number] { width: 100%; }
    .hint { display: flex; gap: 7px; align-items: flex-start; margin: 10px 0 0; font-size: 11px; color: #6b7280; line-height: 1.55; }
    .hint i { color: #0e3aab; margin-top: 2px; }
    .price-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .price-grid label { display: flex; flex-direction: column; gap: 4px; font-size: 11px; color: #374151; }
    .settings-actions { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    .saved { font-size: 11px; color: #6b7280; }
    .push-right { margin-left: auto; }
    .toast { position: fixed; right: 28px; bottom: 26px; background: #111827; color: #fff; border-radius: 8px; padding: 10px 14px; font-size: 12px; display: flex; gap: 7px; align-items: center; box-shadow: 0 18px 44px rgba(5,11,46,.3); z-index: 80; }
    .toast i { color: #4ade80; }
    @media (max-width: 900px) {
      .stats { grid-template-columns: 1fr 1fr; }
      .provider-grid { grid-template-columns: 1fr 1fr; }
      .schedule-grid, .grid.two, .price-grid { grid-template-columns: 1fr; }
      .order-main { flex-direction: column; }
      .order-money { text-align: left; }
    }
  `]
})
export class DemoSalesComponent implements OnInit {
  readonly store = inject(DemoStore);

  readonly tab = signal<Tab>('requests');
  readonly query = signal('');
  readonly scheduling = signal<string | null>(null);
  readonly scheduleWhen = signal(this.defaultSlot());
  readonly scheduleAccount = signal('demo.fm@facilio.dev');
  readonly toast = signal('');
  readonly savedAt = signal('');

  readonly providers: { id: PaymentProvider; label: string; hint: string; icon: string }[] = [
    { id: 'razorpay', label: 'Razorpay', hint: 'Real checkout with your key', icon: 'pi-credit-card' },
    { id: 'payment-link', label: 'Payment link', hint: 'Stripe, PayPal or Razorpay link', icon: 'pi-link' },
    { id: 'manual', label: 'Bank transfer', hint: 'Show instructions at checkout', icon: 'pi-wallet' },
    { id: 'test', label: 'Test mode', hint: 'Complete without money', icon: 'pi-bolt' }
  ];
  readonly currencies: PaymentSettings['currency'][] = ['INR', 'USD', 'AED', 'GBP'];

  readonly provider = signal<PaymentProvider>('test');
  readonly keyId = signal('');
  readonly keySecret = signal('');
  readonly paymentLink = signal('');
  readonly currency = signal<PaymentSettings['currency']>('INR');
  readonly demoMinutes = signal(20);
  readonly businessName = signal('');
  readonly supportEmail = signal('');
  readonly notes = signal('');
  readonly prices = signal<Record<string, number>>({});

  readonly filteredRequests = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.store.requests();
    return this.store.requests().filter(item =>
      [item.firstName, item.lastName, item.company, item.email, item.accessCode, item.interest]
        .join(' ').toLowerCase().includes(q)
    );
  });
  readonly filteredOrders = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) return this.store.orders();
    return this.store.orders().filter(item =>
      [item.id, item.itemName, item.company, item.name, item.email, item.status].join(' ').toLowerCase().includes(q)
    );
  });

  ngOnInit() {
    const settings = this.store.settings();
    this.provider.set(settings.provider);
    this.keyId.set(settings.keyId);
    this.keySecret.set(settings.keySecret);
    this.paymentLink.set(settings.paymentLink);
    this.currency.set(settings.currency);
    this.demoMinutes.set(settings.demoMinutes);
    this.businessName.set(settings.businessName);
    this.supportEmail.set(settings.supportEmail);
    this.notes.set(settings.notes);
    this.prices.set({ ...settings.prices });
  }

  startSchedule(request: DemoRequest) {
    this.scheduling.set(request.id);
    this.scheduleWhen.set(request.scheduledAt
      ? this.toLocalInput(request.scheduledAt)
      : this.defaultSlot());
    this.scheduleAccount.set(request.accountEmail ?? 'demo.fm@facilio.dev');
  }

  schedulingName(): string {
    const request = this.store.findRequest(this.scheduling() ?? '');
    return request ? `${request.firstName} ${request.lastName}` : '';
  }

  saveSchedule() {
    const id = this.scheduling();
    if (!id) return;
    const when = new Date(this.scheduleWhen());
    if (Number.isNaN(when.getTime())) {
      this.flash('Pick a valid date and time.');
      return;
    }
    const result = this.store.schedule(id, when.toISOString(), this.scheduleAccount());
    if (!result) {
      this.flash('Choose a demo account first.');
      return;
    }
    this.scheduling.set(null);
    this.flash(`Slot created. One-time code ${result.accessCode} is ready to email.`);
  }

  reissue(request: DemoRequest) {
    const updated = this.store.reissueAccess(request.id);
    this.flash(updated?.accessCode ? `New one-time code ${updated.accessCode}.` : 'Could not generate a code.');
  }

  copy(text: string | undefined) {
    if (!text) return;
    void navigator.clipboard?.writeText(text);
    this.flash('Copied to clipboard.');
  }

  linkFor(request: DemoRequest): string {
    return `${window.location.origin}/demo/access?code=${encodeURIComponent(request.accessCode ?? '')}`;
  }

  saveSettings() {
    if (this.provider() === 'razorpay' && !this.keyId().trim()) {
      this.flash('Paste the Razorpay key ID before saving.');
      return;
    }
    if (this.provider() === 'payment-link' && !this.paymentLink().trim()) {
      this.flash('Paste the hosted payment link before saving.');
      return;
    }
    this.store.updateSettings({
      provider: this.provider(),
      keyId: this.keyId().trim(),
      keySecret: this.keySecret().trim(),
      paymentLink: this.paymentLink().trim(),
      currency: this.currency(),
      demoMinutes: Math.max(1, Number(this.demoMinutes()) || 20),
      businessName: this.businessName().trim() || 'Facilio by PIXOUS',
      supportEmail: this.supportEmail().trim(),
      notes: this.notes(),
      prices: this.prices()
    });
    this.savedAt.set(new Date().toISOString());
    this.flash('Payment and demo settings saved.');
  }

  price(id: string, fallback: number): number {
    return this.prices()[id] ?? fallback;
  }

  setPrice(id: string, value: number) {
    this.prices.update(prices => ({ ...prices, [id]: Math.max(0, Number(value) || 0) }));
  }

  resetData() {
    this.store.resetDemoData();
    this.ngOnInit();
    this.flash('Demo requests and orders reset to the sample data.');
  }

  initials(request: DemoRequest): string {
    return `${request.firstName.charAt(0)}${request.lastName.charAt(0)}`.toUpperCase();
  }

  statusLabel(status: DemoRequest['status']): string {
    switch (status) {
      case 'scheduled': return 'Scheduled';
      case 'completed': return 'Completed';
      case 'cancelled': return 'Cancelled';
      default: return 'Pending';
    }
  }

  private defaultSlot(): string {
    const date = new Date(Date.now() + 86_400_000);
    date.setHours(10, 30, 0, 0);
    return this.toLocalInput(date.toISOString());
  }

  private toLocalInput(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (part: number) => part.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }

  private flash(message: string) {
    this.toast.set(message);
    window.setTimeout(() => this.toast.set(''), 3600);
  }
}

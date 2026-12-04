import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { CheckoutItem, DemoProduct, DemoStore, ProductOrder } from '../../core/demo/demo.store';
import { DemoApiService } from '../../core/demo/demo-api.service';

interface RazorpayInstance {
  open(): void;
  on(event: string, handler: (response: unknown) => void): void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance;
}

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="shop">
      <header class="shop-top">
        <a class="brand" routerLink="/">
          <span class="brand-mark">F</span>
          <span>Faci<b>lio</b></span>
        </a>
        <nav>
          <a routerLink="/demo">Book a demo</a>
          <a routerLink="/login">Sign in</a>
        </nav>
      </header>

      <main class="shop-main">
        @if (expired()) {
          <div class="expired">
            <div>
              <span class="eyebrow"><i class="pi pi-clock"></i> Your demo has ended</span>
              <h1>Keep your workspace running</h1>
              <p>The {{ store.session()?.account?.name }} demo is closed. Choose a plan below, pay with the
                configured gateway and your workspace stays active.</p>
            </div>
            <a class="btn-light" href="#plans">See plans</a>
          </div>
        }

        <section class="intro">
          <span class="eyebrow"><i class="pi pi-sparkles"></i> AI agents</span>
          <h1>Every facilities agent, in one platform.</h1>
          <p>Pick an agent to buy it on its own, or take a workspace plan with all eight. Every purchase includes
            the console, roles, audit and the integrations behind the agent.</p>
          <div class="intro-meta">
            <span><i class="pi pi-check"></i> No setup fee</span>
            <span><i class="pi pi-check"></i> Cancel any month</span>
            <span><i class="pi pi-shield"></i> Paid by {{ providerLabel() }}</span>
          </div>
        </section>

        <section class="product-grid">
          @for (product of store.products; track product.id) {
            <article class="product-card">
              <div class="product-icon"><i class="pi" [class]="product.icon"></i></div>
              <h2>{{ product.name }}</h2>
              <p class="tagline">{{ product.tagline }}</p>
              <p class="description">{{ product.description }}</p>
              <ul>
                @for (highlight of product.highlights; track highlight) {
                  <li><i class="pi pi-check"></i> {{ highlight }}</li>
                }
              </ul>
              <div class="price">
                <b>{{ store.priceOf(product) | currency: currencyCode() : 'symbol' : '1.0-0' }}</b>
                <span>{{ product.unit }}</span>
              </div>
              <div class="product-actions">
                <button class="btn-dark" type="button" (click)="buy(product)">Buy now</button>
                <a class="btn-ghost" routerLink="/demo" [queryParams]="{ product: product.id }">Book a demo</a>
              </div>
            </article>
          }
        </section>

        <section class="plans" id="plans">
          <div class="section-head">
            <span class="eyebrow"><i class="pi pi-box"></i> Workspace plans</span>
            <h2>All eight agents, one workspace</h2>
            <p>A plan covers your whole portfolio. Pick the size that matches your team; every plan includes the
              eight AI agents above.</p>
          </div>
          <div class="plan-grid">
            @for (plan of store.plans; track plan.id) {
              <article class="plan-card" [class.featured]="plan.id === 'plan-growth'">
                @if (plan.id === 'plan-growth') { <span class="ribbon">Most chosen</span> }
                <h3>{{ plan.name }}</h3>
                <p class="tagline">{{ plan.tagline }}</p>
                <div class="price"><b>{{ store.priceOf(plan) | currency: currencyCode() : 'symbol' : '1.0-0' }}</b><span>{{ plan.unit }}</span></div>
                <ul>
                  @for (highlight of plan.highlights; track highlight) {
                    <li><i class="pi pi-check"></i> {{ highlight }}</li>
                  }
                </ul>
                <button class="btn-dark" type="button" (click)="buy(plan)">Choose {{ plan.name.split(' ')[0] }}</button>
              </article>
            }
          </div>
        </section>

        <section class="activate">
          <div>
            <h2>Already paid with a payment link?</h2>
            <p>Paste the order ID from your confirmation. Once the admin marks the payment received, the workspace
              opens here.</p>
          </div>
          <div class="activate-form">
            <input type="text" placeholder="FPX-O-XXXXXX" [ngModel]="activateId()"
                   (ngModelChange)="activateId.set($event.toUpperCase())" />
            <button class="btn-dark" type="button" (click)="activate()" [disabled]="busy()">
              {{ busy() ? 'Checking…' : 'Activate' }}
            </button>
          </div>
          @if (activateError()) { <p class="activate-error">{{ activateError() }}</p> }
        </section>
      </main>

      @if (stage()) {
        <div class="checkout-backdrop">
          <div class="checkout">
            <button class="checkout-close" type="button" (click)="close()"><i class="pi pi-times"></i></button>

            @if (stage() === 'done') {
              <div class="done">
                <div class="check"><i class="pi pi-check"></i></div>
                <h2>Payment received</h2>
                <p>Order <b>{{ order()?.id }}</b> is paid. Your workspace is active now.</p>
                <a class="btn-dark" routerLink="/app">Open the workspace</a>
                <button class="btn-ghost" type="button" (click)="close()">Back to products</button>
              </div>
            } @else {
              <div class="checkout-head">
                <span class="eyebrow">Checkout</span>
                <h2>{{ item()?.name }}</h2>
                <p>{{ item()?.unit }}</p>
              </div>

              @if (stage() === 'form') {
                <div class="row two">
                  <div class="field">
                    <label>Seats</label>
                    <input type="number" min="1" [ngModel]="seats()"
                           (ngModelChange)="seats.set($event < 1 ? 1 : $event)" />
                  </div>
                  <div class="field">
                    <label>Billing</label>
                    <input type="text" value="Monthly" disabled />
                  </div>
                </div>
                <div class="field"><label>Full name</label><input type="text" [ngModel]="name()" (ngModelChange)="name.set($event)" placeholder="Who should we invoice?" /></div>
                <div class="field"><label>Work email</label><input type="email" [ngModel]="email()" (ngModelChange)="email.set($event)" placeholder="you@company.com" /></div>
                <div class="field"><label>Company</label><input type="text" [ngModel]="company()" (ngModelChange)="company.set($event)" placeholder="Company name" /></div>

                <div class="total">
                  <span>Total due today</span>
                  <b>{{ total() | currency: currencyCode() : 'symbol' : '1.0-0' }}</b>
                </div>

                @if (error()) { <p class="checkout-error"><i class="pi pi-exclamation-circle"></i> {{ error() }}</p> }

                <button class="btn-dark" type="button" (click)="pay()" [disabled]="busy()">
                  <i class="pi pi-lock"></i>
                  {{ busy() ? 'Creating the order…' : 'Pay ' + (total() | currency: currencyCode() : 'symbol' : '1.0-0') }}
                </button>
                <p class="fine">
                  {{ providerHint() }}
                  <a routerLink="/app/settings/demo-sales">Payment settings</a>
                </p>
              }

              @if (stage() === 'link') {
                <p class="checkout-note">Your order is saved as <b>{{ order()?.id }}</b>. Complete the payment on the
                  gateway page, then confirm it here.</p>
                <button class="btn-dark" type="button" (click)="markLinkPaid()" [disabled]="busy()">
                  {{ busy() ? 'Checking with the API…' : 'I have completed the payment' }}
                </button>
                @if (error()) { <p class="checkout-error"><i class="pi pi-exclamation-circle"></i> {{ error() }}</p> }
                <button class="btn-ghost" type="button" (click)="close()">Pay later</button>
              }

              @if (stage() === 'manual') {
                <p class="checkout-note">Transfer the amount using the admin's payment instructions, then send
                  order <b>{{ order()?.id }}</b> to your account manager. The admin marks it paid and you activate
                  it from the products page.</p>
                <button class="btn-dark" type="button" (click)="close()">Done</button>
              }
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    :host { display: block; font-family: Inter, sans-serif; color: #111827; background: #fafaf8; }
    .brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; color: #291878; font: 700 22px/1 'Poppins', Inter, sans-serif; letter-spacing: -.02em; }
    .brand b { color: #623cf6; }
    .brand-mark { width: 34px; height: 34px; border-radius: 50%; background: #0a0a0a; color: #b9f8cf; display: grid; place-items: center; font-weight: 800; }
    .shop { min-height: 100vh; display: flex; flex-direction: column; }
    .shop-top { display: flex; justify-content: space-between; align-items: center; padding: 24px 48px; }
    .shop-top nav { display: flex; gap: 24px; font-size: 13px; font-weight: 600; }
    .shop-top nav a { color: #374151; text-decoration: none; }
    .shop-top nav a:hover { color: #4e2fcc; }
    .shop-main { width: 100%; max-width: 1280px; margin: 0 auto; padding: 12px 48px 64px; flex: 1; }
    .eyebrow { display: inline-flex; align-items: center; gap: 7px; font: 600 11px/1 'Poppins', Inter, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #3b23a2; }
    .expired { display: flex; justify-content: space-between; align-items: center; gap: 24px; padding: 22px 26px; border-radius: 10px; background: #4e2fcc; color: #fff; margin-bottom: 40px; }
    .expired .eyebrow { color: #bbf7d0; }
    .expired h1 { margin: 8px 0 4px; font: 600 24px/1.2 'Poppins', Inter, sans-serif; }
    .expired p { margin: 0; font-size: 13px; color: rgba(255,255,255,.85); max-width: 640px; }
    .btn-light { background: #fff; color: #4e2fcc; border-radius: 6px; padding: 11px 16px; font-weight: 600; font-size: 12.5px; text-decoration: none; white-space: nowrap; }
    .intro { padding: 24px 0 40px; max-width: 760px; }
    .intro h1 { margin: 16px 0 14px; font: 500 clamp(32px, 3.4vw, 52px)/1.1 'Poppins', Inter, sans-serif; letter-spacing: -.03em; color: #1f2937; }
    .intro p { margin: 0; font-size: 15.5px; line-height: 1.65; color: #4b5563; }
    .intro-meta { display: flex; flex-wrap: wrap; gap: 18px; margin-top: 22px; font-size: 12.5px; color: #374151; }
    .intro-meta i { color: #16a34a; margin-right: 5px; font-size: 12px; }
    .product-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px; }
    .product-card { background: #fff; border: 1px solid #e7e5df; border-radius: 12px; padding: 24px; display: flex; flex-direction: column; }
    .product-icon { width: 42px; height: 42px; border-radius: 9px; background: #f1ecff; color: #4e2fcc; display: grid; place-items: center; font-size: 19px; margin-bottom: 14px; }
    .product-card h2 { margin: 0 0 4px; font: 600 18px/1.3 'Poppins', Inter, sans-serif; }
    .tagline { margin: 0 0 10px; font-size: 12px; font-weight: 600; color: #4e2fcc; }
    .description { margin: 0 0 12px; font-size: 12.5px; line-height: 1.6; color: #6b7280; }
    .product-card ul, .plan-card ul { list-style: none; margin: 0 0 16px; padding: 0; display: grid; gap: 7px; }
    .product-card li, .plan-card li { display: flex; gap: 8px; align-items: flex-start; font-size: 11.5px; color: #4b5563; line-height: 1.45; }
    .product-card li i, .plan-card li i { color: #16a34a; font-size: 10px; margin-top: 3px; }
    .price { display: flex; flex-direction: column; margin-top: auto; padding-top: 14px; border-top: 1px solid #f1f0eb; }
    .price b { font: 700 20px/1.2 'Poppins', Inter, sans-serif; color: #111827; }
    .price span { font-size: 10.5px; color: #9ca3af; margin-top: 2px; }
    .product-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
    .btn-dark { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 40px; border: none; border-radius: 6px; background: #0b0b0b; color: #fff; font-weight: 600; font-size: 12px; cursor: pointer; text-decoration: none; }
    .btn-dark:hover { background: #1f1f1f; }
    .btn-ghost { display: inline-flex; align-items: center; justify-content: center; height: 40px; border: 1px solid #d1d5db; border-radius: 6px; background: #fff; color: #374151; font-weight: 600; font-size: 12px; cursor: pointer; text-decoration: none; }
    .btn-ghost:hover { border-color: #4e2fcc; color: #4e2fcc; }
    .plans { margin-top: 64px; }
    .section-head { max-width: 620px; margin-bottom: 22px; }
    .section-head h2 { margin: 12px 0 8px; font: 600 32px/1.2 'Poppins', Inter, sans-serif; letter-spacing: -.02em; }
    .section-head p { margin: 0; font-size: 14px; line-height: 1.6; color: #6b7280; }
    .plan-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 16px; }
    .plan-card { position: relative; background: #fff; border: 1px solid #e7e5df; border-radius: 12px; padding: 24px; display: flex; flex-direction: column; }
    .plan-card.featured { border-color: #4e2fcc; box-shadow: 0 14px 36px rgba(14,58,171,.1); }
    .ribbon { position: absolute; top: -10px; right: 18px; background: #4e2fcc; color: #fff; border-radius: 999px; padding: 4px 9px; font-size: 9px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    .plan-card h3 { margin: 0 0 3px; font: 600 17px/1.3 'Poppins', Inter, sans-serif; }
    .plan-card ul { margin-top: 12px; }
    .plan-card .btn-dark { margin-top: auto; }
    .activate { margin-top: 56px; border-top: 1px solid #e7e5df; padding-top: 28px; display: flex; gap: 32px; justify-content: space-between; align-items: center; flex-wrap: wrap; }
    .activate h2 { margin: 0 0 5px; font: 600 18px/1.3 'Poppins', Inter, sans-serif; }
    .activate p { margin: 0; font-size: 12.5px; color: #6b7280; max-width: 540px; line-height: 1.55; }
    .activate-form { display: flex; gap: 8px; }
    .activate-form input { width: 220px; height: 40px; border: 1px solid #d1d5db; border-radius: 6px; padding: 0 11px; font: 600 12.5px Consolas, monospace; letter-spacing: .06em; box-sizing: border-box; }
    .activate-form .btn-dark { padding: 0 18px; }
    .activate-error { flex-basis: 100%; margin: 4px 0 0; color: #b91c1c; font-size: 12px; }
    .checkout-backdrop { position: fixed; inset: 0; background: rgba(10,15,30,.55); display: flex; justify-content: flex-end; z-index: 70; }
    .checkout { width: 440px; max-width: 100%; background: #fff; height: 100%; overflow-y: auto; padding: 34px 30px; position: relative; box-shadow: -20px 0 60px rgba(5,11,46,.18); }
    .checkout-close { position: absolute; top: 16px; right: 16px; border: none; background: #f3f4f6; border-radius: 50%; width: 30px; height: 30px; cursor: pointer; color: #4b5563; }
    .checkout-head h2 { margin: 6px 0 2px; font: 600 22px/1.25 'Poppins', Inter, sans-serif; }
    .checkout-head p { margin: 0 0 16px; font-size: 11.5px; color: #9ca3af; }
    .checkout .eyebrow { color: #4e2fcc; }
    .row.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .field { margin-bottom: 10px; }
    .field label { display: block; font-size: 11.5px; font-weight: 600; color: #374151; margin-bottom: 5px; }
    .field input { width: 100%; height: 42px; border: 1px solid #d1d5db; border-radius: 6px; padding: 0 11px; font-size: 13px; outline: none; box-sizing: border-box; }
    .field input:focus { border-color: #4e2fcc; box-shadow: 0 0 0 3px rgba(14,58,171,.1); }
    .field input:disabled { background: #f9fafb; color: #6b7280; }
    .total { display: flex; justify-content: space-between; align-items: baseline; border-top: 1px solid #e5e7eb; margin-top: 14px; padding-top: 14px; }
    .total span { font-size: 12px; color: #6b7280; }
    .total b { font: 700 20px/1 'Poppins', Inter, sans-serif; }
    .checkout .btn-dark { width: 100%; margin-top: 14px; height: 44px; }
    .checkout .btn-ghost { width: 100%; margin-top: 8px; height: 42px; }
    .checkout-error { margin: 10px 0 0; color: #b91c1c; font-size: 12px; display: flex; gap: 6px; }
    .fine { margin: 10px 0 0; font-size: 10.5px; color: #9ca3af; line-height: 1.5; text-align: center; }
    .fine a { color: #4e2fcc; text-decoration: none; }
    .checkout-note { font-size: 13px; line-height: 1.65; color: #374151; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; }
    .done { text-align: center; padding-top: 34px; }
    .done .check { width: 54px; height: 54px; border-radius: 50%; background: #ecfdf5; color: #3b23a2; display: grid; place-items: center; font-size: 22px; margin: 0 auto 14px; }
    .done h2 { margin: 0 0 6px; font: 600 23px/1.2 'Poppins', Inter, sans-serif; }
    .done p { margin: 0 0 18px; font-size: 13px; color: #6b7280; }
    .done .btn-dark { display: flex; text-decoration: none; }
    @media (max-width: 900px) {
      .shop-top { padding: 20px; }
      .shop-main { padding: 8px 20px 48px; }
      .intro h1 { font-size: 34px; }
      .expired { flex-direction: column; align-items: flex-start; }
      .activate { align-items: flex-start; flex-direction: column; }
      .checkout { width: 100%; }
    }
  `]
})
export class ProductsComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly store = inject(DemoStore);
  private readonly api = inject(DemoApiService);

  readonly expired = signal(false);
  readonly stage = signal<'form' | 'link' | 'manual' | 'done' | null>(null);
  readonly item = signal<CheckoutItem | null>(null);
  readonly order = signal<ProductOrder | null>(null);
  readonly seats = signal(1);
  readonly name = signal('');
  readonly email = signal('');
  readonly company = signal('');
  readonly error = signal('');
  readonly activateId = signal('');
  readonly activateError = signal('');
  readonly busy = signal(false);

  readonly total = computed(() => {
    const item = this.item();
    return item ? this.store.priceOf(item) * Math.max(1, this.seats()) : 0;
  });
  readonly currencyCode = computed(() => this.store.settings().currency);
  readonly providerLabel = computed(() => {
    switch (this.store.settings().provider) {
      case 'razorpay': return 'Razorpay checkout';
      case 'payment-link': return 'payment link';
      case 'manual': return 'bank transfer';
      default: return 'test mode';
    }
  });

  ngOnInit() {
    this.expired.set(this.route.snapshot.queryParamMap.get('expired') === '1');
    void this.loadConfig();
  }

  private async loadConfig() {
    try {
      this.store.updateSettings(await this.api.config());
    } catch {
      // Checkout still renders; the API error is surfaced when the user pays.
    }
  }

  providerHint(): string {
    switch (this.store.settings().provider) {
      case 'razorpay':
        return this.store.settings().keyId
          ? 'Secured by Razorpay. '
          : 'Razorpay is selected but the key is missing. ';
      case 'payment-link': return 'You will be taken to the payment link. ';
      case 'manual': return 'Pay by bank transfer. ';
      default: return 'Test mode: no money moves. ';
    }
  }

  buy(item: DemoProduct) {
    this.item.set(item);
    this.order.set(null);
    this.error.set('');
    this.seats.set(1);
    this.stage.set('form');
  }

  close() {
    this.stage.set(null);
  }

  async pay() {
    const item = this.item();
    if (!item) return;
    if (!this.name().trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim()) || !this.company().trim()) {
      this.error.set('Add a name, a valid work email and your company to continue.');
      return;
    }
    this.error.set('');
    this.busy.set(true);
    try {
      const order = await this.api.createOrder(item, this.seats(), this.name(), this.email(), this.company());
      this.order.set(order);

      switch (this.store.settings().provider) {
        case 'test': {
          const paid = await this.api.testPay(order.id);
          this.store.startPaid(paid);
          this.stage.set('done');
          return;
        }
        case 'razorpay':
          await this.payRazorpay(order);
          return;
        case 'payment-link': {
          const link = this.store.settings().paymentLink;
          if (!link) {
            this.error.set('No payment link is configured. Ask the admin to add one in Demo and Payments.');
            return;
          }
          window.open(link, '_blank', 'noopener');
          this.stage.set('link');
          return;
        }
        default:
          this.stage.set('manual');
      }
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  async markLinkPaid() {
    const order = this.order();
    if (!order) return;
    this.error.set('');
    this.busy.set(true);
    try {
      const fresh = await this.api.getOrder(order.id);
      if (fresh.status !== 'paid') {
        this.error.set('The API has not confirmed this payment yet. Ask the admin to mark the order paid, then try again.');
        return;
      }
      this.order.set(fresh);
      this.store.startPaid(fresh);
      this.stage.set('done');
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  async payRazorpay(order: ProductOrder) {
    const intent = await this.api.razorpayIntent(order.id);
    const loaded = await this.loadRazorpay();
    if (!loaded) {
      this.error.set('Could not load the Razorpay checkout. Check the connection and try again.');
      return;
    }
    const Razorpay = (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
    if (!Razorpay) {
      this.error.set('Razorpay checkout is unavailable.');
      return;
    }
    const settings = this.store.settings();
    const checkout = new Razorpay({
      key: intent.keyId,
      order_id: intent.razorpayOrderId,
      amount: Math.round(intent.amount * 100),
      currency: intent.currency || settings.currency,
      name: settings.businessName || 'Facilio',
      description: order.itemName,
      prefill: { name: order.name, email: order.email },
      notes: { order_id: order.id, company: order.company },
      theme: { color: '#623cf6' },
      handler: (response: unknown) => {
        const payment = response as {
          razorpay_order_id?: string;
          razorpay_payment_id?: string;
          razorpay_signature?: string;
        };
        if (!payment.razorpay_order_id || !payment.razorpay_payment_id || !payment.razorpay_signature) {
          this.error.set('Razorpay did not return a verifiable payment. The order is still pending.');
          return;
        }
        this.busy.set(true);
        this.api
          .verifyRazorpay(order.id, {
            razorpay_order_id: payment.razorpay_order_id,
            razorpay_payment_id: payment.razorpay_payment_id,
            razorpay_signature: payment.razorpay_signature
          })
          .then(paid => {
            this.order.set(paid);
            this.store.startPaid(paid);
            this.stage.set('done');
          })
          .catch(error => this.error.set((error as Error).message))
          .finally(() => this.busy.set(false));
      }
    });
    checkout.on('payment.failed', () => {
      this.error.set('Payment failed. The order is saved as ' + order.id + ' — try again when ready.');
    });
    checkout.open();
  }

  private loadRazorpay(): Promise<boolean> {
    if ((window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay) return Promise.resolve(true);
    return new Promise(resolve => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }

  async activate() {
    this.activateError.set('');
    if (!this.activateId().trim()) {
      this.activateError.set('Paste the order ID from your confirmation.');
      return;
    }
    this.busy.set(true);
    try {
      const order = await this.api.getOrder(this.activateId().trim());
      if (order.status !== 'paid') {
        this.activateError.set('This order is still pending. Once the admin marks the payment received, activate it again.');
        return;
      }
      this.store.startPaid(order);
      await this.router.navigate(['/app']);
    } catch (error) {
      this.activateError.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}

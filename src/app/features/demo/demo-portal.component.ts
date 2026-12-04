import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { DemoAccount, DemoRequest, DemoStore } from '../../core/demo/demo.store';
import { DemoApiService } from '../../core/demo/demo-api.service';
import { SessionService } from '../../core/auth/session.service';
import { apiErrorMessage } from '../../core/api/api.config';
import { firstValueFrom } from 'rxjs';

const SOURCES = ['Google Search', 'LinkedIn', 'Event or conference', 'Partner', 'Word of mouth', 'Other'];

@Component({
  selector: 'app-demo-portal',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    @if (accessMode()) {
      <div class="access-page">
        <header class="access-top">
          <a class="brand" routerLink="/">
            <span class="brand-mark">F</span>
            <span>Faci<b>lio</b></span>
          </a>
          <a class="top-link" routerLink="/demo">Book a demo</a>
        </header>

        <main class="access-card">
          <span class="eyebrow"><i class="pi pi-key"></i> One-time demo access</span>
          <h1>Open your live demo</h1>
          <p class="lede">
            Your account manager emails a one-time code when your slot is confirmed. The code opens the
            assigned workspace once, for {{ minutes() }} minutes. After that you choose a plan to continue.
          </p>

          @if (!unlocked()) {
            <div class="field">
              <label>One-time demo code</label>
              <input type="text" placeholder="FAC-XXXXXX" [ngModel]="code()"
                     (ngModelChange)="code.set($event.toUpperCase())" (keyup.enter)="unlock()"
                     autocomplete="one-time-code" />
            </div>
            @if (error()) {
              <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div>
            }
            <button class="btn-dark" type="button" (click)="unlock()" [disabled]="busy()">
              {{ busy() ? 'Checking the code…' : 'Unlock the demo' }}
            </button>
            <p class="fine">This code is valid once. Reloading the page will not unlock it again.</p>
            <a class="muted-link" routerLink="/demo">No code yet? Book a demo</a>
          } @else {
            @if (unlocked(); as access) {
              <div class="unlocked-head">
                <div class="check"><i class="pi pi-check"></i></div>
                <div>
                  <h2>Demo ready for {{ access.request.firstName }}</h2>
                  <p>{{ access.request.company }} · assigned to {{ access.request.accountEmail }}</p>
                </div>
              </div>

              <div class="account-grid">
                <div><span>Workspace</span><b>{{ access.account.product }}</b></div>
                <div><span>Signed in as</span><b>{{ access.account.name }}</b></div>
                <div><span>Role</span><b>{{ access.account.role }}</b></div>
                <div><span>Session length</span><b>{{ minutes() }} minutes</b></div>
              </div>

              <div class="credential">
                <label>Demo password</label>
                <div class="credential-row">
                  <code>{{ showPassword() ? access.account.password : '••••••••' }}</code>
                  <button type="button" class="ghost" (click)="showPassword.set(!showPassword())">
                    {{ showPassword() ? 'Hide' : 'Show' }}
                  </button>
                  <button type="button" class="ghost" (click)="copyPassword(access.account.password)">
                    <i class="pi pi-copy"></i> Copy
                  </button>
                </div>
                <p>Or keep using the assigned account from the sign-in screen.</p>
              </div>

              <button class="btn-dark" type="button" (click)="launch()" [disabled]="busy()">
                <i class="pi pi-play"></i> {{ busy() ? 'Opening…' : 'Open the live demo' }}
              </button>
              <p class="fine">
                Opening the console uses this code. When the {{ minutes() }}-minute demo ends you will be asked
                to choose a plan to keep the workspace active.
              </p>
            }
          }
        </main>
      </div>
    } @else {
      <div class="demo-page">
        <header class="demo-top">
          <a class="brand" routerLink="/">
            <span class="brand-mark">F</span>
            <span>Faci<b>lio</b></span>
          </a>
          <nav>
            <a routerLink="/products">AI agents</a>
            <a routerLink="/login">Sign in</a>
          </nav>
        </header>

        <main class="demo-grid">
          <section class="demo-copy">
            <span class="eyebrow"><i class="dot"></i> Personalized 1:1 demo</span>
            <h1>See Facilio in action across facilities, energy, and compliance.</h1>
            <p class="lede">A personalized 1:1 walkthrough tailored to your portfolio, systems, and operational goals.</p>

            <h2 class="gain-title">What you'll gain from the demo:</h2>
            <ul class="gains">
              @for (gain of gains; track gain) {
                <li><i class="pi pi-check"></i> {{ gain }}</li>
              }
            </ul>

            <div class="copy-note">
              <b>{{ minutes() }} minutes</b>
              <span>No slides. Your data, your workflows and a one-time code to try the platform yourself.</span>
            </div>
          </section>

          <section class="demo-stage">
            <div class="demo-card">
              @if (created(); as request) {
                <div class="success">
                  <div class="check"><i class="pi pi-check"></i></div>
                  <h2>Demo requested</h2>
                  <p>Reference <b>{{ request.id }}</b>. Our team will confirm a slot and email a one-time demo code.</p>
                  <ol>
                    <li><span>1</span> We schedule your slot in the admin panel.</li>
                    <li><span>2</span> You get a one-time code by email.</li>
                    <li><span>3</span> The code opens the live demo for {{ minutes() }} minutes.</li>
                  </ol>
                  <a class="btn-dark" routerLink="/demo/access">I already have a code</a>
                  <button class="btn-ghost" type="button" (click)="bookAnother()">Request another demo</button>
                  <a class="muted-link" routerLink="/products">See the AI agents</a>
                </div>
              } @else {
                <div class="card-head">
                  <div>
                    <h2>Book a Facilio demo</h2>
                    <p>It only takes 30 seconds. You'll pick a time next.</p>
                  </div>
                  <button type="button" class="test-fill" (click)="fillTest()">
                    <i class="pi pi-bolt"></i> Fill test details
                  </button>
                </div>

                <div class="row two">
                  <div class="field">
                    <input type="text" placeholder="First name" [ngModel]="firstName()"
                           (ngModelChange)="firstName.set($event)" name="firstName" />
                    @if (touched() && !firstName().trim()) { <small class="err">First name is required.</small> }
                  </div>
                  <div class="field">
                    <input type="text" placeholder="Last name" [ngModel]="lastName()"
                           (ngModelChange)="lastName.set($event)" name="lastName" />
                    @if (touched() && !lastName().trim()) { <small class="err">Last name is required.</small> }
                  </div>
                </div>

                <div class="field">
                  <input type="email" placeholder="Work email" [ngModel]="email()"
                         (ngModelChange)="email.set($event)" name="email" autocomplete="email" />
                  @if (touched() && !emailValid()) { <small class="err">Enter a valid work email.</small> }
                </div>

                <div class="field">
                  <input type="tel" placeholder="Phone number" [ngModel]="phone()"
                         (ngModelChange)="phone.set($event)" name="phone" autocomplete="tel" />
                </div>

                <div class="field">
                  <input type="text" placeholder="Company" [ngModel]="company()"
                         (ngModelChange)="company.set($event)" name="company" />
                  @if (touched() && !company().trim()) { <small class="err">Company is required.</small> }
                </div>

                <div class="field select">
                  <select [ngModel]="source()" (ngModelChange)="source.set($event)" name="source">
                    <option value="">How did you hear about us?</option>
                    @for (option of sources; track option) {
                      <option [value]="option">{{ option }}</option>
                    }
                  </select>
                  <i class="pi pi-chevron-down"></i>
                </div>

                @if (interest()) {
                  <div class="interest"><i class="pi pi-sparkles"></i> You'll see <b>{{ interest() }}</b></div>
                }

                @if (error()) {
                  <div class="notice error"><i class="pi pi-exclamation-circle"></i> {{ error() }}</div>
                }

                <button class="btn-black" type="button" (click)="submit()" [disabled]="busy()">
                  {{ busy() ? 'SENDING…' : 'SCHEDULE A DEMO' }}
                </button>
                <p class="fine">A one-time demo code is emailed when a specialist confirms your slot.</p>
              }
            </div>
          </section>
        </main>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .brand { display: inline-flex; align-items: center; gap: 10px; text-decoration: none; color: #291878; font: 700 22px/1 'Poppins', Inter, sans-serif; letter-spacing: -.02em; }
    .brand b { color: #623cf6; }
    .brand-mark { width: 34px; height: 34px; border-radius: 50%; background: #0a0a0a; color: #b9f8cf; display: grid; place-items: center; font-weight: 800; }
    .demo-page { min-height: 100vh; background: #f7f6f2; color: #111827; font-family: Inter, sans-serif; display: flex; flex-direction: column; }
    .demo-top { display: flex; justify-content: space-between; align-items: center; padding: 24px 48px; }
    .demo-top nav { display: flex; gap: 24px; font-size: 13px; font-weight: 600; }
    .demo-top nav a { color: #374151; text-decoration: none; }
    .demo-top nav a:hover { color: #4e2fcc; }
    .demo-grid { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 48px; padding: 24px 48px 56px; max-width: 1440px; width: 100%; margin: 0 auto; align-items: stretch; }
    .demo-copy { padding: 40px 24px 24px 8px; }
    .eyebrow { display: inline-flex; align-items: center; gap: 8px; font: 600 11px/1 'Poppins', Inter, sans-serif; letter-spacing: .12em; text-transform: uppercase; color: #3b23a2; }
    .eyebrow .dot { width: 8px; height: 8px; background: #623cf6; }
    .demo-copy h1 { margin: 24px 0 20px; font: 500 clamp(34px, 3.5vw, 56px)/1.1 'Poppins', Inter, sans-serif; letter-spacing: -.03em; color: #1f2937; max-width: 640px; }
    .lede { font-size: 18px; line-height: 1.6; color: #374151; max-width: 560px; }
    .gain-title { margin: 40px 0 14px; font: 600 16px/1.4 Inter, sans-serif; }
    .gains { list-style: none; margin: 0; padding: 0; border-top: 1px solid #e5e7eb; }
    .gains li { display: flex; gap: 14px; align-items: center; padding: 16px 4px; border-bottom: 1px solid #e5e7eb; font-size: 14px; color: #374151; }
    .gains i { color: #16a34a; font-size: 13px; }
    .copy-note { margin-top: 28px; display: flex; gap: 12px; align-items: flex-start; font-size: 12.5px; color: #6b7280; max-width: 520px; }
    .copy-note b { color: #4e2fcc; white-space: nowrap; }
    .demo-stage { background: linear-gradient(150deg, #291878 0%, #4e2fcc 52%, #623cf6 100%); border-radius: 18px; padding: 48px; display: flex; align-items: center; justify-content: center; position: relative; overflow: hidden; }
    .demo-stage::before { content: ''; position: absolute; inset: 0; background-image: radial-gradient(rgba(255,255,255,.22) 1px, transparent 1px); background-size: 18px 18px; opacity: .35; }
    .demo-stage::after { content: ''; position: absolute; width: 420px; height: 420px; right: -140px; bottom: -160px; border-radius: 50%; background: rgba(255,255,255,.08); }
    .demo-card { position: relative; z-index: 1; background: #fff; border-radius: 10px; width: 100%; max-width: 520px; padding: 36px 40px 32px; box-shadow: 0 30px 70px rgba(4,17,61,.35); }
    .card-head { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; margin-bottom: 22px; }
    .card-head h2 { margin: 0 0 6px; font: 600 23px/1.25 'Poppins', Inter, sans-serif; color: #111827; }
    .card-head p { margin: 0; font-size: 12.5px; color: #6b7280; }
    .test-fill { border: 1px solid #e5e7eb; background: #f9fafb; border-radius: 999px; padding: 7px 10px; font-size: 11px; font-weight: 600; color: #4b5563; white-space: nowrap; cursor: pointer; }
    .test-fill:hover { border-color: #c7d2fe; color: #4e2fcc; }
    .row.two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .field { margin-bottom: 10px; }
    .field input, .field select { width: 100%; height: 44px; border: 1px solid #d1d5db; border-radius: 6px; padding: 0 12px; font: 400 13px Inter, sans-serif; color: #111827; background: #fff; outline: none; box-sizing: border-box; }
    .field input::placeholder { color: #9ca3af; }
    .field input:focus, .field select:focus { border-color: #4e2fcc; box-shadow: 0 0 0 3px rgba(14,58,171,.1); }
    .field.select { position: relative; }
    .field.select select { appearance: none; color: #4b5563; }
    .field.select i { position: absolute; right: 12px; top: 16px; font-size: 10px; color: #6b7280; pointer-events: none; }
    .err { display: block; margin-top: 4px; color: #b91c1c; font-size: 11px; }
    .interest { display: flex; align-items: center; gap: 6px; margin: 2px 0 10px; font-size: 11.5px; color: #3a56bd; background: #eff6ff; border-radius: 6px; padding: 7px 9px; }
    .btn-black { width: 100%; height: 46px; border: none; border-radius: 4px; background: #0b0b0b; color: #fff; font: 700 11px/1 'Poppins', Inter, sans-serif; letter-spacing: .12em; cursor: pointer; }
    .btn-black:hover { background: #1f1f1f; }
    .btn-dark { display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%; height: 46px; border: none; border-radius: 5px; background: #4e2fcc; color: #fff; font-weight: 600; font-size: 13px; text-decoration: none; cursor: pointer; }
    .btn-dark:hover { background: #3b23a2; }
    .btn-ghost { width: 100%; height: 42px; border: 1px solid #d1d5db; border-radius: 5px; background: #fff; color: #374151; font-weight: 600; font-size: 12.5px; cursor: pointer; margin-top: 8px; }
    .fine { margin: 10px 0 0; font-size: 11px; line-height: 1.5; color: #6b7280; text-align: center; }
    .notice { display: flex; gap: 8px; align-items: flex-start; border-radius: 6px; padding: 10px 12px; font-size: 12px; margin: 6px 0 10px; }
    .notice.error { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
    .muted-link { display: block; text-align: center; margin-top: 12px; font-size: 12px; font-weight: 600; color: #4e2fcc; text-decoration: none; }
    .muted-link:hover { text-decoration: underline; }
    .success { text-align: center; }
    .success .check, .unlocked-head .check { width: 52px; height: 52px; border-radius: 50%; background: #ecfdf5; color: #3b23a2; display: grid; place-items: center; margin: 0 auto 14px; font-size: 21px; }
    .success h2 { margin: 0 0 8px; font: 600 24px/1.2 'Poppins', Inter, sans-serif; }
    .success > p { font-size: 13px; color: #4b5563; line-height: 1.6; margin: 0 0 18px; }
    .success ol { list-style: none; margin: 0 0 22px; padding: 0; text-align: left; }
    .success li { display: flex; gap: 10px; align-items: center; font-size: 12.5px; color: #374151; padding: 9px 0; border-bottom: 1px solid #f1f5f9; }
    .success li span { width: 20px; height: 20px; border-radius: 50%; background: #eff6ff; color: #4e2fcc; display: grid; place-items: center; font-size: 10px; font-weight: 700; flex: none; }
    .access-page { min-height: 100vh; background: #f7f6f2; display: flex; flex-direction: column; align-items: center; color: #111827; font-family: Inter, sans-serif; padding-bottom: 48px; }
    .access-top { width: 100%; max-width: 1040px; display: flex; justify-content: space-between; align-items: center; padding: 24px 32px; }
    .top-link { font-size: 12.5px; font-weight: 600; color: #4e2fcc; text-decoration: none; }
    .access-card { width: 100%; max-width: 560px; margin-top: 6vh; background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 36px; box-shadow: 0 18px 50px rgba(17,24,39,.08); }
    .access-card .eyebrow { color: #4e2fcc; }
    .access-card h1 { margin: 16px 0 10px; font: 600 30px/1.2 'Poppins', Inter, sans-serif; }
    .access-card .lede { font-size: 13.5px; line-height: 1.65; color: #4b5563; margin: 0 0 24px; }
    .access-card .field label { display: block; font-size: 12px; font-weight: 600; color: #374151; margin-bottom: 6px; }
    .access-card .field input { width: 100%; height: 48px; border: 1px solid #d1d5db; border-radius: 6px; padding: 0 13px; font: 600 15px/1 'Poppins', Inter, sans-serif; letter-spacing: .08em; box-sizing: border-box; outline: none; }
    .access-card .field input:focus { border-color: #4e2fcc; box-shadow: 0 0 0 3px rgba(14,58,171,.1); }
    .unlocked-head { display: flex; gap: 14px; align-items: center; margin-bottom: 18px; }
    .unlocked-head .check { margin: 0; width: 42px; height: 42px; font-size: 17px; }
    .unlocked-head h2 { margin: 0 0 3px; font: 600 18px/1.3 'Poppins', Inter, sans-serif; }
    .unlocked-head p { margin: 0; font-size: 11.5px; color: #6b7280; }
    .account-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: #f1f5f9; border: 1px solid #f1f5f9; border-radius: 8px; overflow: hidden; margin-bottom: 18px; }
    .account-grid div { background: #fff; padding: 11px 12px; }
    .account-grid span { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: #9ca3af; margin-bottom: 3px; }
    .account-grid b { font-size: 12.5px; color: #111827; }
    .credential { border: 1px dashed #d1d5db; border-radius: 8px; padding: 12px; margin-bottom: 18px; background: #fcfcfc; }
    .credential label { font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: #9ca3af; }
    .credential-row { display: flex; align-items: center; gap: 8px; margin-top: 5px; }
    .credential-row code { flex: 1; font: 600 14px/1 'Consolas', monospace; color: #111827; }
    .credential p { margin: 6px 0 0; font-size: 10.5px; color: #9ca3af; }
    .ghost { border: 1px solid #e5e7eb; background: #fff; border-radius: 4px; padding: 5px 7px; font-size: 10.5px; font-weight: 600; color: #4b5563; cursor: pointer; }
    .ghost:hover { border-color: #c7d2fe; color: #4e2fcc; }
    @media (max-width: 980px) {
      .demo-grid { grid-template-columns: 1fr; padding: 0 20px 32px; gap: 28px; }
      .demo-copy { padding: 8px 0 0; }
      .demo-top { padding: 20px; }
      .demo-stage { padding: 22px; }
      .demo-card { padding: 26px 20px 22px; }
      .demo-copy h1 { font-size: 34px; }
      .access-card { margin: 4vh 16px 0; padding: 26px 20px; }
    }
  `]
})
export class DemoPortalComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly store = inject(DemoStore);
  private readonly session = inject(SessionService);
  private readonly api = inject(DemoApiService);
  readonly busy = signal(false);

  readonly sources = SOURCES;
  readonly gains = [
    'Clear view of workflow automation',
    'Integrate your existing systems securely',
    'Align teams with portfolio-wide visibility',
    'Transparent pricing aligned to your scale'
  ];

  readonly accessMode = signal(false);
  readonly code = signal('');
  readonly error = signal('');
  readonly touched = signal(false);
  readonly unlocked = signal<{ request: DemoRequest; account: DemoAccount } | null>(null);
  readonly showPassword = signal(false);

  readonly firstName = signal('');
  readonly lastName = signal('');
  readonly email = signal('');
  readonly phone = signal('');
  readonly company = signal('');
  readonly source = signal('');
  readonly interest = signal('');
  readonly created = signal<DemoRequest | null>(null);

  readonly minutes = computed(() => Math.max(1, Math.round(this.store.settings().demoMinutes)));
  readonly emailValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim()));
  readonly valid = computed(() =>
    !!this.firstName().trim() && !!this.lastName().trim() && this.emailValid() && !!this.company().trim()
  );

  ngOnInit() {
    this.accessMode.set(!!this.route.snapshot.data['access']);
    this.code.set((this.route.snapshot.queryParamMap.get('code') ?? '').toUpperCase());
    const product = this.route.snapshot.queryParamMap.get('product');
    if (product) {
      const match = this.store.products.find(item => item.id === product);
      if (match) this.interest.set(match.name);
    }
    void this.loadConfig();
  }

  private async loadConfig() {
    try {
      this.store.updateSettings(await this.api.config());
    } catch {
      // Booking still works; the error is shown when the user submits or unlocks.
    }
  }

  fillTest() {
    this.firstName.set('Priya');
    this.lastName.set('Shah');
    this.email.set('priya.shah@meridianfm.example');
    this.phone.set('+91 98765 43210');
    this.company.set('Meridian Facilities');
    this.source.set('Google Search');
    this.touched.set(false);
    this.error.set('');
  }

  async submit() {
    this.touched.set(true);
    this.error.set('');
    if (!this.valid()) {
      this.error.set('Add your name, a valid work email and your company to continue.');
      return;
    }
    this.busy.set(true);
    try {
      const request = await this.api.createRequest({
        firstName: this.firstName(),
        lastName: this.lastName(),
        email: this.email(),
        phone: this.phone(),
        company: this.company(),
        source: this.source(),
        interest: this.interest() || 'Full platform',
        note: ''
      });
      this.created.set(request);
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  bookAnother() {
    this.created.set(null);
    this.email.set('');
    this.phone.set('');
    this.touched.set(false);
    this.error.set('');
  }

  async unlock() {
    this.error.set('');
    if (!this.code().trim()) {
      this.error.set('Enter the one-time demo code from your email.');
      return;
    }
    this.busy.set(true);
    try {
      this.unlocked.set(await this.api.redeem(this.code()));
    } catch (error) {
      this.unlocked.set(null);
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  async launch() {
    const access = this.unlocked();
    if (!access) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.consume(access.request.id);
      // The persona is a real user (seeded from demo_accounts): sign in through the API.
      await firstValueFrom(this.session.login(access.account.email, access.account.password, false));
      this.store.startDemo(access.account);
      await this.router.navigate(['/app']);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : apiErrorMessage(error, 'Could not open the demo workspace.'));
    } finally {
      this.busy.set(false);
    }
  }

  copyPassword(password: string) {
    void navigator.clipboard?.writeText(password);
  }
}

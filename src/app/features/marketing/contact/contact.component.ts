import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { SiteChromeComponent } from '../shared/site-chrome.component';
import { RevealDirective } from '../shared/reveal.directive';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, SiteChromeComponent, RevealDirective],
  template: `
    <app-site-chrome>
      <main class="contact">
        <section class="intro" appReveal>
          <span class="eyebrow">Book a demo</span>
          <h1>Thirty minutes, your buildings</h1>
          <p>
            A facility specialist walks your portfolio through maintenance, energy, refrigeration and
            the AI agents. No slides — bring a real building.
          </p>
          <ul>
            <li>See the agents triage a live work order</li>
            <li>Connect a meter or BMS and watch the baseline build</li>
            <li>Get a per-square-foot quote for your portfolio</li>
          </ul>
          <p class="small">
            Already a customer? <a routerLink="/login">Sign in to the console</a> instead.
          </p>
        </section>

        <form class="demo-form" (ngSubmit)="submit()" appReveal data-reveal-delay="120">
          @if (!sent()) {
            <label>
              <span>Full name</span>
              <input name="name" [(ngModel)]="form.name" required placeholder="Your name" />
            </label>
            <label>
              <span>Work email</span>
              <input name="email" type="email" [(ngModel)]="form.email" required placeholder="you@company.com" />
            </label>
            <label>
              <span>Company</span>
              <input name="company" [(ngModel)]="form.company" required placeholder="Company name" />
            </label>
            <div class="row">
              <label>
                <span>Managed area (sq.ft)</span>
                <input name="area" type="number" [(ngModel)]="form.area" min="0" placeholder="250000" />
              </label>
              <label>
                <span>Buildings</span>
                <input name="buildings" type="number" [(ngModel)]="form.buildings" min="1" placeholder="12" />
              </label>
            </div>
            <label>
              <span>What should we cover?</span>
              <select name="interest" [(ngModel)]="form.interest">
                <option>Connected CMMS</option>
                <option>Connected Buildings</option>
                <option>Connected Refrigeration</option>
                <option>Atom AI Suite</option>
                <option>Pricing and rollout</option>
              </select>
            </label>
            <label>
              <span>Anything else?</span>
              <textarea name="notes" rows="3" [(ngModel)]="form.notes"
                        placeholder="Current tools, timelines, must-haves"></textarea>
            </label>
            @if (error()) { <p class="error">{{ error() }}</p> }
            <button class="btn btn-dark" type="submit">Request a demo <span class="btn-arrow">→</span></button>
            <p class="note">
              We reply within one business day. By submitting you agree to our
              <a routerLink="/contact">Privacy Policy</a>.
            </p>
          } @else {
            <div class="done">
              <span class="tick">✓</span>
              <h2>Request received</h2>
              <p>
                Thanks {{ form.name || 'there' }} — we will email {{ form.email || 'you' }} within one
                business day to schedule your walkthrough.
              </p>
              <a class="btn btn-outline" routerLink="/pricing">See pricing in the meantime</a>
            </div>
          }
        </form>
      </main>
    </app-site-chrome>
  `,
  styles: [`
    :host { --ink: #0a0a0a; --muted: #737373; --line: #e5e5e5; display: block; }
    :host ::ng-deep .reveal { opacity: 0; transform: translateY(18px); transition: opacity .7s cubic-bezier(.16,1,.3,1), transform .7s cubic-bezier(.16,1,.3,1); }
    :host ::ng-deep .reveal.revealed { opacity: 1; transform: none; }

    .contact {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 56px;
      padding: 64px 40px 90px;
      max-width: 1180px;
      margin: 0 auto;
      color: var(--ink);
    }

    .eyebrow { font-size: 12px; letter-spacing: .18em; text-transform: uppercase; color: #8a7f68; }
    .intro h1 {
      margin: 14px 0 18px;
      font-family: 'Libre Caslon Display', Georgia, serif;
      font-weight: 400;
      font-size: clamp(34px, 4.2vw, 52px);
      line-height: 1.07;
      letter-spacing: -.015em;
    }
    .intro p { margin: 0 0 20px; font-size: 15.5px; line-height: 1.65; color: var(--muted); max-width: 480px; }
    .intro ul { list-style: none; margin: 0 0 22px; padding: 0; display: grid; gap: 10px; }
    .intro li { position: relative; padding-left: 18px; font-size: 14px; color: #404040; }
    .intro li::before { content: ''; position: absolute; left: 0; top: 6px; width: 8px; height: 8px; border-radius: 50%; background: #2e9e5b; }
    .intro .small { font-size: 13px; color: var(--muted); }
    .intro .small a { text-decoration: underline; }

    .demo-form {
      background: #fdfbf6;
      border: 1px solid #eee9dc;
      border-radius: 18px;
      padding: 30px;
      display: grid;
      gap: 14px;
      align-content: start;
    }
    label { display: grid; gap: 6px; }
    label span { font-size: 12.5px; font-weight: 600; color: #404040; }
    input, select, textarea {
      padding: 11px 13px;
      border: 1px solid #e2ded4;
      border-radius: 9px;
      font-size: 14px;
      font-family: inherit;
      background: #fff;
      outline: none;
    }
    input:focus, select:focus, textarea:focus { border-color: #b7ad96; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .btn { width: 100%; height: 46px; }
    .note { margin: 0; font-size: 11.5px; color: #8a857c; text-align: center; }
    .note a { text-decoration: underline; }
    .error { margin: 0; font-size: 12.5px; color: #b3261e; }

    .done { text-align: center; padding: 34px 8px; display: grid; gap: 12px; justify-items: center; }
    .tick {
      width: 46px; height: 46px; border-radius: 50%;
      display: grid; place-items: center;
      background: #eaf7ef; color: #2e9e5b; font-size: 20px;
    }
    .done h2 { margin: 0; font-size: 22px; }
    .done p { margin: 0; font-size: 14px; line-height: 1.6; color: var(--muted); }

    @media (max-width: 880px) {
      .contact { grid-template-columns: 1fr; padding: 40px 20px 60px; gap: 28px; }
    }
  `]
})
export class ContactComponent {
  form = { name: '', email: '', company: '', area: null as number | null, buildings: null as number | null, interest: 'Connected CMMS', notes: '' };
  sent = signal(false);
  error = signal('');

  submit() {
    if (!this.form.name.trim() || !this.form.email.trim() || !this.form.company.trim()) {
      this.error.set('Name, work email and company are required.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.form.email)) {
      this.error.set('Enter a valid work email.');
      return;
    }

    this.error.set('');
    localStorage.setItem('facilio.demoRequest', JSON.stringify({ ...this.form, at: new Date().toISOString() }));
    this.sent.set(true);
  }
}

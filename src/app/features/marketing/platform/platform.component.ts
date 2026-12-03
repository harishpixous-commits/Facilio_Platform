import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SiteChromeComponent } from '../shared/site-chrome.component';
import { RevealDirective } from '../shared/reveal.directive';

interface ProductPage {
  eyebrow: string;
  title: string;
  intro: string;
  image: string;
  bullets: string[];
  features: { title: string; text: string }[];
}

const PAGES: Record<string, ProductPage> = {
  cmms: {
    eyebrow: 'Connected CMMS',
    title: 'Maintenance that runs itself',
    intro:
      'Planned and reactive work on one board: work orders, asset hierarchies, preventive schedules, technician dispatch and SLA tracking — with agents that triage requests before they pile up.',
    image: 'assets/facilio/images/homepage-2026/products/cmms.webp',
    bullets: ['Work orders and checklists', 'Asset and inventory records', 'Preventive schedules', 'SLA and escalation'],
    features: [
      { title: 'Triage agent', text: 'Reads each tenant request, classifies it and assigns the right trade with the right priority.' },
      { title: 'Mobile-first technicians', text: 'Checklists, photos and parts consumption captured from the phone on site.' },
      { title: 'Portfolio visibility', text: 'Every site, building and asset roll up into one maintenance health score.' }
    ]
  },
  buildings: {
    eyebrow: 'Connected Buildings',
    title: 'Energy, water and emissions in one place',
    intro:
      'Connect meters, BMS and IoT sensors to see consumption by building, catch anomalies the day they start, and report sustainability from live data instead of spreadsheets.',
    image: 'assets/facilio/images/homepage-2026/products/buildings.webp',
    bullets: ['Meter and BMS ingestion', 'Anomaly detection', 'Carbon and ESG reporting', 'Utility bill reconciliation'],
    features: [
      { title: 'Live baselines', text: 'Degree-day normalised baselines per building, so savings are measured, not estimated.' },
      { title: 'Anomaly follow-up', text: 'Each spike opens a tracked task with an owner instead of an ignored alert.' },
      { title: 'Sustainability reports', text: 'Scope 1 and 2 emissions exported for disclosure without a data team.' }
    ]
  },
  refrigeration: {
    eyebrow: 'Connected Refrigeration',
    title: 'Cold chain compliance without the clipboard',
    intro:
      'Temperature, defrost cycles and alarms across retail refrigeration, escalated to the right technician with evidence attached to every excursion.',
    image: 'assets/facilio/images/homepage-2026/products/refrigeration.webp',
    bullets: ['Temperature monitoring', 'Alarm escalation', 'Compliance logs', 'Store-level dashboards'],
    features: [
      { title: 'Excursion workflow', text: 'A temperature breach becomes a task with an owner, deadline and photo evidence.' },
      { title: 'Store scorecards', text: 'Compare stores on uptime, excursions and response time.' },
      { title: 'Audit exports', text: 'HACCP-style logs exported per store, per period.' }
    ]
  },
  atom: {
    eyebrow: 'Atom AI Suite',
    title: 'Agents that work inside your permissions',
    intro:
      'AP processing, work-order triage, energy follow-up and portfolio Q&A. Agents act with the same role permissions as your team, and every action lands in the audit trail.',
    image: 'assets/facilio/images/homepage-2026/results/after-invoice.webp',
    bullets: ['AP invoice processing', 'Work-order triage', 'Portfolio Q&A', 'Full audit trail'],
    features: [
      { title: 'Grounded answers', text: 'Every answer is built from org-scoped queries first, so it cannot invent a number.' },
      { title: 'Provider agnostic', text: 'OpenAI, Anthropic, Gemini, Azure OpenAI, OpenRouter, Bedrock or a local model.' },
      { title: 'Cost guardrails', text: 'Monthly caps per tenant, and a deterministic fallback when the cap is reached.' }
    ]
  }
};

@Component({
  selector: 'app-platform',
  standalone: true,
  imports: [CommonModule, RouterModule, SiteChromeComponent, RevealDirective],
  template: `
    <app-site-chrome>
      <main class="product">
        <section class="product-hero">
          <div class="product-copy">
            <span class="eyebrow" appReveal>{{ page.eyebrow }}</span>
            <h1 appReveal data-reveal-delay="60">{{ page.title }}</h1>
            <p appReveal data-reveal-delay="120">{{ page.intro }}</p>
            <div class="product-actions" appReveal data-reveal-delay="180">
              <a class="btn btn-dark" routerLink="/contact">Book a demo <span class="btn-arrow">→</span></a>
              <a class="btn btn-outline" routerLink="/pricing">View pricing</a>
            </div>
            <ul class="bullets" appReveal data-reveal-delay="240">
              @for (bullet of page.bullets; track bullet) { <li>{{ bullet }}</li> }
            </ul>
          </div>

          <figure class="product-media" appReveal data-reveal-delay="120">
            <img [src]="page.image" [alt]="page.eyebrow" />
          </figure>
        </section>

        <section class="feature-grid">
          @for (feature of page.features; track feature.title; let i = $index) {
            <article class="feature" appReveal [attr.data-reveal-delay]="i * 80">
              <h2>{{ feature.title }}</h2>
              <p>{{ feature.text }}</p>
            </article>
          }
        </section>

        <section class="rail-section">
          <header appReveal>
            <h2>Built from the same platform</h2>
            <p>Every module shares the ledger, permissions, audit and agents.</p>
          </header>
          <div class="rail">
            @for (other of otherPages; track other.slug) {
              <a class="rail-card" [routerLink]="['/platform', other.slug]">
                <img [src]="other.image" [alt]="other.eyebrow" />
                <div>
                  <strong>{{ other.eyebrow }}</strong>
                  <span>{{ other.title }}</span>
                </div>
              </a>
            }
          </div>
        </section>
      </main>
    </app-site-chrome>
  `,
  styles: [`
    :host { --ink: #0a0a0a; --muted: #737373; --line: #e5e5e5; --paper: #fefcf6; display: block; }
    :host ::ng-deep .reveal { opacity: 0; transform: translateY(18px); transition: opacity .7s cubic-bezier(.16,1,.3,1), transform .7s cubic-bezier(.16,1,.3,1); }
    :host ::ng-deep .reveal.revealed { opacity: 1; transform: none; }

    .product { color: var(--ink); }
    .product-hero {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 48px;
      align-items: center;
      padding: 64px 40px 56px;
      max-width: 1240px;
      margin: 0 auto;
    }
    .eyebrow { font-size: 12px; letter-spacing: .18em; text-transform: uppercase; color: #8a7f68; }
    .product-copy h1 {
      margin: 14px 0 18px;
      font-family: 'Libre Caslon Display', Georgia, serif;
      font-weight: 400;
      font-size: clamp(34px, 4.4vw, 56px);
      line-height: 1.06;
      letter-spacing: -.015em;
    }
    .product-copy p { margin: 0 0 24px; font-size: 15.5px; line-height: 1.65; color: var(--muted); max-width: 560px; }
    .product-actions { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 22px; }
    .bullets { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; }
    .bullets li { position: relative; padding-left: 18px; font-size: 13.5px; color: #404040; }
    .bullets li::before { content: ''; position: absolute; left: 0; top: 5px; width: 8px; height: 8px; border-radius: 50%; background: #2e9e5b; }

    .product-media { margin: 0; }
    .product-media img {
      width: 100%;
      display: block;
      border-radius: 16px;
      border: 1px solid #ece9e1;
      box-shadow: 0 40px 80px rgba(0,0,0,.12);
    }

    .feature-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 1px;
      background: var(--line);
      border-top: 1px solid var(--line);
      border-bottom: 1px solid var(--line);
    }
    .feature { background: var(--paper); padding: 34px 32px; }
    .feature h2 { margin: 0 0 10px; font-size: 17px; font-weight: 600; }
    .feature p { margin: 0; font-size: 14px; line-height: 1.6; color: var(--muted); }

    .rail-section { padding: 60px 40px 80px; max-width: 1240px; margin: 0 auto; }
    .rail-section header { margin-bottom: 26px; }
    .rail-section h2 {
      margin: 0 0 8px;
      font-family: 'Libre Caslon Display', Georgia, serif;
      font-weight: 400;
      font-size: clamp(26px, 3vw, 38px);
    }
    .rail-section p { margin: 0; font-size: 14.5px; color: var(--muted); }

    .rail {
      display: flex;
      gap: 18px;
      overflow-x: auto;
      padding-bottom: 12px;
      scroll-snap-type: x mandatory;
    }
    .rail-card {
      flex: 0 0 320px;
      border: 1px solid #ece9e1;
      border-radius: 14px;
      overflow: hidden;
      background: #fff;
      scroll-snap-align: start;
      transition: transform .3s ease, box-shadow .3s ease;
    }
    .rail-card:hover { transform: translateY(-4px); box-shadow: 0 26px 50px rgba(0,0,0,.1); }
    .rail-card img { width: 100%; height: 160px; object-fit: cover; display: block; }
    .rail-card div { padding: 16px 18px 20px; display: grid; gap: 4px; }
    .rail-card strong { font-size: 14px; }
    .rail-card span { font-size: 13px; color: var(--muted); line-height: 1.45; }

    @media (max-width: 900px) {
      .product-hero { grid-template-columns: 1fr; padding: 40px 20px; gap: 28px; }
      .feature-grid { grid-template-columns: 1fr; }
      .rail-section { padding: 40px 20px 60px; }
    }
  `]
})
export class PlatformComponent implements OnInit {
  page: ProductPage = PAGES['cmms'];
  otherPages: { slug: string; eyebrow: string; title: string; image: string }[] = [];

  constructor(private route: ActivatedRoute) {}

  ngOnInit() {
    const slug = this.route.snapshot.paramMap.get('slug') ?? 'cmms';
    this.page = PAGES[slug] ?? PAGES['cmms'];
    this.otherPages = Object.entries(PAGES)
      .filter(([key]) => key !== slug)
      .map(([key, page]) => ({ slug: key, eyebrow: page.eyebrow, title: page.title, image: page.image }));
  }
}

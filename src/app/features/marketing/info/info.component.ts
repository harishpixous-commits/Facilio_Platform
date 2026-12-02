import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { SiteChromeComponent } from '../shared/site-chrome.component';
import { RevealDirective } from '../shared/reveal.directive';

interface CardItem {
  title: string;
  text: string;
  tag?: string;
}

interface InfoPage {
  eyebrow: string;
  title: string;
  intro: string;
  cards: CardItem[];
}

const INFO: Record<string, InfoPage> = {
  customers: {
    eyebrow: 'Customers',
    title: 'Portfolios that run on Facilio',
    intro:
      'Retail chains, commercial portfolios, hospitals and campuses run maintenance, energy, refrigeration and billing on one platform.',
    cards: [
      { title: 'National retail chain', text: '214 stores, 6.4M sq.ft — cut reactive maintenance tickets by a third in two quarters.', tag: 'Retail' },
      { title: 'Commercial portfolio', text: '38 buildings, 2.1M sq.ft — energy anomalies caught the same day with agent follow-up.', tag: 'Commercial' },
      { title: 'Hospital campus', text: '9 blocks, 640k sq.ft — SLA compliance moved from 71% to 96% in one year.', tag: 'Healthcare' },
      { title: 'Cold chain operator', text: '96 stores — excursions escalated with photo evidence, audit exports without spreadsheets.', tag: 'Refrigeration' },
      { title: 'Education campus', text: '12 campuses — tenant requests triaged by an agent before reaching the help desk.', tag: 'Education' },
      { title: 'Industrial group', text: '22 sites — one ledger across rent, service income and maintenance cost.', tag: 'Industrial' }
    ]
  },
  resources: {
    eyebrow: 'Resources',
    title: 'Guides, demos and reports',
    intro:
      'Everything we publish about running facility operations with agents: implementation guides, benchmark reports and recorded walkthroughs.',
    cards: [
      { title: 'The agentic FM playbook', text: 'How to move from reactive tickets to agent-triaged maintenance in 90 days.', tag: 'Guide' },
      { title: 'Energy benchmarking 2026', text: 'Normalised energy intensity across 1,400 buildings in six Indian cities.', tag: 'Report' },
      { title: 'AP processing agent demo', text: 'Watch an invoice get read, matched and posted to the ledger in four minutes.', tag: 'Demo' },
      { title: 'Cold chain compliance checklist', text: 'The evidence to keep per store when a temperature excursion happens.', tag: 'Checklist' },
      { title: 'Ledger for facility teams', text: 'Why double-entry accounting belongs inside your CMMS, not beside it.', tag: 'Guide' },
      { title: 'Migration from spreadsheets', text: 'A phased cutover plan for occupancy, rent rolls and maintenance history.', tag: 'Guide' }
    ]
  },
  company: {
    eyebrow: 'Company',
    title: 'Built by facility operators',
    intro:
      'Facilio was started by people who ran buildings, then built the software they wished existed — one platform for operations, money and agents.',
    cards: [
      { title: 'Our approach', text: 'One data model for spaces, assets, tenants and money, so reports never need reconciling by hand.', tag: 'About' },
      { title: 'Careers', text: 'We hire engineers, facility specialists and designers across Chennai and remote India.', tag: 'Careers' },
      { title: 'Contact', text: 'Sales, support and partnership enquiries reach a human within one business day.', tag: 'Contact' },
      { title: 'Security', text: 'Tenant isolation, role-based access, audit trails and encrypted credentials by default.', tag: 'Trust' }
    ]
  }
};

@Component({
  selector: 'app-info',
  standalone: true,
  imports: [CommonModule, RouterModule, SiteChromeComponent, RevealDirective],
  template: `
    <app-site-chrome>
      <main class="info">
        <header class="info-head" appReveal>
          <span class="eyebrow">{{ page.eyebrow }}</span>
          <h1>{{ page.title }}</h1>
          <p>{{ page.intro }}</p>
        </header>

        <div class="cards">
          @for (card of page.cards; track card.title; let i = $index) {
            <article class="info-card" appReveal [attr.data-reveal-delay]="(i % 3) * 80">
              @if (card.tag) { <span class="pill">{{ card.tag }}</span> }
              <h2>{{ card.title }}</h2>
              <p>{{ card.text }}</p>
              <a routerLink="/contact">Talk to us →</a>
            </article>
          }
        </div>

        <section class="band" appReveal>
          <h2>Ready to see it on your portfolio?</h2>
          <div class="band-actions">
            <a class="btn btn-dark" routerLink="/contact">Book a demo <span class="btn-arrow">→</span></a>
            <a class="btn btn-outline" routerLink="/pricing">View pricing</a>
          </div>
        </section>
      </main>
    </app-site-chrome>
  `,
  styles: [`
    :host { --ink: #0a0a0a; --muted: #737373; --line: #e5e5e5; display: block; }
    :host ::ng-deep .reveal { opacity: 0; transform: translateY(18px); transition: opacity .7s cubic-bezier(.16,1,.3,1), transform .7s cubic-bezier(.16,1,.3,1); }
    :host ::ng-deep .reveal.revealed { opacity: 1; transform: none; }

    .info { padding: 64px 40px 20px; max-width: 1200px; margin: 0 auto; color: var(--ink); }
    .info-head { max-width: 760px; margin-bottom: 40px; }
    .eyebrow { font-size: 12px; letter-spacing: .18em; text-transform: uppercase; color: #8a7f68; }
    .info-head h1 {
      margin: 12px 0 16px;
      font-family: 'Libre Caslon Display', Georgia, serif;
      font-weight: 400;
      font-size: clamp(34px, 4.4vw, 54px);
      line-height: 1.07;
      letter-spacing: -.015em;
    }
    .info-head p { margin: 0; font-size: 15.5px; line-height: 1.65; color: var(--muted); }

    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
    .info-card {
      border: 1px solid #ece9e1;
      border-radius: 14px;
      padding: 26px 24px;
      background: #fff;
      display: grid;
      gap: 8px;
      align-content: start;
      transition: transform .28s ease, box-shadow .28s ease, border-color .28s ease;
    }
    .info-card:hover { transform: translateY(-4px); box-shadow: 0 28px 56px rgba(0,0,0,.08); border-color: #ded8c9; }
    .pill {
      justify-self: start;
      font-size: 10.5px;
      letter-spacing: .1em;
      text-transform: uppercase;
      color: #6f6552;
      background: #f6f2e8;
      border-radius: 999px;
      padding: 4px 10px;
    }
    .info-card h2 { margin: 2px 0 0; font-size: 18px; font-weight: 600; letter-spacing: -.01em; }
    .info-card p { margin: 0; font-size: 13.8px; line-height: 1.6; color: var(--muted); }
    .info-card a { font-size: 13px; font-weight: 600; margin-top: 6px; }

    .band {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      flex-wrap: wrap;
      margin: 56px 0 60px;
      padding: 34px 38px;
      border-radius: 16px;
      background: linear-gradient(120deg, #0a0a0a, #241d41 65%, #352366);
      color: #fff;
    }
    .band h2 { margin: 0; font-family: 'Libre Caslon Display', Georgia, serif; font-weight: 400; font-size: clamp(22px, 2.6vw, 30px); }
    .band-actions { display: flex; gap: 12px; flex-wrap: wrap; }
    .band .btn-dark { background: #fff; color: #0a0a0a; }
    .band .btn-outline { border-color: #4c4560; color: #fff; background: transparent; }

    @media (max-width: 720px) {
      .info { padding: 40px 20px 10px; }
      .cards { grid-template-columns: 1fr; }
      .band { padding: 26px 22px; margin: 40px 0; }
    }
  `]
})
export class InfoComponent implements OnInit {
  page: InfoPage = INFO['customers'];

  constructor(private route: ActivatedRoute) {}

  ngOnInit() {
    const key = (this.route.snapshot.data['page'] as string) ?? 'customers';
    this.page = INFO[key] ?? INFO['customers'];
  }
}

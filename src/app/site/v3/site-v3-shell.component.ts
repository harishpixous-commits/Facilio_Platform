import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  ViewEncapsulation,
  inject,
  signal
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { SiteMotion, startSiteMotion } from './site-v3-motion';

type ChatMessage = { from: 'ai' | 'me'; text: string };

/** Answers for the site assistant. Each one names the room it lives in. */
const CHAT_ANSWERS: { match: RegExp; text: string }[] = [
  {
    match: /price|pricing|cost|plan|trial/i,
    text: 'Plans are on the pricing page: Starter, Growth and Enterprise. Every plan covers the full console — the difference is the number of buildings and the support level. You can start a trial from there.'
  },
  {
    match: /demo|book|meet|call|talk|sales/i,
    text: 'Bring one building to the demo. We load it, and your team walks through a full month of operations. Use Book a demo in the top bar.'
  },
  {
    match: /asset|maintenance|work order|inspection|technician|mobile|offline/i,
    text: 'The platform page lists the operations side: assets, work orders with SLA clocks, inspections on a phone, spare parts and vendors. The technician view works offline and sends when the signal returns.'
  },
  {
    match: /tenant|lease|invoice|billing|account|money|ledger/i,
    text: 'Tenants, spaces, leases and money sit on one customer record. The finance side covers invoices, receipts, reminders, the ledger and the trial balance.'
  },
  {
    match: /role|permission|security|access|audit/i,
    text: 'There are six built-in roles: owner, facility manager, accountant, technician, viewer and tenant. The API applies the permissions, so a screen never shows a number the role may not read. Every change is in the audit log.'
  }
];


/**
 * The new public website shell (v3): its own header, footer and design system.
 * It replaces the CMS page shell for the main marketing paths only; every other
 * address still falls through to the CMS route.
 */
@Component({
  selector: 'site-v3-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  styleUrl: './site-v3.scss',
  template: `
    <div class="v3">
      <div class="v3-progress" aria-hidden="true"><span></span></div>

      <header class="v3-nav" [class.is-solid]="scrolled()" [class.menu-open]="menu()">
        <div class="v3-nav-inner">
          <a class="v3-brand" routerLink="/" aria-label="Facilio home">
            <span class="v3-brand-mark" aria-hidden="true"></span>
            <span class="v3-brand-word">facilio</span>
          </a>

          <nav class="v3-links" aria-label="Main">
            <a routerLink="/platform" routerLinkActive="is-active">Platform</a>
            <a routerLink="/solutions" routerLinkActive="is-active">Solutions</a>
            <a routerLink="/pricing" routerLinkActive="is-active">Pricing</a>
            <a routerLink="/customers" routerLinkActive="is-active">Customers</a>
            <a routerLink="/company" routerLinkActive="is-active">Company</a>
          </nav>

          <div class="v3-actions">
            <a class="v3-link-quiet" routerLink="/login">Sign in</a>
            <a class="v3-btn v3-btn-line v3-btn-sm v3-nav-contact" routerLink="/contact">Contact us</a>
            <a class="v3-btn v3-btn-solid v3-btn-sm" routerLink="/request-demo">Book a demo</a>
            <button class="v3-burger" type="button" (click)="menu.set(!menu())"
                    [attr.aria-expanded]="menu()" aria-label="Menu">
              <span></span><span></span>
            </button>
          </div>
        </div>

        @if (menu()) {
          <div class="v3-mobile">
            <a routerLink="/platform" (click)="menu.set(false)">Platform</a>
            <a routerLink="/solutions" (click)="menu.set(false)">Solutions</a>
            <a routerLink="/pricing" (click)="menu.set(false)">Pricing</a>
            <a routerLink="/customers" (click)="menu.set(false)">Customers</a>
            <a routerLink="/company" (click)="menu.set(false)">Company</a>
            <a routerLink="/contact" (click)="menu.set(false)">Contact</a>
            <a class="v3-btn v3-btn-solid" routerLink="/request-demo" (click)="menu.set(false)">Book a demo</a>
            <a class="v3-link-quiet" routerLink="/login" (click)="menu.set(false)">Sign in</a>
          </div>
        }
      </header>

      <main class="v3-main">
        <router-outlet />
      </main>

      <footer class="v3-footer">
        <div class="v3-footer-top">
          <div class="v3-footer-brand">
            <a class="v3-brand v3-brand-light" routerLink="/">
              <span class="v3-brand-mark" aria-hidden="true"></span>
              <span class="v3-brand-word">facilio</span>
            </a>
            <p>The operating system for buildings. Assets, maintenance, tenants, leases and money — one console, six roles, no spreadsheets.</p>
            <a class="v3-btn v3-btn-ghost v3-btn-sm" routerLink="/request-demo">Book a demo</a>
          </div>

          <div class="v3-footer-col">
            <h4>Platform</h4>
            <a routerLink="/platform">Overview</a>
            <a routerLink="/platform" fragment="modules">Modules</a>
            <a routerLink="/solutions">Solutions</a>
            <a routerLink="/pricing">Pricing</a>
          </div>

          <div class="v3-footer-col">
            <h4>Company</h4>
            <a routerLink="/company">About us</a>
            <a routerLink="/customers">Customers</a>
            <a routerLink="/contact">Contact</a>
            <a routerLink="/request-demo">Book a demo</a>
          </div>

          <div class="v3-footer-col">
            <h4>Product access</h4>
            <a routerLink="/login">Sign in</a>
            <a routerLink="/request-demo">Start a trial</a>
            <a href="/app">Open the console</a>
          </div>
        </div>

        <div class="v3-footer-mark" aria-hidden="true">facilio</div>

        <div class="v3-footer-bottom">
          <span>© {{ year }} Facilio · PIXOUS Technologies</span>
          <span class="v3-footer-note">Built, hosted and supported in India</span>
        </div>
      </footer>

      <div class="v3-chat">
        @if (chatOpen()) {
          <section class="v3-chat-panel" aria-label="Ask Facilio AI">
            <header class="v3-chat-head">
              <span class="v3-orb" aria-hidden="true">
                <span class="v3-orb-fluid">
                  <span class="v3-orb-blob v3-orb-a"></span>
                  <span class="v3-orb-blob v3-orb-b"></span>
                  <span class="v3-orb-blob v3-orb-c"></span>
                  <span class="v3-orb-blob v3-orb-d"></span>
                  <span class="v3-orb-blob v3-orb-e"></span>
                </span>
                <svg class="v3-orb-star" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M8 0C8.7 5.1 10.9 7.3 16 8C10.9 8.7 8.7 10.9 8 16C7.3 10.9 5.1 8.7 0 8C5.1 7.3 7.3 5.1 8 0Z" fill="#fff" />
                </svg>
              </span>
              <div>
                <strong>Facilio AI</strong>
                <span>Demo assistant · answers from this site</span>
              </div>
              <button class="v3-chat-close" type="button" (click)="chatOpen.set(false)" aria-label="Close">×</button>
            </header>

            <div class="v3-chat-body" aria-live="polite">
              @for (m of messages(); track $index) {
                <p class="v3-chat-msg" [class.is-ai]="m.from === 'ai'" [class.is-me]="m.from === 'me'">{{ m.text }}</p>
              }
              <span class="v3-chat-ask">Try asking</span>
              <div class="v3-chat-quick">
                @for (q of quick; track q) {
                  <button type="button" (click)="ask(q)">{{ q }}</button>
                }
              </div>
            </div>

            <p class="v3-chat-note">Demo only. The answers come from this site's pages, not from your buildings.</p>

            <form class="v3-chat-form" (submit)="send($event)">
              <input name="question" [value]="draft()" (input)="draft.set($any($event.target).value)"
                     placeholder="Ask about assets, billing, roles…" aria-label="Your question" autocomplete="off" />
              <button class="v3-chat-send" type="submit" aria-label="Send">→</button>
            </form>
          </section>
        }

        <button class="v3-chat-btn" type="button" (click)="chatOpen.set(!chatOpen())"
                [attr.aria-expanded]="chatOpen()" aria-label="Ask Facilio AI">
          <span class="v3-orb" aria-hidden="true">
            <span class="v3-orb-fluid">
              <span class="v3-orb-blob v3-orb-a"></span>
              <span class="v3-orb-blob v3-orb-b"></span>
              <span class="v3-orb-blob v3-orb-c"></span>
              <span class="v3-orb-blob v3-orb-d"></span>
              <span class="v3-orb-blob v3-orb-e"></span>
            </span>
            <svg class="v3-orb-star" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 0C8.7 5.1 10.9 7.3 16 8C10.9 8.7 8.7 10.9 8 16C7.3 10.9 5.1 8.7 0 8C5.1 7.3 7.3 5.1 8 0Z" fill="#fff" />
            </svg>
          </span>
          Ask Facilio AI
        </button>
      </div>
    </div>
  `
})
export class SiteV3ShellComponent {
  readonly year = new Date().getFullYear();
  readonly scrolled = signal(false);
  readonly menu = signal(false);

  readonly chatOpen = signal(false);
  readonly draft = signal('');
  readonly quick = ['What is Facilio?', 'How does pricing work?', 'Book a demo'];
  readonly messages = signal<ChatMessage[]>([
    {
      from: 'ai',
      text: 'Hello. Ask me about the modules, the roles, the pricing or the demo. I can also point you to the right page.'
    }
  ]);

  ask(question: string): void {
    const text = question.trim();
    if (!text) return;
    this.draft.set('');
    this.messages.update((list) => [...list, { from: 'me', text }]);

    const hit = CHAT_ANSWERS.find((answer) => answer.match.test(text));
    const reply = hit
      ? hit.text
      : 'I can help with the modules, the roles, the AI agents, the pricing and the demo. For anything else, the contact page reaches the team directly.';

    setTimeout(() => this.messages.update((list) => [...list, { from: 'ai', text: reply }]), 320);
  }

  send(event: Event): void {
    event.preventDefault();
    this.ask(this.draft());
  }

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private motion: SiteMotion | null = null;

  constructor() {
    const router = inject(Router);
    const destroyRef = inject(DestroyRef);

    this.mountMotion();
    router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => this.mountMotion());
    destroyRef.onDestroy(() => {
      this.motion?.destroy();
      this.motion = null;
    });
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.scrolled.set(window.scrollY > 12);
  }

  /** Start motion after the routed view has painted. */
  private mountMotion(): void {
    this.motion?.destroy();
    this.motion = null;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        this.motion = startSiteMotion(this.host.nativeElement);
      });
    });
  }
}

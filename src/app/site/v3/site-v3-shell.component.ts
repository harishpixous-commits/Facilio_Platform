import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  ViewEncapsulation,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { SiteMotion, startSiteMotion } from './site-v3-motion';
import { SiteApiService } from '../data/site-api.service';
import { SiteLink } from '../data/site.models';
import { SiteV3SeoService } from './site-v3-seo.service';
import { SiteV3AnalyticsService } from './site-v3-analytics.service';

type ChatTurn = { question: string; answer: string | null; link?: SiteLink; failed?: boolean };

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
      <a class="v3-skip" href="#main">Skip to content</a>
      <div class="v3-progress" aria-hidden="true"><span></span></div>

      <header class="v3-nav" [class.is-solid]="scrolled()" [class.menu-open]="menu()">
        <div class="v3-nav-inner">
          <a class="v3-brand" routerLink="/" aria-label="Facilio home">
            <span class="v3-brand-mark" aria-hidden="true"></span>
            <span class="v3-brand-word">facilio</span>
          </a>

          <nav class="v3-links" aria-label="Main">
            <a routerLink="/platform" routerLinkActive="is-active">Platform</a>
            <a routerLink="/demos" routerLinkActive="is-active">Demos</a>
            <a routerLink="/solutions" routerLinkActive="is-active">Solutions</a>
            <a routerLink="/pricing" routerLinkActive="is-active">Pricing</a>
            <a routerLink="/customers" routerLinkActive="is-active">Customers</a>
            <a routerLink="/company" routerLinkActive="is-active">Company</a>
          </nav>

          <div class="v3-actions">
            <a class="v3-link-quiet" routerLink="/login">Sign in</a>
            <a class="v3-btn v3-btn-line v3-btn-sm v3-nav-contact" routerLink="/contact">Contact us</a>
            <a class="v3-btn v3-btn-solid v3-btn-sm" routerLink="/request-demo">Book a demo</a>
            <button class="v3-burger" type="button" aria-controls="v3-mobile-menu" (click)="menu.set(!menu())"
                    [attr.aria-expanded]="menu()" aria-label="Menu">
              <span></span><span></span>
            </button>
          </div>
        </div>

        @if (menu()) {
          <div class="v3-mobile" id="v3-mobile-menu">
            <a routerLink="/platform" (click)="menu.set(false)">Platform</a>
            <a routerLink="/demos" (click)="menu.set(false)">Demos</a>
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

      <main class="v3-main" id="main" tabindex="-1">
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
            <a routerLink="/integrations">Integrations</a>
            <a routerLink="/security">Security</a>
            <a routerLink="/pricing">Pricing</a>
          </div>

          <div class="v3-footer-col">
            <h4>Company</h4>
            <a routerLink="/company">About us</a>
            <a routerLink="/customers">Customers</a>
            <a routerLink="/resources">Resources</a>
            <a routerLink="/careers">Careers</a>
            <a routerLink="/partners">Partners</a>
            <a routerLink="/contact">Contact</a>
          </div>

          <div class="v3-footer-col">
            <h4>Tools</h4>
            <a routerLink="/roi">ROI calculator</a>
            <a routerLink="/request-demo">Book a demo</a>
            <a routerLink="/login">Sign in</a>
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
        <button #chatBtn class="v3-chat-btn" type="button" aria-haspopup="dialog" aria-controls="v3-chat-panel"
                [class.is-hidden]="chatOpen()" [attr.aria-expanded]="chatOpen()" (click)="toggleChat()">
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
          <span>Ask Facilio AI</span>
        </button>

        <section class="v3-chat-panel" id="v3-chat-panel" [class.is-open]="chatOpen()" [attr.inert]="chatOpen() ? null : ''"
                 [attr.aria-hidden]="chatOpen() ? null : 'true'" role="dialog" aria-modal="false" aria-label="Facilio AI">
            <header class="v3-chat-head">
              <div class="v3-chat-title">
                <strong>Facilio AI</strong>
                <span>AI assistant</span>
              </div>
              <div class="v3-chat-tools">
                <button type="button" title="New chat" aria-label="New chat" (click)="resetChat()">⤢</button>
                <button class="v3-chat-close" type="button" title="Close" aria-label="Close" (click)="closeChat()">×</button>
              </div>
            </header>

            <div class="v3-chat-body" #chatBody>
              @if (!turns().length) {
                <div class="v3-chat-orb" aria-hidden="true">
                  <span class="v3-chat-halo"></span>
                  <span class="v3-chat-ring v3-chat-ring-3"></span>
                  <span class="v3-chat-ring v3-chat-ring-1"></span>
                  <span class="v3-chat-ring v3-chat-ring-2"></span>
                  <span class="v3-orb">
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
                </div>
                <h2 class="v3-chat-h2">What can I help with?</h2>
                <p class="v3-chat-sub">Ask about Facilio's products, pricing or integrations.</p>
                <div class="v3-chat-cards">
                  @for (card of chatCards; track card.title) {
                    <a class="v3-chat-card" [routerLink]="card.href" (click)="closeChat(false)">
                      <strong>{{ card.title }}</strong>
                      <span>{{ card.description }}</span>
                    </a>
                  }
                </div>
              } @else {
                <div class="v3-chat-thread" aria-live="polite">
                  @for (turn of turns(); track $index) {
                    <div class="v3-chat-msg is-you"><strong>You</strong><span>{{ turn.question }}</span></div>
                    <div class="v3-chat-msg" [class.is-error]="turn.failed">
                      <strong>Facilio AI</strong>
                      @if (turn.answer === null) {
                        <span class="v3-chat-typing" aria-label="Answering"><i></i><i></i><i></i></span>
                      } @else {
                        <span>{{ turn.answer }}</span>
                        @if (turn.link; as link) {
                          <a class="v3-chat-link" [routerLink]="link.href">{{ link.label }} →</a>
                        }
                      }
                    </div>
                  }
                </div>
              }
              <div class="v3-chat-ctas">
                <a class="v3-chat-pill is-dark" routerLink="/platform" fragment="ai" (click)="closeChat(false)">See AI agents in action</a>
                <a class="v3-chat-pill" routerLink="/request-demo" (click)="closeChat(false)">Request a demo</a>
              </div>
            </div>

            <form class="v3-chat-form" (submit)="send($event)">
              <input #chatInput name="question" [value]="draft()" (input)="draft.set($any($event.target).value)"
                     placeholder="Ask Facilio anything..." aria-label="Ask Facilio anything"
                     maxlength="500" autocomplete="off" />
              <button class="v3-chat-send" type="submit" aria-label="Send"
                      [disabled]="busy() || !draft().trim()">↑</button>
            </form>
            <p class="v3-chat-note">AI can make mistakes. By chatting, you agree to our <a routerLink="/security">Privacy Policy</a>.</p>
        </section>
      </div>
    </div>
  `
})
export class SiteV3ShellComponent {
  private readonly api = inject(SiteApiService);
  readonly year = new Date().getFullYear();
  readonly scrolled = signal(false);
  readonly menu = signal(false);

  readonly chatOpen = signal(false);
  readonly draft = signal('');
  readonly busy = signal(false);
  readonly turns = signal<ChatTurn[]>([]);

  /** Same four cards as the old site's assistant panel. */
  readonly chatCards = [
    { title: 'Connected CMMS', description: 'Maintenance & work orders', href: '/platform' },
    { title: 'Connected Buildings', description: 'Energy & sustainability', href: '/solutions' },
    { title: 'Connected Refrigeration', description: 'Retail cold chain', href: '/solutions' },
    { title: 'Facilio AI', description: 'AI agents for facility ops', href: '/platform' }
  ];

  private readonly chatBody = viewChild<ElementRef<HTMLElement>>('chatBody');
  private readonly chatInput = viewChild<ElementRef<HTMLInputElement>>('chatInput');
  private readonly chatBtn = viewChild<ElementRef<HTMLButtonElement>>('chatBtn');

  toggleChat(): void {
    if (this.chatOpen()) this.closeChat();
    else this.openChat();
  }

  closeChat(restoreFocus = true): void {
    if (!this.chatOpen()) return;
    this.chatOpen.set(false);
    if (restoreFocus) this.chatBtn()?.nativeElement.focus({ preventScroll: true });
  }

  private openChat(): void {
    this.chatOpen.set(true);
    setTimeout(() => this.chatInput()?.nativeElement.focus({ preventScroll: true }));
  }

  resetChat(): void {
    this.turns.set([]);
    this.draft.set('');
  }

  ask(question: string): void {
    const text = question.trim();
    if (!text || this.busy()) return;
    this.draft.set('');
    this.busy.set(true);
    this.turns.update((list) => [...list, { question: text, answer: null }]);
    this.scrollChat();
    this.api.ask(text).subscribe({
      next: (reply) => {
        this.busy.set(false);
        this.answer({ answer: reply.answer, link: reply.link });
      },
      error: () => {
        this.busy.set(false);
        this.answer({ answer: 'I could not answer right now. Please try again, or book a demo to talk to the team.', failed: true });
      }
    });
  }

  send(event: Event): void {
    event.preventDefault();
    this.ask(this.draft());
  }

  private answer(update: Partial<ChatTurn>): void {
    this.turns.update((list) => list.map((turn, i) => (i === list.length - 1 ? { ...turn, ...update } : turn)));
    this.scrollChat();
  }

  private scrollChat(): void {
    setTimeout(() => {
      const body = this.chatBody()?.nativeElement;
      if (body) body.scrollTop = body.scrollHeight;
    });
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    if (this.chatOpen()) this.closeChat();
    this.menu.set(false);
  }

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private motion: SiteMotion | null = null;

  constructor() {
    const router = inject(Router);
    const destroyRef = inject(DestroyRef);
    inject(SiteV3SeoService);
    inject(SiteV3AnalyticsService);

    this.mountMotion();
    router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe((event) => {
      this.menu.set(false);
      this.mountMotion();
      this.scrollToRoute(router.parseUrl((event as NavigationEnd).urlAfterRedirects).fragment);
    });
    destroyRef.onDestroy(() => {
      this.motion?.destroy();
      this.motion = null;
    });
  }

  /** New page: back to the top. Same-page or cross-page #fragment: glide to the section. */
  private scrollToRoute(fragment: string | null): void {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const run = (): void => {
      if (fragment) {
        const target =
          document.getElementById(fragment) ?? document.querySelector(`[name="${CSS.escape(fragment)}"]`);
        if (target) {
          target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
          return;
        }
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    };
    // Wait for the lazy route component to paint before measuring.
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(run, 30)));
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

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

        <div class="v3-footer-bottom">
          <span>© {{ year }} Facilio · PIXOUS Technologies</span>
          <span class="v3-footer-note">Built, hosted and supported in India</span>
        </div>
      </footer>
    </div>
  `
})
export class SiteV3ShellComponent {
  readonly year = new Date().getFullYear();
  readonly scrolled = signal(false);
  readonly menu = signal(false);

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

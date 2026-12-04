import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  signal,
  viewChild
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { filter } from 'rxjs';
import { SiteNavItem, SiteSettings } from '../data/site.models';
import { SiteMegaMenuComponent } from './site-mega-menu.component';

/**
 * The website header: logo, Platform / Resources / Company dropdowns, Demos and
 * Customers links, Pricing, Contact and the Book a demo button, and the mobile
 * menu. Labels, links and menus come from Settings > Site content. Links are
 * plain anchors; SitePageComponent routes same-site clicks through the router.
 */
@Component({
  selector: 'site-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SiteMegaMenuComponent],
  styleUrl: './site-header.component.scss',
  template: `
    <div class="fc-navbar" data-theme="light" [class.is-scrolled]="scrolled()" (keydown.escape)="closeAll()">
      <nav class="fc-nav-desktop" aria-label="Main">
        <div class="fc-nav-inner">
          <div class="fc-nav-left">
            <a class="fc-logo" href="/" aria-label="Facilio home">
              <img [src]="logo()" [alt]="settings().logoAlt || 'Facilio'" height="21" width="83" />
            </a>
            <ul class="fc-nav-list" role="menubar" #navList (mouseleave)="highlight.set(null)">
              @for (item of navigation(); track item.label; let i = $index) {
                <li class="fc-nav-item" role="none" (mouseenter)="enter(i, $event)" (mouseleave)="leave()">
                  @if (item.href) {
                    <a class="fc-nav-link" role="menuitem" [attr.href]="item.href">{{ item.label }}</a>
                  } @else {
                    <button type="button" class="fc-nav-link" role="menuitem" aria-haspopup="true"
                            [attr.aria-expanded]="openIndex() === i" (click)="toggle(i)">
                      {{ item.label }}<svg aria-hidden="true" class="fc-nav-chevron" fill="none" focusable="false" height="16" viewBox="0 0 16 16" width="16"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.25"></path></svg>
                    </button>
                  }
                </li>
              }
              <li class="fc-nav-hl" role="presentation" aria-hidden="true"
                  [class.is-on]="highlight() !== null" [class.is-instant]="instantHighlight()"
                  [style.transform]="'translate(' + (highlight()?.left ?? 0) + 'px,-50%)'"
                  [style.width.px]="highlight()?.width ?? 0"></li>
            </ul>
          </div>
          <div class="fc-desktop-actions">
            <a class="fc-nav-action" [attr.href]="settings().pricingLink.href">{{ settings().pricingLink.label }}</a>
            <a class="fc-cta fc-cta-secondary" [attr.href]="settings().secondaryCta.href">{{ settings().secondaryCta.label }}</a>
            <a class="fc-cta" [attr.href]="settings().primaryCta.href">
              <span class="fc-cta__label">{{ settings().primaryCta.label }}</span>
              <span aria-hidden="true" class="fc-cta__icon"><svg class="fc-cta__arrow" fill="none" focusable="false" height="16" viewBox="0 0 16 16" width="16"><path d="M3.333 8h9.334M8 3.333 12.667 8 8 12.667" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.25"></path></svg></span>
            </a>
            <button class="fc-hamburger fc-hamburger-desktop" type="button" aria-controls="fc-mobile-accordion"
                    [class.is-open]="mobileOpen()" [attr.aria-expanded]="mobileOpen()" (click)="toggleMobile()">
              <span class="sr-only">Toggle navigation</span>
              <span class="bar"></span> <span class="bar"></span> <span class="bar"></span>
              <span class="close-icon"><span class="close-line"></span> <span class="close-line"></span></span>
            </button>
          </div>
        </div>
        @if (openItem(); as item) {
          <div class="fc-mega" role="menu" [attr.aria-label]="item.label" (mouseenter)="cancelClose()" (mouseleave)="leave()">
            <site-mega-menu [item]="item" [expanded]="true" />
          </div>
        }
      </nav>

      <nav aria-label="Mobile" class="fc-nav-mobile">
        <div class="fc-mobile-bar">
          <a class="fc-logo" href="/" aria-label="Facilio home">
            <img [src]="logo()" [alt]="settings().logoAlt || 'Facilio'" height="21" width="83" />
          </a>
          <div class="fc-mobile-actions">
            <a class="fc-cta fc-cta-secondary fc-cta-mobile" [attr.href]="settings().secondaryCta.href">{{ settings().secondaryCta.mobileLabel || settings().secondaryCta.label }}</a>
            <a class="fc-cta fc-cta-mobile" [attr.href]="settings().primaryCta.href">
              <span class="fc-cta__label">{{ settings().primaryCta.label }}</span>
              <span aria-hidden="true" class="fc-cta__icon"><svg class="fc-cta__arrow" fill="none" focusable="false" height="16" viewBox="0 0 16 16" width="16"><path d="M3.333 8h9.334M8 3.333 12.667 8 8 12.667" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.25"></path></svg></span>
            </a>
            <button class="fc-hamburger" type="button" aria-controls="fc-mobile-accordion"
                    [class.is-open]="mobileOpen()" [attr.aria-expanded]="mobileOpen()" (click)="toggleMobile()">
              <span class="sr-only">Toggle navigation</span>
              <span class="bar"></span> <span class="bar"></span> <span class="bar"></span>
              <span class="close-icon"><span class="close-line"></span> <span class="close-line"></span></span>
            </button>
          </div>
        </div>
        <div class="fc-accordion" id="fc-mobile-accordion" [style.display]="mobileOpen() ? 'block' : 'none'">
          <div>
            <div>
              @for (item of navigation(); track item.label; let i = $index) {
                <div class="fc-accordion-item" [class.is-open]="mobileItem() === i">
                  @if (item.href) {
                    <div class="fc-accordion-summary"><a class="fc-accordion-link" [attr.href]="item.href">{{ item.label }}</a></div>
                  } @else {
                    <div class="fc-accordion-summary" role="button" tabindex="0" [attr.aria-expanded]="mobileItem() === i"
                         (click)="toggleMobileItem(i)" (keydown.enter)="toggleMobileItem(i)" (keydown.space)="$event.preventDefault(); toggleMobileItem(i)">
                      <span>{{ item.label }}</span>
                      <span class="fc-accordion-icon"><svg fill="none" height="16" viewBox="0 0 16 16" width="16" aria-hidden="true"><path d="M6 4L10 8L6 12" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"></path></svg></span>
                    </div>
                    @if (mobileItem() === i) {
                      <div class="fc-accordion-panel"><site-mega-menu [item]="item" /></div>
                    }
                  }
                </div>
              }
              <div class="fc-accordion-item">
                <div class="fc-accordion-summary"><a class="fc-accordion-link" [attr.href]="settings().pricingLink.href">{{ settings().pricingLink.label }}</a></div>
              </div>
            </div>
            <div class="fc-accordion-actions">
              <a class="fc-cta fc-cta-secondary fc-cta-mobile" [attr.href]="settings().secondaryCta.href">{{ settings().secondaryCta.label }}</a>
              <a class="fc-cta fc-cta-mobile" [attr.href]="settings().primaryCta.href">
                <span class="fc-cta__label">{{ settings().primaryCta.label }}</span>
                <span aria-hidden="true" class="fc-cta__icon"><svg class="fc-cta__arrow" fill="none" focusable="false" height="16" viewBox="0 0 16 16" width="16"><path d="M3.333 8h9.334M8 3.333 12.667 8 8 12.667" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.25"></path></svg></span>
              </a>
            </div>
          </div>
        </div>
      </nav>
    </div>
  `
})
export class SiteHeaderComponent {
  readonly settings = input.required<SiteSettings>();
  readonly navigation = input.required<SiteNavItem[]>();

  protected readonly openIndex = signal<number | null>(null);
  protected readonly mobileOpen = signal(false);
  protected readonly mobileItem = signal<number | null>(null);
  protected readonly scrolled = signal(false);
  protected readonly highlight = signal<{ left: number; width: number } | null>(null);
  protected readonly instantHighlight = signal(true);

  protected readonly logo = computed(() => this.settings().logo || '/site-assets/assets/images/new-facilio-logo-dark.svg');
  protected readonly openItem = computed(() => {
    const index = this.openIndex();
    const item = index === null ? null : this.navigation()[index];
    return item && !item.href ? item : null;
  });

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly navList = viewChild<ElementRef<HTMLUListElement>>('navList');
  private closeTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(Router)
      .events.pipe(filter(event => event instanceof NavigationStart), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.closeAll());
    this.onScroll();
  }

  @HostListener('window:scroll')
  protected onScroll() {
    this.scrolled.set(window.scrollY > 8);
  }

  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent) {
    if (this.openIndex() !== null && !this.host.nativeElement.contains(event.target as Node)) this.openIndex.set(null);
  }

  protected enter(index: number, event: MouseEvent) {
    this.cancelClose();
    const item = event.currentTarget as HTMLElement;
    const list = this.navList()?.nativeElement;
    if (list) {
      this.instantHighlight.set(this.highlight() === null);
      this.highlight.set({ left: item.offsetLeft, width: item.offsetWidth });
    }
    if (this.openIndex() !== null || !this.navigation()[index]?.href) {
      this.openIndex.set(this.navigation()[index]?.href ? null : index);
    }
  }

  protected leave() {
    this.cancelClose();
    this.closeTimer = setTimeout(() => this.openIndex.set(null), 160);
  }

  protected cancelClose() {
    if (this.closeTimer) clearTimeout(this.closeTimer);
    this.closeTimer = null;
  }

  protected toggle(index: number) {
    this.cancelClose();
    this.openIndex.update(current => (current === index ? null : index));
  }

  protected toggleMobile() {
    this.mobileOpen.update(open => !open);
    this.openIndex.set(null);
  }

  protected toggleMobileItem(index: number) {
    this.mobileItem.update(current => (current === index ? null : index));
  }

  protected closeAll() {
    this.cancelClose();
    this.openIndex.set(null);
    this.mobileOpen.set(false);
    this.mobileItem.set(null);
  }
}

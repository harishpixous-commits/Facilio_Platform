import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  DOCUMENT,
  ElementRef,
  HostListener,
  Injector,
  OnDestroy,
  Renderer2,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { NavigationEnd, Router } from '@angular/router';
import { catchError, distinctUntilChanged, filter, map, of, startWith, switchMap, tap } from 'rxjs';
import { SiteAnnouncementComponent } from '../announcement/site-announcement.component';
import { SiteAssistantComponent } from '../assistant/site-assistant.component';
import { AgentAnimationsService } from '../behaviors/agent-animations.service';
import { attachArticleInteractions } from '../behaviors/article-interactions';
import { attachSiteForms } from '../behaviors/site-forms';
import { prepareSiteHtml } from '../behaviors/site-html';
import { attachSiteInteractions } from '../behaviors/site-interactions';
import { PageLoad, SiteApiService, normalizePath } from '../data/site-api.service';
import { SiteAnalyticsService } from '../data/site-analytics.service';
import { SiteHeadService } from '../data/site-head.service';
import { SitePage } from '../data/site.models';
import { SiteHeaderComponent } from '../header/site-header.component';

type View =
  | { kind: 'loading' }
  | { kind: 'page'; page: SitePage; html: SafeHtml }
  | { kind: 'missing'; path: string }
  | { kind: 'error'; path: string; message: string };

/** Sets arbitrary data-* attributes (the page's layout wrapper attributes) and removes stale ones. */
@Directive({ selector: '[siteAttrs]' })
export class SiteAttrsDirective {
  readonly siteAttrs = input<Record<string, string>>({});
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private applied: string[] = [];

  constructor() {
    effect(() => {
      const attrs = this.siteAttrs() ?? {};
      for (const name of this.applied) this.renderer.removeAttribute(this.element.nativeElement, name);
      this.applied = Object.keys(attrs).filter(name => /^data-[a-z0-9-]+$/.test(name));
      for (const name of this.applied) this.renderer.setAttribute(this.element.nativeElement, name, attrs[name] ?? '');
    });
  }
}

/**
 * Every public website address (/, /pricing, /product/cmms-software, ...).
 * Pages come from the Site content CMS (MySQL via /api/v1/site); this
 * component renders the page body inside its layout wrapper, with the Angular
 * header, announcement bar and assistant around it, and wires the page's
 * behaviour, forms and same-site links.
 */
@Component({
  selector: 'app-site-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [SiteHeaderComponent, SiteAnnouncementComponent, SiteAssistantComponent, SiteAttrsDirective],
  styleUrl: './site-page.component.scss',
  template: `
    <div class="site-progress" [class.is-active]="busy()" aria-hidden="true"></div>

    @if (page(); as page) {
      <div [class]="'site-layout ' + page.layoutClass" [siteAttrs]="page.layoutAttrs">
        @if (config(); as config) {
          @if (page.showAnnouncement && config.settings.announcement.enabled) {
            <site-announcement [announcement]="config.settings.announcement" />
          }
          @if (page.showHeader) {
            <site-header [settings]="config.settings" [navigation]="config.navigation" />
          }
        }
        <div class="site-content" #content [innerHTML]="pageHtml()"></div>
      </div>
    } @else {
      <div class="site-layout default-main">
        @if (config(); as config) {
          <site-header [settings]="config.settings" [navigation]="config.navigation" />
        }
        @if (missing()) {
          <main class="site-message">
            <p class="site-message__code">404</p>
            <h1>We couldn't find that page</h1>
            <p>The page may have moved, or the address may be mistyped.</p>
            <div class="site-message__actions">
              <a class="site-message__btn site-message__btn--dark" href="/">Go to the home page</a>
              <a class="site-message__btn" href="/contact">Contact us</a>
            </div>
          </main>
        } @else if (failure(); as failure) {
          <main class="site-message">
            <h1>This page didn't load</h1>
            <p>{{ failure }}</p>
            <div class="site-message__actions">
              <button class="site-message__btn site-message__btn--dark" type="button" (click)="retry()">Try again</button>
            </div>
          </main>
        } @else {
          <main class="site-message site-message--loading" aria-busy="true"></main>
        }
      </div>
    }

    @if (config()?.settings?.assistant?.enabled) {
      <site-assistant [settings]="config()!.settings.assistant" />
    }
  `
})
export class SitePageComponent implements OnDestroy {
  private readonly api = inject(SiteApiService);
  private readonly head = inject(SiteHeadService);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly animations = inject(AgentAnimationsService);
  private readonly analytics = inject(SiteAnalyticsService);
  private readonly content = viewChild<ElementRef<HTMLElement>>('content');

  protected readonly config = toSignal(this.api.config().pipe(catchError(() => of(null))), { initialValue: null });
  protected readonly view = signal<View>({ kind: 'loading' });
  protected readonly busy = signal(false);

  protected readonly page = computed(() => {
    const view = this.view();
    return view.kind === 'page' ? view.page : null;
  });
  protected readonly pageHtml = computed(() => {
    const view = this.view();
    return view.kind === 'page' ? view.html : '';
  });
  protected readonly missing = computed(() => this.view().kind === 'missing');
  protected readonly failure = computed(() => {
    const view = this.view();
    return view.kind === 'error' ? view.message : null;
  });

  private detach: (() => void) | null = null;
  private reload = 0;
  private currentPath = '';

  constructor() {
    this.document.documentElement.classList.add('site-mode');

    effect(() => {
      const analytics = this.config()?.settings.analytics;
      if (analytics) this.analytics.start(analytics);
    });

    const addresses = this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(event => event.urlAfterRedirects),
      startWith(this.router.url),
      map(url => ({ path: normalizePath(url), fragment: this.router.parseUrl(url).fragment })),
      distinctUntilChanged((a, b) => a.path === b.path && a.fragment === b.fragment),
      tap(({ path, fragment }) => {
        // Same page, new #fragment: just scroll.
        if (this.currentPath === path && this.view().kind === 'page') this.scrollTo(fragment);
      })
    );

    addresses
      .pipe(
        distinctUntilChanged((a, b) => a.path === b.path),
        tap(() => this.busy.set(true)),
        switchMap(({ path, fragment }) => this.api.page(path).pipe(map(load => ({ load, fragment, path })))),
        takeUntilDestroyed(inject(DestroyRef))
      )
      .subscribe(({ load, fragment, path }) => void this.show(load, path, fragment));
  }

  ngOnDestroy(): void {
    this.detach?.();
    this.detach = null;
    this.head.clear();
    this.document.documentElement.classList.remove('site-mode');
  }

  protected retry() {
    const path = this.currentPath;
    this.busy.set(true);
    const token = ++this.reload;
    this.api.page(path).subscribe(load => {
      if (token === this.reload) void this.show(load, path, null);
    });
  }

  /** Same-site links (header, page body, footer, assistant) navigate inside the app. */
  @HostListener('click', ['$event'])
  protected onClick(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!anchor || (anchor.target && anchor.target !== '_self') || anchor.hasAttribute('download')) return;

    const url = new URL(anchor.href, this.document.location.href);
    if (url.origin !== this.document.location.origin) return;
    // Files (images, PDFs, the agent scripts) and the API are not app routes.
    if (/^\/(site-assets|api)\//.test(url.pathname) || /\.[a-z0-9]{2,5}$/i.test(url.pathname)) return;

    event.preventDefault();
    if (normalizePath(url.pathname) === this.currentPath && url.hash && !url.search) {
      this.scrollTo(decodeURIComponent(url.hash.slice(1)));
      history.replaceState(history.state, '', url.pathname + url.hash);
      return;
    }
    void this.router.navigateByUrl(url.pathname + url.search + url.hash);
  }

  private async show(load: PageLoad, path: string, fragment: string | null) {
    this.currentPath = path;

    if (load.kind === 'missing') {
      const moved = this.redirectFor(path);
      if (moved) {
        void this.router.navigateByUrl(moved, { replaceUrl: true });
        return;
      }
    }

    if (load.kind !== 'page') {
      this.detach?.();
      this.detach = null;
      if (load.kind === 'missing') {
        this.head.applyNotFound();
        this.view.set({ kind: 'missing', path });
      } else {
        this.view.set({ kind: 'error', path, message: load.message });
      }
      this.busy.set(false);
      window.scrollTo({ top: 0 });
      return;
    }

    const page = load.page;
    const html = this.sanitizer.bypassSecurityTrustHtml(prepareSiteHtml(page.bodyHtml));
    await this.head.prepareStyles(page);
    if (this.currentPath !== path) return; // a newer navigation won

    this.detach?.();
    this.detach = null;
    this.head.apply(page);
    this.view.set({ kind: 'page', page, html });
    this.busy.set(false);

    afterNextRender(
      {
        write: () => {
          const root = this.content()?.nativeElement;
          if (!root || this.currentPath !== path) return;
          const settings = this.config()?.settings;
          const stopInteractions = attachSiteInteractions(root, {
            agents: settings?.agents ?? [],
            animations: this.animations,
            navigate: url => void this.router.navigateByUrl(url)
          });
          const stopForms = attachSiteForms(root, this.api, path);
          const stopArticle = page.template === 'article' ? attachArticleInteractions(root) : () => undefined;
          this.detach = () => {
            stopInteractions();
            stopForms();
            stopArticle();
          };
          if (fragment) this.scrollTo(fragment);
          else window.scrollTo({ top: 0 });
        }
      },
      { injector: this.injector }
    );
  }

  private redirectFor(path: string): string | null {
    const redirects = this.config()?.settings.redirects ?? {};
    for (const [from, to] of Object.entries(redirects)) {
      if (normalizePath(from) === path && to && normalizePath(to) !== path) return to;
    }
    return null;
  }

  private scrollTo(fragment: string | null) {
    if (!fragment) return;
    const target =
      this.document.getElementById(fragment) ?? this.document.querySelector(`[name="${CSS.escape(fragment)}"]`);
    target?.scrollIntoView({ block: 'start' });
  }
}

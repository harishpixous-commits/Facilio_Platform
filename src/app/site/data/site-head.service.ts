import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { SitePage } from './site.models';

const STYLE_ATTR = 'data-site-style';
const TAG_ATTR = 'data-site';
const INLINE_ATTR = 'data-site-inline';

/**
 * Keeps <head> in step with the website page on screen: title, meta and
 * canonical tags, alternate links, JSON-LD, and the page's stylesheets. The
 * API writes the same tags for the first page (SitePrerender), marked with the
 * same data attributes, so they are adopted rather than duplicated.
 */
@Injectable({ providedIn: 'root' })
export class SiteHeadService {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly defaultTitle = 'Facilio';

  /** Loads the page's stylesheets; resolves once they apply (or after a short timeout). */
  async prepareStyles(page: SitePage): Promise<void> {
    const head = this.document.head;
    const wanted = new Set(page.styles);
    const pending: Promise<void>[] = [];

    for (const href of wanted) {
      if (head.querySelector(`link[${STYLE_ATTR}][href="${cssEscape(href)}"]`)) continue;
      const link = this.document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.setAttribute(STYLE_ATTR, '');
      pending.push(
        new Promise<void>(resolve => {
          link.addEventListener('load', () => resolve(), { once: true });
          link.addEventListener('error', () => resolve(), { once: true });
        })
      );
      head.appendChild(link);
    }

    if (pending.length) await Promise.race([Promise.all(pending), delay(4000)]);

    // Old stylesheets go only after the new ones apply, so nothing flashes unstyled.
    head.querySelectorAll<HTMLLinkElement>(`link[${STYLE_ATTR}]`).forEach(link => {
      if (!wanted.has(link.getAttribute('href') ?? '')) link.remove();
    });
  }

  apply(page: SitePage): void {
    const head = this.document.head;
    this.title.setTitle(page.title || this.defaultTitle);

    head.querySelectorAll(`[${TAG_ATTR}]`).forEach(element => element.remove());
    head.querySelectorAll(`style[${INLINE_ATTR}]`).forEach(element => element.remove());

    const meta = [...page.meta];
    if (!meta.some(tag => tag.name === 'description') && page.description) {
      meta.unshift({ name: 'description', content: page.description });
    }
    for (const tag of meta) {
      const element = this.document.createElement('meta');
      if (tag.property) element.setAttribute('property', tag.property);
      else if (tag.name) element.setAttribute('name', tag.name);
      else continue;
      element.setAttribute('content', tag.content ?? '');
      element.setAttribute(TAG_ATTR, '');
      head.appendChild(element);
    }

    if (page.canonical) this.addLink({ rel: 'canonical', href: page.canonical });
    for (const link of page.links) this.addLink(link);

    if (page.inlineCss) {
      const style = this.document.createElement('style');
      style.setAttribute(INLINE_ATTR, '');
      style.textContent = page.inlineCss;
      head.appendChild(style);
    }

    for (const schema of page.jsonLd) {
      const script = this.document.createElement('script');
      script.type = 'application/ld+json';
      script.textContent = schema;
      script.setAttribute(TAG_ATTR, '');
      head.appendChild(script);
    }
  }

  /** Marks a missing page so it is not indexed. */
  applyNotFound(): void {
    this.clearTags();
    this.title.setTitle('Page not found | Facilio');
    const robots = this.document.createElement('meta');
    robots.setAttribute('name', 'robots');
    robots.setAttribute('content', 'noindex');
    robots.setAttribute(TAG_ATTR, '');
    this.document.head.appendChild(robots);
  }

  /** Leaving the website (console, sign-in): drop every site tag and stylesheet. */
  clear(): void {
    this.clearTags();
    this.document.head.querySelectorAll(`link[${STYLE_ATTR}]`).forEach(element => element.remove());
    this.title.setTitle(this.defaultTitle);
  }

  private clearTags() {
    const head = this.document.head;
    head.querySelectorAll(`[${TAG_ATTR}], style[${INLINE_ATTR}]`).forEach(element => element.remove());
  }

  private addLink(link: { rel: string; href: string; hreflang?: string; type?: string; sizes?: string }) {
    const element = this.document.createElement('link');
    element.rel = link.rel;
    element.href = link.href;
    if (link.hreflang) element.hreflang = link.hreflang;
    if (link.type) element.type = link.type;
    if (link.sizes) element.setAttribute('sizes', link.sizes);
    element.setAttribute(TAG_ATTR, '');
    this.document.head.appendChild(element);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function cssEscape(value: string): string {
  return value.replace(/["\\]/g, '\\$&');
}

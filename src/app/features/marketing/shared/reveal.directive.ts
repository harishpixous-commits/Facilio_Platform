import { Directive, ElementRef, OnDestroy, OnInit, Renderer2 } from '@angular/core';

/**
 * Reveals an element once it scrolls into view (fade + rise), matching the
 * motion on the reference site. Falls back to visible when IntersectionObserver
 * is unavailable or the visitor prefers reduced motion.
 */
@Directive({ selector: '[appReveal]', standalone: true })
export class RevealDirective implements OnInit, OnDestroy {
  private observer?: IntersectionObserver;
  private fallback?: ReturnType<typeof setTimeout>;

  constructor(private host: ElementRef<HTMLElement>, private renderer: Renderer2) {}

  ngOnInit() {
    const element = this.host.nativeElement;
    this.renderer.addClass(element, 'reveal');

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      this.renderer.addClass(element, 'revealed');
      return;
    }

    const delay = Number(element.getAttribute('data-reveal-delay') ?? 0);
    if (delay) this.renderer.setStyle(element, 'transition-delay', `${delay}ms`);

    this.observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        this.renderer.addClass(element, 'revealed');
        this.observer?.disconnect();
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    this.observer.observe(element);

    // Never leave content invisible if the observer is unavailable, paused or
    // the page is printed: reveal what is already on screen straight away.
    const rect = element.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      this.renderer.addClass(element, 'revealed');
    }
    this.fallback = setTimeout(() => this.renderer.addClass(element, 'revealed'), 2500);
  }

  ngOnDestroy() {
    this.observer?.disconnect();
    if (this.fallback) clearTimeout(this.fallback);
  }
}

import { DOCUMENT, Injectable, inject } from '@angular/core';

/**
 * Loads Google Tag Manager for the website once, and only on the production
 * hosts listed in Settings > Site content, so local and staging traffic never
 * reaches the analytics container.
 */
@Injectable({ providedIn: 'root' })
export class SiteAnalyticsService {
  private readonly document = inject(DOCUMENT);
  private started = false;

  start(analytics: { gtmId: string; hosts: string[] }): void {
    if (this.started || !analytics.gtmId || !/^GTM-[A-Z0-9]{4,12}$/.test(analytics.gtmId)) return;
    const host = this.document.location.hostname.toLowerCase();
    if (!analytics.hosts.some(allowed => allowed.toLowerCase() === host)) return;
    this.started = true;

    const view = this.document.defaultView as (Window & { dataLayer?: unknown[] }) | null;
    if (!view) return;
    view.dataLayer = view.dataLayer ?? [];
    view.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const script = this.document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(analytics.gtmId)}`;
    this.document.head.appendChild(script);
  }
}

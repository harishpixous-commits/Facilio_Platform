import { inject, Injectable } from '@angular/core';
import { SiteApiService } from '../data/site-api.service';
import { SiteAnalyticsService } from '../data/site-analytics.service';

/**
 * Starts the configured Google Tag Manager container for the new website.
 * Shares the host allow-list with the CMS shell (Settings › Site content ›
 * Analytics), so local and staging visits stay out of the container.
 */
@Injectable({ providedIn: 'root' })
export class SiteV3AnalyticsService {
  private readonly api = inject(SiteApiService);
  private readonly analytics = inject(SiteAnalyticsService);

  constructor() {
    this.api.config().subscribe({
      next: (config) => {
        const analytics = config?.settings?.analytics;
        if (analytics) this.analytics.start(analytics);
      },
      error: () => {
        /* analytics is optional */
      }
    });
  }
}

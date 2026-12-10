import { inject, Injectable } from '@angular/core';
import { SiteApiService } from '../data/site-api.service';

@Injectable({ providedIn: 'root' })
export class SiteV3AnalyticsService {
  private readonly api = inject(SiteApiService);
  private injected = false;

  constructor() {
    this.api.config().subscribe({
      next: (config) => {
        const id = config?.settings?.analytics?.gtmId;
        if (!id || this.injected) return;
        this.injected = true;
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
        document.head.appendChild(script);
        const inline = document.createElement('script');
        inline.textContent = `window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':Date.now(),'event':'gtm.js'});`;
        document.head.appendChild(inline);
      },
      error: () => {
        /* analytics is optional */
      }
    });
  }
}

import { Component, DOCUMENT, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { ThemeService } from './core/theme/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet />`
})
export class App {
  constructor() {
    const document = inject(DOCUMENT);
    // Applies the saved console theme (data-theme on <html>) and keeps it in sync.
    inject(ThemeService);
    // The API marks website pages with .site-mode in index.html; the website page
    // component sets it again when it renders, so a console route never keeps it.
    document.documentElement.classList.remove('site-mode');

    // Service worker (owner question 16): a new version is used from the next page
    // load. If the cached version can no longer be served, reload onto the new one.
    const updates = inject(SwUpdate);
    if (updates.isEnabled) {
      updates.unrecoverable.subscribe(() => document.location.reload());
    }
  }
}

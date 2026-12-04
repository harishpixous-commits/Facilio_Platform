import { Component, DOCUMENT, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet />`
})
export class App {
  constructor() {
    // The API marks website pages with .site-mode in index.html; the website page
    // component sets it again when it renders, so a console route never keeps it.
    inject(DOCUMENT).documentElement.classList.remove('site-mode');
  }
}

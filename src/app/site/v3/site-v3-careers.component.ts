import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'site-v3-careers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <section class="v3-page-hero">
      <div class="v3-page-hero-inner">
        <span class="v3-eyebrow v3-eyebrow-light">Careers</span>
        <h1>Build the thing that keeps buildings running.</h1>
        <p>We are a small team that ships software used every day by people who fix things. If that sounds like your kind of work, read on.</p>
      </div>
    </section>

    <section class="v3-section v3-section-tight">
      <div class="v3-grid v3-grid-3">
        @for (r of roles; track r.title) {
          <article class="v3-card">
            <span class="v3-eyebrow">{{ r.type }}</span>
            <h3>{{ r.title }}</h3>
            <p>{{ r.text }}</p>
            <a class="v3-btn v3-btn-line v3-btn-sm" routerLink="/contact">Apply</a>
          </article>
        }
      </div>
    </section>

    <section class="v3-band">
      <div class="v3-band-inner">
        <div>
          <span class="v3-eyebrow v3-eyebrow-light">How we work</span>
          <h2>Small team, real software, no slide decks.</h2>
          <ul class="v3-steps">
            <li><span class="v3-step-n">01</span><div><h3>Ship to production</h3><p>Code that runs a building goes live when it is tested, not when a sprint ends.</p></div></li>
            <li><span class="v3-step-n">02</span><div><h3>Talk to users</h3><p>Engineers and designers speak to facility managers and technicians directly.</p></div></li>
            <li><span class="v3-step-n">03</span><div><h3>Own the whole thing</h3><p>From database to screen to the phone in a technician's pocket.</p></div></li>
          </ul>
        </div>
        <div class="v3-band-art">
          <img src="/site-assets/v3/technician-phone.webp" alt="A technician reading an equipment label with a phone" loading="lazy" />
        </div>
      </div>
    </section>

    <section class="v3-cta">
      <div>
        <h2>Do not see your role?</h2>
        <p>Send a short note about what you do and what you would build. We read every message.</p>
      </div>
      <div class="v3-cta-actions">
        <a class="v3-btn v3-btn-solid" routerLink="/contact">Send a note</a>
      </div>
    </section>
  `
})
export class SiteV3CareersComponent {
  readonly roles = [
    { type: 'Engineering', title: 'Full-stack engineer', text: 'Angular on the front, .NET and MySQL on the back. You own a module end to end.' },
    { type: 'Engineering', title: 'Mobile and offline engineer', text: 'Make the technician app work in a basement with no signal.' },
    { type: 'Design', title: 'Product designer', text: 'Design for people who fix things, in gloves, in the rain, at 2 a.m.' },
    { type: 'Customer success', title: 'Implementation lead', text: 'Load real buildings, train real teams, and stay until it runs.' },
    { type: 'Sales', title: 'Account executive', text: 'Sell a system that pays for itself in the first quarter.' }
  ];
}

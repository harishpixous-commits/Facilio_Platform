import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ThemeService, ThemeDef } from '../../../core/theme/theme.service';

/**
 * Settings › Appearance — preview and switch the prebuilt console designs.
 * Switching is instant (runtime CSS variables), so the whole console re-skins
 * live. The choice is saved in this browser.
 */
@Component({
  selector: 'app-appearance',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="appearance-page">
      <div class="page-head">
        <div>
          <a routerLink="/app/settings" class="back"><i class="pi pi-arrow-left"></i> Settings</a>
          <h1>Appearance</h1>
          <p>Choose a design for the console. The change applies straight away and is kept on this device.</p>
        </div>
      </div>

      <div class="theme-grid">
        @for (t of themes; track t.id) {
          <button
            type="button"
            class="theme-card"
            [class.active]="current() === t.id"
            (click)="select(t.id)"
            [attr.aria-pressed]="current() === t.id">

            <!-- Mini console mock-up painted in this theme's own colours -->
            <div class="mock" [style.background]="t.swatch.page">
              <div class="mock-side" [style.background]="t.swatch.sidebar" [style.border-color]="divider(t)">
                <span class="dot" [style.background]="t.swatch.primary"></span>
                <span class="line" [style.background]="t.swatch.primary" [style.opacity]="0.9"></span>
                <span class="line short" [style.background]="muted(t)"></span>
                <span class="line short" [style.background]="muted(t)"></span>
                <span class="line short" [style.background]="muted(t)"></span>
              </div>
              <div class="mock-main">
                <div class="mock-top" [style.background]="t.swatch.surface" [style.border-color]="divider(t)">
                  <span class="line short" [style.background]="muted(t)"></span>
                  <span class="pill" [style.background]="t.swatch.primary"></span>
                </div>
                <div class="mock-body">
                  <div class="kpi" [style.background]="t.swatch.surface" [style.border-color]="divider(t)">
                    <span class="chip" [style.background]="t.swatch.primary"></span>
                    <span class="line short" [style.background]="muted(t)"></span>
                  </div>
                  <div class="kpi" [style.background]="t.swatch.surface" [style.border-color]="divider(t)">
                    <span class="chip" [style.background]="t.swatch.primary" [style.opacity]="0.65"></span>
                    <span class="line short" [style.background]="muted(t)"></span>
                  </div>
                  <div class="chart" [style.background]="t.swatch.surface" [style.border-color]="divider(t)">
                    <span class="bar" [style.background]="t.swatch.primary" [style.height.%]="45"></span>
                    <span class="bar" [style.background]="t.swatch.primary" [style.height.%]="70"></span>
                    <span class="bar" [style.background]="t.swatch.primary" [style.height.%]="35"></span>
                    <span class="bar" [style.background]="t.swatch.primary" [style.height.%]="85"></span>
                    <span class="bar" [style.background]="t.swatch.primary" [style.height.%]="55"></span>
                  </div>
                </div>
              </div>
            </div>

            <div class="theme-meta">
              <div class="theme-name">
                {{ t.name }}
                @if (t.id === 'modern') { <span class="tag">Default</span> }
                @if (current() === t.id) { <span class="tag on"><i class="pi pi-check"></i> Active</span> }
              </div>
              <div class="theme-tagline">{{ t.tagline }}</div>
              <div class="swatches">
                <span [style.background]="t.swatch.primary" title="Primary"></span>
                <span [style.background]="t.swatch.page" [style.border]="'1px solid ' + divider(t)" title="Page"></span>
                <span [style.background]="t.swatch.surface" [style.border]="'1px solid ' + divider(t)" title="Surface"></span>
                <span [style.background]="t.swatch.text" title="Text"></span>
              </div>
            </div>
          </button>
        }
      </div>

      <p class="foot-note">
        <i class="pi pi-info-circle"></i>
        More designs — including a dark theme and matching marketing-site styles — are on the way.
      </p>
    </div>
  `,
  styles: [`
    .appearance-page { padding: 24px 28px; max-width: 1100px; }
    .page-head { margin-bottom: 20px; }
    .back { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--color-text-muted); margin-bottom: 10px; }
    .back:hover { color: var(--color-primary); text-decoration: none; }
    h1 { font-family: var(--font-ui); font-size: 24px; font-weight: 700; color: var(--color-text-heading); margin: 0 0 4px; }
    .page-head p { font-size: 14px; color: var(--color-text-muted); margin: 0; max-width: 560px; }

    .theme-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 18px; }

    .theme-card {
      text-align: left; cursor: pointer; padding: 0; overflow: hidden;
      background: var(--color-surface); border: 1.5px solid var(--color-border);
      border-radius: var(--radius-lg); transition: border-color .15s ease, box-shadow .15s ease, transform .1s ease;
      font: inherit;
    }
    .theme-card:hover { border-color: var(--color-primary); box-shadow: var(--shadow-raised); }
    .theme-card:focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
    .theme-card.active { border-color: var(--color-primary); box-shadow: 0 0 0 3px var(--color-primary-soft); }

    .mock { display: flex; height: 150px; gap: 0; padding: 10px; }
    .mock-side { width: 34px; border-radius: 8px; border: 1px solid; padding: 8px 6px; display: flex; flex-direction: column; gap: 6px; align-items: flex-start; }
    .mock-side .dot { width: 12px; height: 12px; border-radius: 4px; margin-bottom: 4px; }
    .mock-main { flex: 1; display: flex; flex-direction: column; gap: 8px; padding-left: 10px; }
    .mock-top { height: 24px; border-radius: 8px; border: 1px solid; display: flex; align-items: center; justify-content: space-between; padding: 0 8px; }
    .mock-body { flex: 1; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: auto 1fr; gap: 8px; }
    .kpi { border: 1px solid; border-radius: 8px; padding: 8px; display: flex; flex-direction: column; gap: 5px; }
    .kpi .chip { width: 16px; height: 16px; border-radius: 5px; }
    .chart { grid-column: 1 / -1; border: 1px solid; border-radius: 8px; padding: 8px; display: flex; align-items: flex-end; gap: 5px; }
    .chart .bar { flex: 1; border-radius: 3px 3px 0 0; min-height: 4px; }
    .line { height: 5px; border-radius: 3px; width: 80%; display: block; }
    .line.short { width: 55%; height: 4px; }
    .pill { width: 16px; height: 16px; border-radius: 50%; }

    .theme-meta { padding: 12px 14px 14px; border-top: 1px solid var(--color-border-soft); }
    .theme-name { font-weight: 600; font-size: 15px; color: var(--color-text-strong); display: flex; align-items: center; gap: 8px; }
    .tag { font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; padding: 2px 7px; border-radius: 999px; background: var(--color-inactive-bg); color: var(--color-text-muted); }
    .tag.on { background: var(--color-success-bg); color: var(--color-success); display: inline-flex; align-items: center; gap: 3px; }
    .theme-tagline { font-size: 12.5px; color: var(--color-text-muted); margin-top: 3px; }
    .swatches { display: flex; gap: 6px; margin-top: 10px; }
    .swatches span { width: 18px; height: 18px; border-radius: 5px; }

    .foot-note { margin-top: 22px; font-size: 13px; color: var(--color-text-muted); display: flex; align-items: center; gap: 8px; }
  `]
})
export class AppearanceComponent {
  private readonly theme = inject(ThemeService);
  readonly themes = this.theme.themes;
  readonly current = this.theme.current;

  select(id: string): void { this.theme.set(id); }

  /** Preview-only helpers so each mock looks right in its own palette. */
  divider(t: ThemeDef): string { return t.mode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)'; }
  muted(t: ThemeDef): string { return t.mode === 'dark' ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.16)'; }
}

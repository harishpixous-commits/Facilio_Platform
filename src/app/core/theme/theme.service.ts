import { DOCUMENT, Injectable, inject, signal } from '@angular/core';

/** Colours shown in the Appearance preview card for each theme (not the live palette). */
export interface ThemeSwatch {
  page: string;
  sidebar: string;
  surface: string;
  primary: string;
  text: string;
}

export interface ThemeDef {
  id: string;
  name: string;
  tagline: string;
  mode: 'light' | 'dark';
  swatch: ThemeSwatch;
}

/**
 * The prebuilt, switchable console designs. Keep this list in step with the
 * [data-theme] blocks in src/scss/_themes.scss — same ids, matching swatches.
 */
export const THEMES: ThemeDef[] = [
  {
    id: 'modern',
    name: 'Modern',
    tagline: 'Clean indigo on slate — the default Facilio look',
    mode: 'light',
    swatch: { page: '#f5f7fb', sidebar: '#ffffff', surface: '#ffffff', primary: '#4f46e5', text: '#0f172a' }
  },
  {
    id: 'classic',
    name: 'Classic',
    tagline: 'The original PIXOUS purple on warm paper',
    mode: 'light',
    swatch: { page: '#fafaf8', sidebar: '#ffffff', surface: '#ffffff', primary: '#4e2fcc', text: '#0a0a0a' }
  },
  {
    id: 'ocean',
    name: 'Ocean',
    tagline: 'Professional teal and cyan',
    mode: 'light',
    swatch: { page: '#f1f8fb', sidebar: '#f2fafc', surface: '#ffffff', primary: '#0e7490', text: '#0b2430' }
  },
  {
    id: 'emerald',
    name: 'Emerald',
    tagline: 'Calm, confident green',
    mode: 'light',
    swatch: { page: '#f3faf6', sidebar: '#f4fbf7', surface: '#ffffff', primary: '#047857', text: '#0c2a20' }
  }
];

export const DEFAULT_THEME = 'modern';
const STORAGE_KEY = 'facilio.theme';

/**
 * Applies and persists the chosen console theme by setting `data-theme` on
 * <html>. An inline script in index.html applies the saved value before Angular
 * boots (no flash); this service keeps it in sync and drives the switcher UI.
 *
 * v1 persists per-browser (localStorage). Org-wide default (so an admin sets it
 * for everyone) is a planned follow-up once the backend is deployed.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  readonly themes = THEMES;
  readonly current = signal<string>(this.read());

  constructor() {
    // Reconcile the attribute in case the inline script was blocked or the
    // stored value was removed; also guarantees a valid theme is applied.
    this.apply(this.current());
  }

  /** Switch to a theme id. Unknown ids fall back to the default. */
  set(id: string): void {
    const theme = this.isKnown(id) ? id : DEFAULT_THEME;
    this.current.set(theme);
    this.apply(theme);
    this.store(theme);
  }

  def(id: string): ThemeDef | undefined {
    return THEMES.find(t => t.id === id);
  }

  private apply(id: string): void {
    this.document.documentElement.setAttribute('data-theme', id);
  }

  private isKnown(id: string | null): id is string {
    return !!id && THEMES.some(t => t.id === id);
  }

  private read(): string {
    // Prefer what the inline script already put on <html>, then storage, then default.
    const onDom = this.document.documentElement.getAttribute('data-theme');
    if (this.isKnown(onDom)) return onDom;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (this.isKnown(saved)) return saved;
    } catch { /* storage unavailable (private mode / SSR) */ }
    return DEFAULT_THEME;
  }

  private store(id: string): void {
    try { localStorage.setItem(STORAGE_KEY, id); } catch { /* ignore */ }
  }
}

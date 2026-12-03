import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';

interface PageEntry {
  path: string;
  title: string;
}

type FieldKind = 'text' | 'src' | 'href';

interface Field {
  selector: string;
  kind: FieldKind;
  label: string;
  value: string;
  original: string;
}

interface AgentSetting {
  name: string;
  description: string;
}

interface GlobalSettings {
  logo: string;
  announcement: string;
  announcementHref: string;
  nav: string[];
  agents: AgentSetting[];
}

interface StoredField {
  s: string;
  k: FieldKind;
  v: string;
}

interface CmsStore {
  globals?: Partial<GlobalSettings>;
  pages?: Record<string, StoredField[]>;
}

const STORAGE_KEY = 'facilio.cms.v1';

const AGENT_NAMES = [
  'Service intake agent',
  'Service dispatch agent',
  'Vendor coordination agent',
  'Invoice processing agent',
  'Building compliance agent',
  'Procurement & sourcing agent',
  'Reporting agent',
  'Alarm and fault triage agent'
];

const DEFAULT_GLOBALS: GlobalSettings = {
  logo: '',
  announcement: '',
  announcementHref: '',
  nav: ['Platform', 'Resources', 'Demos', 'Customers', 'Company'],
  agents: AGENT_NAMES.map(name => ({ name, description: '' }))
};

@Component({
  selector: 'app-site-content',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <section class="site-admin">
      <header class="page-head">
        <div>
          <h1>Site content</h1>
          <p>Change the logo, the announcement, the navigation labels, the eight AI agents and any text, image, video or link on a public page.</p>
        </div>
        <a class="btn" routerLink="/app/settings">Back to settings</a>
      </header>

      <div class="status">
        <span class="dot"></span>
        Edits are stored in this browser under <code>{{ storageKey }}</code> and the public pages read them on load.
        <button class="link" type="button" (click)="resetAll()">Reset everything</button>
      </div>

      <div class="card">
        <h2>Brand, announcement and navigation</h2>
        <div class="grid">
          <label class="wide">
            <span>Logo URL</span>
            <input type="text" placeholder="/mirror-assets/assets/images/new-facilio-logo-dark.svg"
                   [ngModel]="globals().logo" (ngModelChange)="setLogo($event)" />
            <small>Leave blank for the current logo. Any image path inside the site works.</small>
          </label>

          <label>
            <span>Announcement text</span>
            <input type="text" placeholder="Finance AI Demo Day: watch the AP agent live"
                   [ngModel]="globals().announcement" (ngModelChange)="setAnnouncement($event)" />
            <small>Shown as a bar above the header on every page.</small>
          </label>

          <label>
            <span>Announcement link</span>
            <input type="text" placeholder="/mirror/request-demo/index.html"
                   [ngModel]="globals().announcementHref" (ngModelChange)="setAnnouncementHref($event)" />
            <small>Where the announcement points when clicked.</small>
          </label>

          @for (label of globals().nav; track $index) {
            <label>
              <span>Navigation label {{ $index + 1 }}</span>
              <input type="text" [ngModel]="globals().nav[$index]" (ngModelChange)="setNav($index, $event)" />
            </label>
          }
        </div>
      </div>

      <div class="card">
        <h2>AI agents</h2>
        <p class="hint">The home page tabs and the AI suite agent cards use these names and descriptions.</p>
        <div class="agents">
          @for (agent of globals().agents; track $index) {
            <div class="agent">
              <label>
                <span>Agent {{ $index + 1 }} name</span>
                <input type="text" [ngModel]="globals().agents[$index].name"
                       (ngModelChange)="setAgent($index, 'name', $event)" />
              </label>
              <label>
                <span>Agent {{ $index + 1 }} description</span>
                <input type="text" [ngModel]="globals().agents[$index].description"
                       (ngModelChange)="setAgent($index, 'description', $event)" />
              </label>
            </div>
          }
        </div>
      </div>

      <div class="card">
        <h2>Page content</h2>
        <div class="page-picker">
          <label class="wide">
            <span>Page</span>
            <select [ngModel]="activePath()" (ngModelChange)="openPage($event)">
              @for (page of pages(); track page.path) {
                <option [value]="page.path">{{ page.path }} — {{ page.title }}</option>
              }
            </select>
          </label>
          <div class="page-actions">
            <button class="btn primary" type="button" (click)="loadFields()">Load fields</button>
            <a class="btn" *ngIf="activePath()" [href]="pageUrl(activePath())" target="_blank" rel="noopener">Open page</a>
            <button class="btn" type="button" (click)="resetPage()">Reset this page</button>
            <span class="count" *ngIf="fields().length">{{ fields().length }} editable fields</span>
          </div>
        </div>

        <p class="empty" *ngIf="!fields().length">
          Choose a page and load its fields to edit headings, paragraphs, images, videos and links.
        </p>

        <div class="fields">
          @for (field of fields(); track field.selector + field.kind) {
            <div class="field">
              <div class="field-head">
                <span class="badge">{{ field.kind }}</span>
                <span class="field-label">{{ field.label }}</span>
              </div>
              <textarea rows="2" [ngModel]="field.value" (ngModelChange)="setFieldValue($index, $event)"></textarea>
              <small>{{ field.selector }}</small>
            </div>
          }
        </div>
      </div>

      <div class="actions">
        <button class="btn primary" type="button" (click)="save()">Save changes</button>
        <span class="saved" *ngIf="message()">{{ message() }}</span>
      </div>
    </section>
  `,
  styles: [`
    .site-admin { padding: 28px 32px 80px; max-width: 1120px; color: #0a0a0a; }
    .page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin-bottom: 22px; }
    .page-head h1 { margin: 0 0 6px; font-size: 26px; font-weight: 600; letter-spacing: -0.02em; }
    .page-head p { margin: 0; color: #737373; font-size: 14px; max-width: 640px; line-height: 1.55; }
    .status { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border: 1px solid #e5e5e5; border-radius: 10px; background: #fafafa; font-size: 13.5px; margin-bottom: 22px; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: #2e9e5b; flex: none; }
    .link { margin-left: auto; background: none; border: 0; color: #352366; font-weight: 600; cursor: pointer; }
    code { background: #f4f2ec; padding: 2px 6px; border-radius: 4px; font-size: 12.5px; }
    .card { border: 1px solid #ececec; border-radius: 14px; padding: 20px 22px; margin-bottom: 18px; background: #fff; }
    .card h2 { margin: 0 0 14px; font-size: 17px; font-weight: 600; }
    .hint { margin: -6px 0 14px; color: #737373; font-size: 13px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 18px; }
    label { display: grid; gap: 6px; font-size: 13px; color: #404040; }
    label.wide { grid-column: 1 / -1; }
    label span { font-weight: 600; }
    input, select, textarea { padding: 10px 12px; border: 1px solid #e0ddd5; border-radius: 8px; font-size: 14px; font-family: inherit; background: #fff; color: #141414; width: 100%; box-sizing: border-box; }
    textarea { resize: vertical; }
    small { color: #8a8a8a; font-size: 12px; }
    .agents { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 18px; }
    .agent { display: grid; gap: 10px; padding: 12px; border: 1px solid #f0eee8; border-radius: 10px; }
    .page-picker { display: grid; grid-template-columns: 1fr; gap: 12px; }
    .page-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .count { color: #737373; font-size: 13px; }
    .empty { margin: 14px 0 0; color: #8a8a8a; font-size: 13.5px; }
    .fields { display: grid; gap: 14px; margin-top: 16px; max-height: 520px; overflow: auto; padding-right: 4px; }
    .field { display: grid; gap: 8px; padding: 12px 14px; border: 1px solid #f0eee8; border-radius: 10px; }
    .field-head { display: flex; align-items: center; gap: 10px; }
    .badge { text-transform: uppercase; letter-spacing: .06em; font-size: 10.5px; font-weight: 700; padding: 3px 7px; border-radius: 5px; background: #f4f2ec; color: #5b5348; }
    .field-label { font-weight: 600; font-size: 13.5px; color: #141414; }
    .actions { display: flex; align-items: center; gap: 14px; margin-top: 8px; }
    .btn { padding: 10px 16px; border: 1px solid #dcd8cd; background: #fff; border-radius: 8px; font-size: 14px; cursor: pointer; text-decoration: none; color: #0a0a0a; display: inline-flex; align-items: center; }
    .btn.primary { background: #0a0a0a; color: #fff; border-color: #0a0a0a; }
    .saved { color: #2e9e5b; font-size: 13px; }
    @media (max-width: 760px) { .grid, .agents { grid-template-columns: 1fr; } .site-admin { padding: 20px 18px 60px; } }
  `]
})
export class SiteContentComponent implements OnInit {
  readonly storageKey = STORAGE_KEY;
  pages = signal<PageEntry[]>([]);
  activePath = signal('/');
  fields = signal<Field[]>([]);
  globals = signal<GlobalSettings>({ ...DEFAULT_GLOBALS });
  message = signal('');

  ngOnInit() {
    void this.loadPages();
    this.loadGlobals();
  }

  private loadGlobals() {
    const stored = this.readStore();
    if (stored.globals) {
      this.globals.set({
        ...DEFAULT_GLOBALS,
        ...stored.globals,
        nav: stored.globals.nav && stored.globals.nav.length === DEFAULT_GLOBALS.nav.length
          ? [...stored.globals.nav]
          : [...DEFAULT_GLOBALS.nav],
        agents: stored.globals.agents && stored.globals.agents.length === DEFAULT_GLOBALS.agents.length
          ? stored.globals.agents.map((agent, index) => ({ ...DEFAULT_GLOBALS.agents[index], ...agent }))
          : DEFAULT_GLOBALS.agents.map(agent => ({ ...agent }))
      });
    }
    const pages = stored.pages ?? {};
    if (pages[this.activePath()]) {
      this.fields.set(pages[this.activePath()].map(field => ({
        selector: field.s,
        kind: field.k,
        label: field.k,
        value: field.v,
        original: field.v
      })));
    }
  }

  private async loadPages() {
    try {
      const response = await fetch('/mirror-assets/pages.json');
      if (!response.ok) return;
      const list = await response.json() as PageEntry[];
      this.pages.set(list);
    } catch {
      this.message.set('Could not read the page list.');
    }
  }

  setLogo(value: string) {
    this.globals.update(settings => ({ ...settings, logo: value }));
  }

  setAnnouncement(value: string) {
    this.globals.update(settings => ({ ...settings, announcement: value }));
  }

  setAnnouncementHref(value: string) {
    this.globals.update(settings => ({ ...settings, announcementHref: value }));
  }

  setNav(index: number, value: string) {
    this.globals.update(settings => {
      const nav = [...settings.nav];
      nav[index] = value;
      return { ...settings, nav };
    });
  }

  setAgent(index: number, key: keyof AgentSetting, value: string) {
    this.globals.update(settings => {
      const agents = settings.agents.map((agent, position) =>
        position === index ? { ...agent, [key]: value } : agent);
      return { ...settings, agents };
    });
  }

  openPage(path: string) {
    this.activePath.set(path);
    this.fields.set([]);
    const stored = this.readStore();
    const saved = stored.pages?.[path];
    if (saved) {
      this.fields.set(saved.map(field => ({
        selector: field.s,
        kind: field.k,
        label: field.k,
        value: field.v,
        original: field.v
      })));
    }
  }

  pageUrl(path: string) {
    return path === '/' ? '/mirror/index.html' : `/mirror${path.replace(/\/$/, '')}/index.html`;
  }

  async loadFields() {
    const path = this.activePath();
    const url = this.pageUrl(path);
    try {
      const response = await fetch(url);
      if (!response.ok) {
        this.message.set(`Could not read ${url}.`);
        return;
      }
      const html = await response.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const fields: Field[] = [];
      const seen = new Set<string>();
      const nodes = doc.body.querySelectorAll('h1, h2, h3, h4, p, li, a, img, video, source');
      for (const node of Array.from(nodes)) {
        const tag = node.tagName.toLowerCase();
        const selector = this.selectorFor(node);
        const push = (kind: FieldKind, value: string, label: string) => {
          const clean = (value || '').trim();
          const key = `${selector}|${kind}`;
          if (!clean || seen.has(key)) return;
          seen.add(key);
          fields.push({ selector, kind, label, value: clean, original: clean });
        };
        if (tag === 'img') {
          push('src', node.getAttribute('src') || '', node.getAttribute('alt') || 'Image');
        } else if (tag === 'video') {
          push('src', node.getAttribute('src') || node.getAttribute('data-src') || '', 'Video');
        } else if (tag === 'source') {
          push('src', node.getAttribute('src') || '', 'Video source');
        } else if (tag === 'a') {
          push('href', node.getAttribute('href') || '', (node.textContent || 'Link').trim().slice(0, 80));
          const text = (node.textContent || '').trim().replace(/\s+/g, ' ');
          if (text.length > 1 && text.length < 120) push('text', text, text.slice(0, 80));
        } else {
          const text = (node.textContent || '').trim().replace(/\s+/g, ' ');
          if (text.length > 1 && text.length < 240) push('text', text, text.slice(0, 90));
        }
        if (fields.length >= 140) break;
      }
      this.fields.set(fields);
      this.message.set(fields.length ? `Loaded ${fields.length} fields from ${path}.` : `No editable fields found on ${path}.`);
    } catch {
      this.message.set(`Could not read ${url}.`);
    }
  }

  private selectorFor(element: Element): string {
    const parts: string[] = [];
    let node: Element | null = element;
    while (node && node.tagName !== 'BODY' && parts.length < 9) {
      const parent: Element | null = node.parentElement;
      if (!parent) break;
      const tag = node.tagName.toLowerCase();
      let index = 1;
      let sibling: Element | null = node.previousElementSibling;
      while (sibling) {
        if (sibling.tagName === node.tagName) index++;
        sibling = sibling.previousElementSibling;
      }
      parts.unshift(`${tag}:nth-of-type(${index})`);
      node = parent;
    }
    return `body > ${parts.join(' > ')}`;
  }

  setFieldValue(index: number, value: string) {
    this.fields.update(fields => fields.map((field, position) =>
      position === index ? { ...field, value } : field));
  }

  save() {
    const store = this.readStore();
    const globals: Partial<GlobalSettings> = {
      logo: this.globals().logo.trim(),
      announcement: this.globals().announcement.trim(),
      announcementHref: this.globals().announcementHref.trim(),
      nav: [...this.globals().nav],
      agents: this.globals().agents.map(agent => ({ ...agent }))
    };
    store.globals = globals;
    const changed = this.fields()
      .filter(field => field.value !== field.original)
      .map(field => ({ s: field.selector, k: field.kind, v: field.value }));
    const pages = { ...(store.pages ?? {}) };
    const existing = pages[this.activePath()] ?? [];
    const merged = new Map(existing.map(field => [`${field.s}|${field.k}`, field]));
    changed.forEach(field => merged.set(`${field.s}|${field.k}`, field));
    if (merged.size) {
      pages[this.activePath()] = Array.from(merged.values());
    } else {
      delete pages[this.activePath()];
    }
    store.pages = pages;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    this.fields.update(fields => fields.map(field => ({ ...field, original: field.value })));
    this.message.set('Saved. Reload the public page to see the change.');
    setTimeout(() => this.message.set(''), 5000);
  }

  resetPage() {
    const store = this.readStore();
    if (store.pages) delete store.pages[this.activePath()];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    this.fields.set([]);
    this.message.set('Cleared the overrides for this page.');
    setTimeout(() => this.message.set(''), 4000);
  }

  resetAll() {
    localStorage.removeItem(STORAGE_KEY);
    this.globals.set({ ...DEFAULT_GLOBALS, nav: [...DEFAULT_GLOBALS.nav], agents: DEFAULT_GLOBALS.agents.map(agent => ({ ...agent })) });
    this.fields.set([]);
    this.message.set('Cleared every override in this browser.');
    setTimeout(() => this.message.set(''), 4000);
  }

  private readStore(): CmsStore {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as CmsStore;
    } catch {
      return {};
    }
  }
}

import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { apiErrorMessage, apiFieldErrors, readApiToken } from '../../../core/api/api.config';
import { SiteAdminService } from '../../../site/data/site-admin.service';
import {
  SiteAssistantAnswer,
  SiteMediaItem,
  SiteNavItem,
  SitePageAdmin,
  SitePageStatus,
  SitePageSummary,
  SiteSettings,
  SiteSubmissionPage,
  SiteSubmissionRow,
  SiteSubmissionStatus
} from '../../../site/data/site.models';

type Tab = 'pages' | 'header' | 'agents' | 'media' | 'forms';
type FieldKind = 'text' | 'href' | 'src' | 'alt' | 'poster';

/** One editable value inside a page body, found by its position among the body's elements. */
interface ContentField {
  index: number;
  kind: FieldKind;
  tag: string;
  label: string;
  value: string;
  original: string;
}

interface KnowledgeRow {
  keywords: string;
  answer: string;
  linkLabel: string;
  linkHref: string;
}

const TEXT_TAGS = new Set([
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'li', 'a', 'button', 'span', 'strong', 'em', 'small',
  'figcaption', 'blockquote', 'td', 'th', 'label', 'dt', 'dd', 'summary', 'b', 'div'
]);

/**
 * Settings > Site content: edits the public website stored in MySQL through
 * /api/v1/site/admin. Pages (title, description, status, text, links, images
 * or raw HTML), the header and announcement bar, the AI agents and assistant,
 * replaced images and videos, and the forms visitors send from the site.
 */
@Component({
  selector: 'app-site-content',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './site-content.component.html',
  styleUrl: './site-content.component.scss'
})
export class SiteContentComponent implements OnInit {
  private readonly admin = inject(SiteAdminService);

  readonly tab = signal<Tab>('pages');
  readonly signedIn = signal(!!readApiToken());
  readonly message = signal<{ text: string; tone: 'ok' | 'error' } | null>(null);
  readonly saving = signal(false);

  // Sign-in
  loginEmail = '';
  loginPassword = '';
  readonly loginError = signal('');

  // Pages
  readonly pages = signal<SitePageSummary[]>([]);
  readonly pageQuery = signal('');
  readonly statusFilter = signal<'' | SitePageStatus>('');
  readonly current = signal<SitePageAdmin | null>(null);
  readonly fields = signal<ContentField[]>([]);
  readonly fieldQuery = signal('');
  readonly fieldKind = signal<'' | 'text' | 'link' | 'media'>('');
  readonly fieldLimit = signal(80);
  readonly rawMode = signal(false);
  rawHtml = '';
  pageTitle = '';
  pageDescription = '';
  pageStatus: SitePageStatus = 'published';
  showAnnouncement = true;
  showHeader = true;
  readonly pageErrors = signal<Record<string, string>>({});

  // Settings and navigation
  readonly settings = signal<SiteSettings | null>(null);
  readonly navigation = signal<SiteNavItem[]>([]);
  navigationJson = '';
  readonly navigationError = signal('');
  knowledge: KnowledgeRow[] = [];
  analyticsHosts = '';
  readonly settingsErrors = signal<Record<string, string>>({});

  // Media
  readonly media = signal<SiteMediaItem[]>([]);
  readonly mediaQuery = signal('');
  readonly mediaLimit = signal(60);

  // Forms
  readonly submissions = signal<SiteSubmissionPage | null>(null);
  formKind = '';
  formStatus = '';
  formSearch = '';
  formPage = 1;
  readonly openSubmission = signal<string | null>(null);

  readonly statuses: SitePageStatus[] = ['published', 'draft', 'archived'];
  readonly submissionStatuses: SiteSubmissionStatus[] = ['new', 'contacted', 'closed', 'spam'];
  readonly kinds = ['demo', 'pricing', 'contact', 'partner', 'webinar', 'roi', 'event', 'newsletter'];

  readonly filteredPages = computed(() => {
    const query = this.pageQuery().trim().toLowerCase();
    const status = this.statusFilter();
    return this.pages().filter(
      page =>
        (!status || page.status === status) &&
        (!query || `${page.path} ${page.title}`.toLowerCase().includes(query))
    );
  });

  readonly visibleFields = computed(() => {
    const query = this.fieldQuery().trim().toLowerCase();
    const kind = this.fieldKind();
    return this.fields().filter(field => {
      if (kind === 'text' && field.kind !== 'text') return false;
      if (kind === 'link' && field.kind !== 'href') return false;
      if (kind === 'media' && !['src', 'alt', 'poster'].includes(field.kind)) return false;
      return !query || `${field.value} ${field.label}`.toLowerCase().includes(query);
    });
  });

  readonly changedFields = computed(() => this.fields().filter(field => field.value !== field.original).length);

  readonly filteredMedia = computed(() => {
    const query = this.mediaQuery().trim().toLowerCase();
    return query ? this.media().filter(item => item.url.toLowerCase().includes(query)) : this.media();
  });

  readonly replacedMedia = computed(() => Object.keys(this.settings()?.media ?? {}).length);

  ngOnInit() {
    if (this.signedIn()) void this.loadAll();
  }

  // ── Session ──────────────────────────────────────────────────────────────

  async signIn() {
    this.loginError.set('');
    try {
      await firstValueFrom(this.admin.login(this.loginEmail.trim(), this.loginPassword));
      this.loginPassword = '';
      this.signedIn.set(true);
      await this.loadAll();
    } catch (error) {
      this.loginError.set(apiErrorMessage(error, 'Sign-in failed. Check the email and password.'));
    }
  }

  signOut() {
    this.admin.signOut();
    this.signedIn.set(false);
    this.current.set(null);
  }

  private async loadAll() {
    await Promise.all([this.loadPages(), this.loadConfig()]);
  }

  /** Runs an API call; a 401 sends the editor back to the sign-in card. */
  private async call<T>(request: Observable<T>, failure: string): Promise<T | null> {
    try {
      return await firstValueFrom(request);
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status === 401) {
        this.signOut();
        this.loginError.set('Your session ended. Sign in again.');
      } else if (status === 403) {
        this.notify('Your role cannot change the website. Ask an Owner or Admin.', 'error');
      } else {
        this.notify(apiErrorMessage(error, failure), 'error');
      }
      throw error;
    }
  }

  private notify(text: string, tone: 'ok' | 'error' = 'ok') {
    this.message.set({ text, tone });
    if (tone === 'ok') setTimeout(() => this.message()?.text === text && this.message.set(null), 5000);
  }

  // ── Pages ────────────────────────────────────────────────────────────────

  async loadPages() {
    const pages = await this.call(this.admin.pages(), 'Could not load the pages.').catch(() => null);
    if (pages) this.pages.set(pages);
  }

  async openPage(summary: SitePageSummary) {
    if (this.changedFields() && !confirm('Discard the changes you have not saved?')) return;
    const page = await this.call(this.admin.page(summary.id), 'Could not open the page.').catch(() => null);
    if (page) this.edit(page);
  }

  private edit(page: SitePageAdmin) {
    this.current.set(page);
    this.pageTitle = page.page.title;
    this.pageDescription = page.page.description;
    this.pageStatus = page.status;
    this.showAnnouncement = page.page.showAnnouncement;
    this.showHeader = page.page.showHeader;
    this.rawHtml = page.page.bodyHtml;
    this.rawMode.set(false);
    this.fieldQuery.set('');
    this.fieldLimit.set(80);
    this.pageErrors.set({});
    this.fields.set(extractFields(page.page.bodyHtml));
  }

  setField(field: ContentField, value: string) {
    this.fields.update(fields => fields.map(item => (item === field ? { ...item, value } : item)));
  }

  toggleRaw() {
    if (!this.rawMode()) {
      this.rawHtml = applyFields(this.current()?.page.bodyHtml ?? '', this.fields());
    } else {
      this.fields.set(extractFields(this.rawHtml));
    }
    this.rawMode.update(raw => !raw);
  }

  async savePage() {
    const current = this.current();
    if (!current) return;
    const body = this.rawMode() ? this.rawHtml : applyFields(current.page.bodyHtml, this.fields());
    this.saving.set(true);
    this.pageErrors.set({});
    try {
      const saved = await this.call(
        this.admin.updatePage(current.id, {
          expectedVersion: current.version,
          title: this.pageTitle,
          description: this.pageDescription,
          status: this.pageStatus,
          showAnnouncement: this.showAnnouncement,
          showHeader: this.showHeader,
          bodyHtml: body !== current.page.bodyHtml ? body : undefined
        }),
        'The page was not saved.'
      );
      if (saved) {
        this.edit(saved);
        this.notify(`Saved ${saved.page.path}. Visitors see the change within a minute.`);
        await this.loadPages();
      }
    } catch (error) {
      this.pageErrors.set(apiFieldErrors(error));
    } finally {
      this.saving.set(false);
    }
  }

  async restorePage() {
    const current = this.current();
    if (!current || !confirm(`Put ${current.page.path} back to its original content? Your edits on this page are lost.`)) return;
    const restored = await this.call(this.admin.restorePage(current.id), 'The page was not restored.').catch(() => null);
    if (restored) {
      this.edit(restored);
      this.notify('Restored the original page.');
      await this.loadPages();
    }
  }

  discardPage() {
    const current = this.current();
    if (current) this.edit(current);
  }

  // ── Settings and navigation ──────────────────────────────────────────────

  private async loadConfig() {
    const config = await this.call(this.admin.config(), 'Could not load the site settings.').catch(() => null);
    if (!config) return;
    this.useSettings(config.settings);
    this.navigation.set(config.navigation);
    this.navigationJson = JSON.stringify(config.navigation, null, 2);
  }

  private useSettings(settings: SiteSettings) {
    this.settings.set(structuredClone(settings));
    this.knowledge = (settings.assistant.knowledge ?? []).map(entry => ({
      keywords: entry.keywords.join(', '),
      answer: entry.answer,
      linkLabel: entry.link?.label ?? '',
      linkHref: entry.link?.href ?? ''
    }));
    this.analyticsHosts = (settings.analytics.hosts ?? []).join(', ');
  }

  addKnowledge() {
    this.knowledge = [...this.knowledge, { keywords: '', answer: '', linkLabel: '', linkHref: '' }];
  }

  removeKnowledge(index: number) {
    this.knowledge = this.knowledge.filter((_, i) => i !== index);
  }

  addCard() {
    this.settings()?.assistant.cards.push({ title: '', description: '', href: '' });
  }

  async saveSettings() {
    const settings = this.settings();
    if (!settings) return;
    settings.assistant.knowledge = this.knowledge
      .filter(row => row.answer.trim() && row.keywords.trim())
      .map<SiteAssistantAnswer>(row => ({
        keywords: row.keywords.split(',').map(word => word.trim().toLowerCase()).filter(Boolean),
        answer: row.answer.trim(),
        link: row.linkHref.trim() ? { label: row.linkLabel.trim() || 'Learn more', href: row.linkHref.trim() } : undefined
      }));
    settings.assistant.cards = settings.assistant.cards.filter(card => card.title.trim() && card.href.trim());
    settings.analytics.hosts = this.analyticsHosts.split(',').map(host => host.trim().toLowerCase()).filter(Boolean);

    this.saving.set(true);
    this.settingsErrors.set({});
    try {
      const config = await this.call(this.admin.saveSettings(settings), 'The settings were not saved.');
      if (config) {
        this.useSettings(config.settings);
        this.notify('Saved. The website picks up the change within a minute.');
      }
    } catch (error) {
      this.settingsErrors.set(apiFieldErrors(error));
    } finally {
      this.saving.set(false);
    }
  }

  setNavLabel(index: number, label: string) {
    this.navigation.update(items => items.map((item, i) => (i === index ? { ...item, label } : item)));
    this.navigationJson = JSON.stringify(this.navigation(), null, 2);
  }

  setNavHref(index: number, href: string) {
    this.navigation.update(items => items.map((item, i) => (i === index ? { ...item, href } : item)));
    this.navigationJson = JSON.stringify(this.navigation(), null, 2);
  }

  async saveNavigation() {
    this.navigationError.set('');
    let navigation: SiteNavItem[];
    try {
      navigation = JSON.parse(this.navigationJson) as SiteNavItem[];
      if (!Array.isArray(navigation)) throw new Error('The menu has to be a list.');
    } catch (error) {
      this.navigationError.set(`The menu JSON is not valid: ${(error as Error).message}`);
      return;
    }
    this.saving.set(true);
    try {
      const config = await this.call(this.admin.saveNavigation(navigation), 'The menus were not saved.');
      if (config) {
        this.navigation.set(config.navigation);
        this.navigationJson = JSON.stringify(config.navigation, null, 2);
        this.notify('Saved the header menus.');
      }
    } catch {
      /* message shown by call() */
    } finally {
      this.saving.set(false);
    }
  }

  // ── Media ────────────────────────────────────────────────────────────────

  async openMedia() {
    this.tab.set('media');
    if (!this.media().length) {
      const items = await this.call(this.admin.media(), 'Could not load the media list.').catch(() => null);
      if (items) this.media.set(items);
    }
  }

  mediaValue(url: string): string {
    return this.settings()?.media[url] ?? '';
  }

  setMedia(url: string, value: string) {
    const settings = this.settings();
    if (!settings) return;
    const media = { ...settings.media };
    if (value.trim()) media[url] = value.trim();
    else delete media[url];
    this.settings.set({ ...settings, media });
  }

  // ── Forms ────────────────────────────────────────────────────────────────

  async openForms() {
    this.tab.set('forms');
    await this.loadSubmissions();
  }

  async loadSubmissions(page = this.formPage) {
    this.formPage = page;
    const result = await this.call(
      this.admin.submissions({ kind: this.formKind, status: this.formStatus, search: this.formSearch, page, pageSize: 25 }),
      'Could not load the form submissions.'
    ).catch(() => null);
    if (result) this.submissions.set(result);
  }

  async setSubmissionStatus(row: SiteSubmissionRow, status: SiteSubmissionStatus) {
    await this.call(this.admin.setSubmissionStatus(row.id, status), 'The status was not changed.').catch(() => null);
    await this.loadSubmissions();
  }

  async exportSubmissions() {
    const blob = await this.call(
      this.admin.exportSubmissions({ kind: this.formKind, status: this.formStatus, search: this.formSearch }),
      'The export failed.'
    ).catch(() => null);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `website-forms-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  fields$(row: SiteSubmissionRow): [string, string][] {
    if (!row.fieldsJson) return [];
    try {
      return Object.entries(JSON.parse(row.fieldsJson) as Record<string, string>);
    } catch {
      return [];
    }
  }

  totalPages(): number {
    const page = this.submissions();
    return page ? Math.max(1, Math.ceil(page.total / page.pageSize)) : 1;
  }

  pageUrl(path: string): string {
    return path;
  }
}

// ── Page body fields ──────────────────────────────────────────────────────

/** Lists the text, links, images and videos an editor can change without touching HTML. */
function extractFields(html: string): ContentField[] {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const elements = Array.from(doc.body.querySelectorAll('*'));
  const fields: ContentField[] = [];

  elements.forEach((element, index) => {
    const tag = element.tagName.toLowerCase();
    if (element.closest('svg, script, style, noscript, template')) return;

    if (tag === 'img') {
      fields.push(field(index, 'src', tag, `Image: ${element.getAttribute('alt') || 'no description'}`, element.getAttribute('src')));
      fields.push(field(index, 'alt', tag, 'Image description (alt text)', element.getAttribute('alt')));
      return;
    }
    if (tag === 'video') {
      if (element.getAttribute('src')) fields.push(field(index, 'src', tag, 'Video', element.getAttribute('src')));
      if (element.getAttribute('poster')) fields.push(field(index, 'poster', tag, 'Video poster image', element.getAttribute('poster')));
      return;
    }
    if (tag === 'source' && element.parentElement?.tagName === 'VIDEO') {
      fields.push(field(index, 'src', tag, 'Video file', element.getAttribute('src')));
      return;
    }
    if (tag === 'a' && element.getAttribute('href')) {
      const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ');
      fields.push(field(index, 'href', tag, `Link: ${text.slice(0, 60) || 'no text'}`, element.getAttribute('href')));
    }
    if (!TEXT_TAGS.has(tag)) return;
    const textOnly = Array.from(element.childNodes).every(node => node.nodeType === Node.TEXT_NODE);
    const text = (element.textContent ?? '').trim();
    if (!textOnly || text.length < 2 || text.length > 600) return;
    fields.push(field(index, 'text', tag, tag.toUpperCase(), text.replace(/\s+/g, ' ')));
  });

  return fields.filter(item => item.original !== '' || item.kind === 'alt');
}

function field(index: number, kind: FieldKind, tag: string, label: string, value: string | null): ContentField {
  const clean = (value ?? '').trim();
  return { index, kind, tag, label, value: clean, original: clean };
}

/** Writes changed fields back into the body HTML. */
function applyFields(html: string, fields: ContentField[]): string {
  const changed = fields.filter(item => item.value !== item.original);
  if (!changed.length) return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const elements = Array.from(doc.body.querySelectorAll('*'));
  for (const item of changed) {
    const element = elements[item.index];
    if (!element) continue;
    switch (item.kind) {
      case 'text':
        element.textContent = item.value;
        break;
      case 'href':
        element.setAttribute('href', item.value);
        break;
      case 'alt':
        element.setAttribute('alt', item.value);
        break;
      case 'poster':
        element.setAttribute('poster', item.value);
        break;
      case 'src':
        element.setAttribute('src', item.value);
        if (element.tagName === 'IMG') {
          // A new image replaces every responsive variant of the old one.
          element.removeAttribute('srcset');
          element.removeAttribute('sizes');
          element.closest('picture')?.querySelectorAll('source').forEach(source => source.remove());
        }
        break;
    }
  }
  return doc.body.innerHTML;
}

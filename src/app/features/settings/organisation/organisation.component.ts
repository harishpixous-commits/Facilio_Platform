import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { apiErrorMessage } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { ACCEPT_IMAGES, FilesApi } from '../../../core/files/files.api';
import { Branding, NumberFormat, OrgApi, OrgModule } from '../../../core/org/org.api';

type Tab = 'modules' | 'numbering' | 'branding';

/** WCAG contrast ratio of a #rrggbb colour against white (as the server checks it). */
function contrastWithWhite(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return 0;
  const c = (i: number) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const l = 0.2126 * c(1) + 0.7152 * c(3) + 0.0722 * c(5);
  return 1.05 / (l + 0.05);
}

/**
 * Settings › Organisation (milestone L): which product modules this
 * organisation uses, how document numbers look, and the name, logo and colour
 * on emails and visitor passes. Owners change it; Admins can look.
 */
@Component({
  selector: 'app-organisation',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './organisation.component.html',
  styleUrl: './organisation.component.scss'
})
export class OrganisationComponent {
  private readonly api = inject(OrgApi);
  private readonly files = inject(FilesApi);
  private readonly session = inject(SessionService);
  readonly acceptImages = ACCEPT_IMAGES;

  readonly tab = signal<Tab>('modules');
  readonly canEdit = computed(() => this.session.can('settings_org.edit'));
  readonly error = signal('');
  readonly notice = signal('');
  readonly saving = signal(false);
  readonly fieldErrors = signal<Record<string, string>>({});

  readonly modules = signal<OrgModule[]>([]);
  readonly draftModules = signal<Record<string, boolean>>({});
  readonly modulesChanged = computed(() => this.modules().some(m => this.draftModules()[m.Key] !== m.Enabled));
  readonly switchingOff = computed(() => this.modules().filter(m => m.Enabled && this.draftModules()[m.Key] === false));

  readonly numbering = signal<NumberFormat[]>([]);
  readonly editing = signal<NumberFormat | null>(null);
  numDraft = { Prefix: '', Pad: 5, Yearly: false };

  brand: Branding | null = null;
  readonly logoUploading = signal(false);
  readonly logoPreview = signal<string | null>(null);
  removeLogo = false;

  constructor() {
    this.loadModules();
    this.loadNumbering();
    this.api.branding().subscribe({ next: b => { this.brand = { ...b }; this.logoPreview.set(b.LogoUrl); }, error: e => this.error.set(apiErrorMessage(e, 'Could not load branding.')) });
  }

  setTab(t: Tab): void { this.tab.set(t); this.error.set(''); this.notice.set(''); this.fieldErrors.set({}); }

  // ------------------------------------------------------------- modules
  private loadModules(): void {
    this.api.modules().subscribe({
      next: m => { this.modules.set(m); this.draftModules.set(Object.fromEntries(m.map(x => [x.Key, x.Enabled]))); },
      error: e => this.error.set(apiErrorMessage(e, 'Could not load modules.'))
    });
  }

  toggle(key: string, on: boolean): void { this.draftModules.update(d => ({ ...d, [key]: on })); }

  saveModules(): void {
    const items = this.modules().filter(m => this.draftModules()[m.Key] !== m.Enabled).map(m => ({ Key: m.Key, Enabled: this.draftModules()[m.Key] }));
    this.saving.set(true);
    this.error.set('');
    this.api.saveModules(items).subscribe({
      next: m => {
        this.modules.set(m);
        this.draftModules.set(Object.fromEntries(m.map(x => [x.Key, x.Enabled])));
        // The menu follows at once: permissions of a switched-off module no longer count.
        this.session.reloadProfile().subscribe({ complete: () => { this.saving.set(false); this.notice.set('Modules saved. The menu has been updated for everyone at their next page load.'); } });
      },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Could not save modules.')); }
    });
  }

  // ----------------------------------------------------------- numbering
  private loadNumbering(): void {
    this.api.numbering().subscribe({ next: n => this.numbering.set(n), error: e => this.error.set(apiErrorMessage(e, 'Could not load numbering.')) });
  }

  edit(n: NumberFormat): void {
    this.numDraft = { Prefix: n.Prefix, Pad: n.Pad, Yearly: n.Yearly };
    this.fieldErrors.set({});
    this.error.set('');
    this.editing.set(n);
  }

  preview(): string {
    const prefix = (this.numDraft.Prefix || '').toUpperCase();
    return `${prefix}-${this.numDraft.Yearly ? new Date().getFullYear() + '-' : ''}${'1'.padStart(Number(this.numDraft.Pad) || 1, '0')}`;
  }

  saveNumber(reset = false): void {
    const n = this.editing();
    if (!n) return;
    this.saving.set(true);
    this.fieldErrors.set({});
    this.api.saveNumbering(reset ? { DocType: n.DocType, Reset: true } : { DocType: n.DocType, Prefix: this.numDraft.Prefix.trim().toUpperCase(), Pad: Number(this.numDraft.Pad), Yearly: this.numDraft.Yearly }).subscribe({
      next: list => {
        this.saving.set(false);
        this.numbering.set(list);
        this.editing.set(null);
        const now = list.find(x => x.DocType === n.DocType);
        this.notice.set(`${n.Label} will now be numbered like ${now?.Example}.`);
      },
      error: e => { this.saving.set(false); this.fieldErrors.set(e?.error?.FieldErrors ?? {}); this.error.set(apiErrorMessage(e, 'Could not save.')); }
    });
  }

  // ------------------------------------------------------------ branding
  contrast(): number { return this.brand ? Math.round(contrastWithWhite(this.brand.AccentColor) * 10) / 10 : 0; }

  onLogo(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.brand) return;
    if (file.size > 2 * 1024 * 1024) { this.error.set('Choose a logo under 2 MB.'); return; }
    this.logoUploading.set(true);
    this.files.upload(file).subscribe({
      next: f => { this.logoUploading.set(false); this.brand!.LogoFileId = f.Id; this.removeLogo = false; this.logoPreview.set(f.Url); },
      error: e => { this.logoUploading.set(false); this.error.set(apiErrorMessage(e, 'Could not upload the logo.')); }
    });
  }

  dropLogo(): void { if (this.brand) { this.brand.LogoFileId = null; this.removeLogo = true; this.logoPreview.set(null); } }

  saveBranding(): void {
    if (!this.brand) return;
    this.saving.set(true);
    this.fieldErrors.set({});
    this.error.set('');
    const { LogoUrl: _ignored, ...body } = this.brand;
    this.api.saveBranding({ ...body, RemoveLogo: this.removeLogo }).subscribe({
      next: b => { this.saving.set(false); this.brand = { ...b }; this.logoPreview.set(b.LogoUrl); this.removeLogo = false; this.notice.set('Branding saved.'); },
      error: e => { this.saving.set(false); this.fieldErrors.set(e?.error?.FieldErrors ?? {}); this.error.set(apiErrorMessage(e, 'Could not save branding.')); }
    });
  }

  err(field: string): string { return this.fieldErrors()[field] ?? ''; }
}

import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiErrorMessage, apiFieldErrors } from '../../core/api/api.config';
import { formatDateTime, formatNumber, parseApiDate } from '../../core/format/format';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { EXPORT_STATUS, ExportFormat, ExportJob, ExportsApi, FORMATS, REPORTS, ReportType, humanise } from './exports.api';

/**
 * Report exports built in the background (doc 06 "Export builder", V054).
 * Ask for a report in CSV, Excel or PDF; the list updates itself while files
 * are being built, and each file can be downloaded for 7 days.
 */
@Component({
  selector: 'app-exports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './exports.component.html',
  styleUrl: './exports.component.scss'
})
export class ExportsComponent {
  private readonly api = inject(ExportsApi);
  readonly scope = inject(BuildingScope);

  readonly reports = REPORTS;
  readonly formats = FORMATS;
  readonly statusInfo = EXPORT_STATUS;
  readonly humanise = humanise;
  readonly when = formatDateTime;
  readonly count = formatNumber;

  readonly rows = signal<ExportJob[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly pageSize = 20;
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly saving = signal(false);
  readonly fieldErrors = signal<Record<string, string>>({});

  report: ReportType = 'rooms';
  format: ExportFormat = 'xlsx';
  status = '';
  building = '';

  readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize)));
  readonly busy = computed(() => this.rows().some(r => r.Status === 'queued' || r.Status === 'running'));

  private timer: ReturnType<typeof setTimeout> | null = null;
  private requestNo = 0;

  constructor() {
    this.scope.load();
    this.building = this.scope.selectedId() ?? '';
    this.load();
    inject(DestroyRef).onDestroy(() => this.stopPolling());
  }

  get current() { return this.reports.find(r => r.key === this.report)!; }

  setReport(key: ReportType): void {
    this.report = key;
    this.status = '';
    this.fieldErrors.set({});
  }

  load(): void {
    const mine = ++this.requestNo;
    this.api.list(this.page(), this.pageSize).subscribe({
      next: page => {
        if (mine !== this.requestNo) return;
        this.loading.set(false);
        this.error.set('');
        this.rows.set(page.Items);
        this.total.set(page.Total);
        this.schedule();
      },
      error: e => {
        if (mine !== this.requestNo) return;
        this.loading.set(false);
        this.error.set(apiErrorMessage(e, 'Could not load your exports.'));
      }
    });
  }

  goTo(page: number): void {
    if (page < 1 || page > this.pages()) return;
    this.page.set(page);
    this.load();
  }

  start(): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.fieldErrors.set({});
    const filters: Record<string, string> = {};
    if (this.status) filters['status'] = this.status;
    if (this.building && this.current.byBuilding) filters['building'] = this.building;
    this.api.start({ ReportType: this.report, Format: this.format, Filters: filters }).subscribe({
      next: job => {
        this.saving.set(false);
        this.notice.set(`Building your ${this.current.label.toLowerCase()} export. It appears below when it is ready, and you get a notification.`);
        this.page.set(1);
        this.rows.update(rows => [job, ...rows.filter(r => r.Id !== job.Id)].slice(0, this.pageSize));
        this.total.update(n => n + 1);
        this.schedule();
      },
      error: e => {
        this.saving.set(false);
        this.fieldErrors.set(apiFieldErrors(e));
        this.error.set(apiErrorMessage(e, 'Could not start the export.'));
      }
    });
  }

  href(job: ExportJob): string | null { return this.api.downloadHref(job); }

  reportLabel(key: string): string { return this.reports.find(r => r.key === key)?.label ?? humanise(key); }

  formatLabel(key: string): string { return this.formats.find(f => f.key === key)?.label ?? key.toUpperCase(); }

  /** "Ready until 15 Dec 2026, 10:30" or how long ago it finished. */
  expiry(job: ExportJob): string {
    const until = parseApiDate(job.ExpiresAt);
    return until ? `Download until ${formatDateTime(until)}` : '';
  }

  /** While anything is waiting or building, check again every 3 seconds. */
  private schedule(): void {
    this.stopPolling();
    if (this.busy()) this.timer = setTimeout(() => this.load(), 3000);
  }

  private stopPolling(): void {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
  }
}

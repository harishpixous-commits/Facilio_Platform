import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, timer } from 'rxjs';
import { API_BASE_URL, apiErrorMessage } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { formatDateTime, relativeTime } from '../../../core/format/format';

interface JobSchedule {
  JobKey: string; Name: string; Description: string | null; Enabled: boolean; DailyAt: string | null; IntervalMinutes: number | null;
  NextRunAt: string | null; LastRunAt: string | null; LastStatus: string | null; RunRequested: boolean; LockedBy: string | null; LockedUntil: string | null;
}
interface JobRun { Id: string; JobKey: string; TriggerType: string; StartedAt: string; FinishedAt: string | null; Status: string; Items: number; Message: string | null; Host: string | null; }
interface JobsResponse { RunnerEnabled: boolean; TimeZone: string; Jobs: JobSchedule[]; }
interface Draft { key: string; enabled: boolean; mode: 'daily' | 'interval'; dailyAt: string; interval: number; }

/** Settings › Background jobs (/api/v1/system/jobs). */
@Component({
  selector: 'app-jobs',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './jobs.component.html',
  styleUrl: './jobs.component.scss'
})
export class JobsComponent {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  private readonly session = inject(SessionService);
  private readonly destroyRef = inject(DestroyRef);
  readonly fmt = formatDateTime;
  readonly relative = relativeTime;

  readonly data = signal<JobsResponse | null>(null);
  readonly runs = signal<JobRun[]>([]);
  readonly filter = signal('');
  readonly error = signal('');
  readonly notice = signal('');
  readonly busy = signal(false);
  readonly canEdit = computed(() => this.session.can('settings_jobs.edit'));
  draft: Draft | null = null;

  constructor() {
    this.load();
    // While a job is waiting or running, refresh every 5 s; otherwise every 30 s.
    timer(5_000, 5_000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(n => {
      const active = this.data()?.Jobs.some(j => j.RunRequested || (j.LockedUntil && !j.LastRunAt) || this.isRunning(j));
      if (document.visibilityState === 'visible' && !this.draft && (active || n % 6 === 5)) this.load(true);
    });
  }

  load(quiet = false): void {
    forkJoin({
      jobs: this.http.get<JobsResponse>(`${this.base}/system/jobs`),
      runs: this.http.get<JobRun[]>(`${this.base}/system/jobs/runs`, { params: { limit: 50, ...(this.filter() ? { job: this.filter() } : {}) } })
    }).subscribe({
      next: r => { this.data.set(r.jobs); this.runs.set(r.runs); },
      error: e => { if (!quiet) this.error.set(apiErrorMessage(e, 'Could not load background jobs.')); }
    });
  }

  isRunning(job: JobSchedule): boolean {
    return this.runs().some(r => r.JobKey === job.JobKey && r.Status === 'running');
  }

  when(job: JobSchedule): string {
    if (job.DailyAt) return `Every day at ${job.DailyAt} (${this.data()?.TimeZone ?? 'local'})`;
    const m = job.IntervalMinutes ?? 0;
    return m % 60 === 0 ? `Every ${m / 60} hour${m === 60 ? '' : 's'}` : `Every ${m} minutes`;
  }

  jobName(key: string): string { return this.data()?.Jobs.find(j => j.JobKey === key)?.Name ?? key; }

  runNow(job: JobSchedule): void {
    this.busy.set(true); this.error.set('');
    this.http.post(`${this.base}/system/jobs/${job.JobKey}/run`, {}).subscribe({
      next: () => { this.busy.set(false); this.notice.set(`${job.Name} will start within a minute.`); this.load(true); },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not start the job.')); }
    });
  }

  edit(job: JobSchedule): void {
    this.draft = { key: job.JobKey, enabled: job.Enabled, mode: job.DailyAt ? 'daily' : 'interval', dailyAt: job.DailyAt ?? '01:00', interval: job.IntervalMinutes ?? 60 };
  }

  saveDraft(): void {
    const d = this.draft;
    if (!d) return;
    if (d.mode === 'daily' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.dailyAt)) { this.error.set('Use a 24-hour time such as 01:30.'); return; }
    if (d.mode === 'interval' && !(d.interval >= 1 && d.interval <= 10080)) { this.error.set('Interval must be 1 to 10080 minutes.'); return; }
    this.busy.set(true); this.error.set('');
    this.http.put(`${this.base}/system/jobs/${d.key}`, {
      Enabled: d.enabled, DailyAt: d.mode === 'daily' ? d.dailyAt : null, IntervalMinutes: d.mode === 'interval' ? d.interval : null
    }).subscribe({
      next: () => { this.busy.set(false); this.draft = null; this.notice.set('Schedule saved.'); this.load(true); },
      error: e => { this.busy.set(false); this.error.set(apiErrorMessage(e, 'Could not save the schedule.')); }
    });
  }

  setFilter(key: string): void { this.filter.set(key); this.load(true); }

  duration(run: JobRun): string {
    if (!run.FinishedAt) return '';
    const ms = new Date(run.FinishedAt + 'Z').getTime() - new Date(run.StartedAt + 'Z').getTime();
    return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
  }
}

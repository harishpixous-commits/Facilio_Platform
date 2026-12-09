import { Component, DestroyRef, computed, inject, signal, OnInit } from '@angular/core';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, Subject, switchMap, forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate, formatInr, formatNumber, titleCase, relativeTime } from '../../core/format/format';
import {
  BusinessHubApi, PipelineSummary, LeadListItem, Paged,
  STAGE_LABELS, STAGE_TONE, LEAD_STAGES
} from './business-hub.api';

@Component({
  selector: 'app-business-hub',
  standalone: true,
  imports: [RouterModule, FormsModule],
  templateUrl: './business-hub.component.html',
  styleUrl: './business-hub.component.scss'
})
export class BusinessHubComponent implements OnInit {
  private readonly api = inject(BusinessHubApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly session = inject(SessionService);

  readonly stageLabels = STAGE_LABELS;
  readonly stageTone = STAGE_TONE;
  readonly stages = LEAD_STAGES;
  readonly fmtDate = formatDate;
  readonly fmtInr = formatInr;
  readonly fmtNumber = formatNumber;
  readonly titleCase = titleCase;
  readonly relative = relativeTime;

  activeTab = signal<'pipeline' | 'leads' | 'followups'>('pipeline');
  loading = signal(true);
  error = signal('');
  pipeline = signal<PipelineSummary | null>(null);
  leads = signal<Paged<LeadListItem> | null>(null);

  page = signal(1);
  stageFilter = signal('');
  searchText = '';

  private readonly reload$ = new Subject<void>();

  readonly kpiCards = computed(() => {
    const p = this.pipeline();
    if (!p) return [];
    return [
      { label: 'New Leads', value: formatNumber(p.NewLeads), icon: 'pi-user-plus', iconBg: '#eff6ff', iconColor: '#0e3aab' },
      { label: 'Qualified', value: formatNumber(p.QualifiedLeads), icon: 'pi-check-circle', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Awaiting Reply', value: formatNumber(p.AwaitingReply), icon: 'pi-clock', iconBg: '#fff8e8', iconColor: '#a27d17' },
      { label: 'Negotiations', value: formatNumber(p.Negotiations), icon: 'pi-comments', iconBg: '#eff6ff', iconColor: '#0e3aab' },
      { label: 'Converted', value: formatNumber(p.Converted), icon: 'pi-star', iconBg: '#ecfdf5', iconColor: '#15803d' },
      { label: 'Pipeline Value', value: formatInr(p.PipelineValue), icon: 'pi-chart-line', iconBg: '#eff6ff', iconColor: '#0e3aab' },
    ];
  });

  ngOnInit() {
    this.reload$.pipe(
      switchMap(() => {
        this.loading.set(true);
        this.error.set('');
        return forkJoin({
          pipeline: this.api.pipeline().pipe(catchError(() => of(null))),
          leads: this.api.leads({
            page: this.page(), pageSize: 20,
            search: this.searchText || undefined,
            stage: this.stageFilter() || undefined,
          }).pipe(catchError(() => of(null))),
        }).pipe(catchError(err => { this.error.set(apiErrorMessage(err)); return of(null); }));
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(result => {
      this.loading.set(false);
      if (result) {
        if (result.pipeline) this.pipeline.set(result.pipeline);
        if (result.leads) this.leads.set(result.leads);
      }
    });
    this.reload();
  }

  reload() { this.reload$.next(); }
  search(text: string) { this.searchText = text; this.page.set(1); this.reload(); }
  setPage(p: number) { this.page.set(p); this.reload(); }
  filterStage(stage: string) { this.stageFilter.set(stage); this.page.set(1); this.reload(); }

  getStageClass(stage: string): string {
    const tone = STAGE_TONE[stage] || 'muted';
    return `tone-${tone}`;
  }
}

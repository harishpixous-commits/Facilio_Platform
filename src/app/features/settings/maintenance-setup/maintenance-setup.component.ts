import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { minutesLabel, titleCase } from '../../../core/format/format';
import { OptionItem, PRIORITIES, SlaPolicy, SlaPolicyBody, TeamBody, TeamDto, WorkOrdersApi } from '../../maintenance/work-orders.api';

interface SlaDraft extends SlaPolicyBody { Id?: string; responseHours: number; resolutionHours: number; }

/** Settings › Maintenance setup: teams and SLA policies, saved to /api/v1/cmms. */
@Component({
  selector: 'app-maintenance-setup',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './maintenance-setup.component.html',
  styleUrl: './maintenance-setup.component.scss'
})
export class MaintenanceSetupComponent {
  private readonly api = inject(WorkOrdersApi);
  private readonly session = inject(SessionService);
  readonly titleCase = titleCase;
  readonly minutes = minutesLabel;
  readonly priorities = PRIORITIES;

  readonly teams = signal<TeamDto[]>([]);
  readonly policies = signal<SlaPolicy[]>([]);
  readonly people = signal<OptionItem[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly saving = signal(false);
  readonly canEdit = computed(() => this.session.can('settings_cmms.edit'));

  teamDraft: (TeamBody & { Id?: string }) | null = null;
  slaDraft: SlaDraft | null = null;
  readonly pauseOnHold = signal(true);
  readonly savingSettings = signal(false);

  constructor() { this.load(); }

  load(): void {
    this.loading.set(true);
    forkJoin({ teams: this.api.teams(), policies: this.api.slaPolicies(), options: this.api.options(), settings: this.api.settings() }).subscribe({
      next: r => {
        this.teams.set(r.teams); this.policies.set(r.policies); this.people.set(r.options.People);
        this.pauseOnHold.set(r.settings.PauseSlaOnHold); this.loading.set(false);
      },
      error: e => { this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load maintenance settings.')); }
    });
  }

  /** Owner question 7: pause the SLA clock while work is on hold. Saved as soon as it is switched. */
  setPauseOnHold(on: boolean): void {
    this.savingSettings.set(true); this.notice.set(''); this.error.set('');
    this.api.saveSettings({ PauseSlaOnHold: on }).subscribe({
      next: s => {
        this.savingSettings.set(false); this.pauseOnHold.set(s.PauseSlaOnHold);
        this.notice.set(s.PauseSlaOnHold ? 'The SLA clock now pauses while work is on hold.' : 'The SLA clock now keeps running while work is on hold.');
      },
      error: e => { this.savingSettings.set(false); this.pauseOnHold.set(!on); this.error.set(apiErrorMessage(e, 'Could not save the setting.')); }
    });
  }

  editTeam(team?: TeamDto): void {
    this.notice.set(''); this.error.set('');
    this.teamDraft = team
      ? { Id: team.Id, Name: team.Name, Description: team.Description, Active: team.Active, Members: team.Members.map(m => m.Id), LeadId: team.LeadId }
      : { Name: '', Description: '', Active: true, Members: [], LeadId: null };
  }

  toggleMember(id: string, on: boolean): void {
    if (!this.teamDraft) return;
    const set = new Set(this.teamDraft.Members);
    on ? set.add(id) : set.delete(id);
    this.teamDraft.Members = [...set];
    if (this.teamDraft.LeadId && !set.has(this.teamDraft.LeadId)) this.teamDraft.LeadId = null;
  }

  memberName(id: string | null): string { return this.people().find(p => p.Id === id)?.Name ?? ''; }

  saveTeam(): void {
    const d = this.teamDraft;
    if (!d || this.saving()) return;
    if (!d.Name.trim()) { this.error.set('Enter a team name.'); return; }
    this.saving.set(true); this.error.set('');
    this.api.saveTeam({ Name: d.Name.trim(), Description: d.Description?.trim() || null, Active: d.Active, Members: d.Members, LeadId: d.LeadId || null }, d.Id).subscribe({
      next: () => { this.saving.set(false); this.teamDraft = null; this.notice.set('Team saved.'); this.load(); },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Could not save the team.')); }
    });
  }

  editSla(policy?: SlaPolicy): void {
    this.notice.set(''); this.error.set('');
    this.slaDraft = policy
      ? { Id: policy.Id, Name: policy.Name, Priority: policy.Priority, ResponseMinutes: policy.ResponseMinutes, ResolutionMinutes: policy.ResolutionMinutes, Active: policy.Active,
          responseHours: +(policy.ResponseMinutes / 60).toFixed(2), resolutionHours: +(policy.ResolutionMinutes / 60).toFixed(2) }
      : { Name: '', Priority: 'medium', ResponseMinutes: 240, ResolutionMinutes: 1440, Active: true, responseHours: 4, resolutionHours: 24 };
  }

  saveSla(): void {
    const d = this.slaDraft;
    if (!d || this.saving()) return;
    const response = Math.round(d.responseHours * 60);
    const resolution = Math.round(d.resolutionHours * 60);
    if (!d.Name.trim()) { this.error.set('Enter a name for the policy.'); return; }
    if (!(response > 0)) { this.error.set('Response time must be more than zero.'); return; }
    if (!(resolution >= response)) { this.error.set('Resolution time cannot be shorter than response time.'); return; }
    this.saving.set(true); this.error.set('');
    this.api.saveSlaPolicy({ Name: d.Name.trim(), Priority: d.Priority, ResponseMinutes: response, ResolutionMinutes: resolution, Active: d.Active }, d.Id).subscribe({
      next: () => { this.saving.set(false); this.slaDraft = null; this.notice.set('SLA policy saved. New work orders use it straight away.'); this.load(); },
      error: e => { this.saving.set(false); this.error.set(apiErrorMessage(e, 'Could not save the policy.')); }
    });
  }
}

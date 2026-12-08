import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import QRCode from 'qrcode';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate, formatDateTime, parseApiDate } from '../../core/format/format';
import { BuildingScope } from '../../core/scope/building-scope.service';
import {
  PURPOSES, VISITOR_STATUS, VISITOR_TONE, Visitor, VisitorAction, VisitorCreate, VisitorKpis, VisitorOptions, VisitorView, WorkplaceApi
} from './workplace.api';

const VIEWS: { key: VisitorView; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'onsite', label: 'On site' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'history', label: 'History' }
];

/** datetime-local value (local time) for a Date. */
function localInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

interface Draft {
  FullName: string; Phone: string; Email: string; CompanyName: string; Purpose: string; BuildingId: string;
  HostKind: 'person' | 'company' | 'other'; HostUserId: string; HostCustomerId: string; HostName: string;
  ExpectedAt: string; ExpectedUntil: string; VehicleNo: string; Notes: string; SendPass: boolean;
}

/**
 * Visitors (milestone J): the front desk's day. Who is expected, who is on site,
 * register a guest or a walk-in, check in and out, print a badge with a QR code.
 * Hosts are told when their guest arrives.
 */
@Component({
  selector: 'app-visitors',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './visitors.component.html',
  styleUrl: './visitors.component.scss'
})
export class VisitorsComponent {
  private readonly api = inject(WorkplaceApi);
  private readonly session = inject(SessionService);
  readonly scope = inject(BuildingScope);

  readonly views = VIEWS;
  readonly purposes = PURPOSES;
  readonly statusLabel = VISITOR_STATUS;
  readonly statusTone = VISITOR_TONE;
  readonly fmtDate = formatDate;
  readonly fmtDateTime = formatDateTime;

  readonly view = signal<VisitorView>('today');
  readonly rows = signal<Visitor[]>([]);
  readonly total = signal(0);
  readonly kpis = signal<VisitorKpis | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly busy = signal<string | null>(null);
  search = '';
  status = '';
  from = '';
  to = '';

  readonly canRegister = computed(() => this.session.can('visitors.create'));
  readonly canDesk = computed(() => this.session.can('visitors.edit'));
  readonly canExport = computed(() => this.session.can('visitors.export'));

  // register dialog
  readonly options = signal<VisitorOptions | null>(null);
  readonly dialog = signal<'register' | 'walkin' | null>(null);
  readonly saving = signal(false);
  readonly fieldErrors = signal<Record<string, string>>({});
  draft: Draft = this.blank();

  // cancel dialog and badge
  readonly cancelling = signal<Visitor | null>(null);
  cancelReason = '';
  readonly badge = signal<Visitor | null>(null);
  readonly badgeQr = signal('');

  private requestNo = 0;

  constructor() {
    this.scope.load();
    this.scope.changes.pipe(takeUntilDestroyed()).subscribe(() => this.load());
    this.load();
  }

  load(): void {
    const mine = ++this.requestNo;
    this.loading.set(true);
    this.error.set('');
    const building = this.scope.selectedId();
    this.api.visitors({
      view: this.view(), buildingId: building, search: this.search.trim() || undefined, status: this.status || undefined,
      from: this.view() === 'history' ? this.from || undefined : undefined, to: this.view() === 'history' ? this.to || undefined : undefined
    }).subscribe({
      next: page => { if (mine !== this.requestNo) return; this.rows.set(page.Items); this.total.set(page.Total); this.loading.set(false); },
      error: e => { if (mine !== this.requestNo) return; this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load visitors.')); }
    });
    this.api.visitorKpis(building).subscribe({
      next: k => { if (mine === this.requestNo) this.kpis.set(k); },
      error: () => { if (mine === this.requestNo) this.kpis.set(null); }
    });
  }

  setView(v: VisitorView): void { this.view.set(v); this.status = ''; this.load(); }

  kpiCards = computed(() => {
    const k = this.kpis();
    if (!k) return [];
    return [
      { label: 'Expected today', value: k.ExpectedToday, sub: 'not arrived yet', tone: 'info', view: 'today' as VisitorView },
      { label: 'On site now', value: k.OnSite, sub: 'checked in', tone: 'success', view: 'onsite' as VisitorView },
      { label: 'Checked out today', value: k.CheckedOutToday, sub: 'visits finished', tone: 'muted', view: 'history' as VisitorView },
      { label: 'Overstaying', value: k.Overstaying, sub: 'past their end time', tone: k.Overstaying ? 'error' : 'success', view: 'onsite' as VisitorView },
      { label: 'No-shows', value: k.NoShowsThisWeek, sub: 'in the last 7 days', tone: k.NoShowsThisWeek ? 'warning' : 'muted', view: 'history' as VisitorView }
    ];
  });

  timeOf(v: string | null): string {
    const d = parseApiDate(v);
    if (!d) return '—';
    const sameDay = d.toDateString() === new Date().toDateString();
    const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    return sameDay ? hm : `${formatDate(d)}, ${hm}`;
  }

  purposeLabel(key: string): string { return PURPOSES.find(p => p.key === key)?.label ?? key; }

  // ------------------------------------------------------------ actions
  act(v: Visitor, action: VisitorAction): void {
    if (action === 'cancel') { this.cancelReason = ''; this.cancelling.set(v); return; }
    this.run(v, action);
  }

  confirmCancel(): void {
    const v = this.cancelling();
    if (!v) return;
    this.run(v, 'cancel', this.cancelReason.trim());
  }

  private run(v: Visitor, action: VisitorAction, reason?: string): void {
    this.busy.set(v.Id);
    this.error.set('');
    this.notice.set('');
    this.api.act(v.Id, action, reason).subscribe({
      next: updated => {
        this.busy.set(null);
        this.cancelling.set(null);
        const done = action === 'check_in' ? 'checked in' : action === 'check_out' ? 'checked out' : 'cancelled';
        this.notice.set(`${updated.FullName} ${done}.${action === 'check_in' && updated.HostLabel ? ' ' + updated.HostLabel.split(' · ')[0] + ' has been told.' : ''}`);
        if (action === 'check_in') this.openBadge(updated);
        this.load();
      },
      error: e => { this.busy.set(null); this.error.set(apiErrorMessage(e, 'That did not work.')); }
    });
  }

  // ----------------------------------------------------------- register
  private blank(): Draft {
    const start = new Date(Date.now() + 60 * 60 * 1000);
    start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15, 0, 0);
    return {
      FullName: '', Phone: '', Email: '', CompanyName: '', Purpose: 'meeting', BuildingId: this.scope?.selectedId() ?? '',
      HostKind: 'person', HostUserId: '', HostCustomerId: '', HostName: '', ExpectedAt: localInput(start), ExpectedUntil: '',
      VehicleNo: '', Notes: '', SendPass: false
    };
  }

  open(kind: 'register' | 'walkin'): void {
    this.draft = this.blank();
    if (!this.session.can('visitors.edit') || kind === 'register') {
      // Hosting your own guest is the usual case.
      this.draft.HostUserId = this.session.profile()?.Id ?? '';
    }
    this.fieldErrors.set({});
    this.error.set('');
    this.notice.set('');
    this.dialog.set(kind);
    if (!this.options()) {
      this.api.visitorOptions().subscribe({
        next: o => {
          this.options.set(o);
          if (!this.draft.BuildingId && o.Buildings.length === 1) this.draft.BuildingId = o.Buildings[0].Id;
        },
        error: e => this.error.set(apiErrorMessage(e, 'Could not load the form.'))
      });
    }
  }

  save(): void {
    const d = this.draft;
    const walkIn = this.dialog() === 'walkin';
    const body: VisitorCreate = {
      BuildingId: d.BuildingId || null,
      FullName: d.FullName.trim(),
      Phone: d.Phone.trim() || null,
      Email: d.Email.trim() || null,
      CompanyName: d.CompanyName.trim() || null,
      Purpose: d.Purpose,
      HostUserId: d.HostKind === 'person' ? d.HostUserId || null : null,
      HostCustomerId: d.HostKind === 'company' ? d.HostCustomerId || null : null,
      HostName: d.HostKind === 'other' ? d.HostName.trim() || null : null,
      ExpectedAt: walkIn || !d.ExpectedAt ? null : new Date(d.ExpectedAt).toISOString(),
      ExpectedUntil: d.ExpectedUntil ? new Date(d.ExpectedUntil).toISOString() : null,
      VehicleNo: d.VehicleNo.trim() || null,
      Notes: d.Notes.trim() || null,
      CheckInNow: walkIn,
      SendPass: !walkIn && d.SendPass
    };
    this.saving.set(true);
    this.fieldErrors.set({});
    this.error.set('');
    this.api.register(body).subscribe({
      next: v => {
        this.saving.set(false);
        this.dialog.set(null);
        this.notice.set(walkIn ? `${v.FullName} is checked in (${v.VisitorNo}).` : `${v.FullName} is registered for ${this.timeOf(v.ExpectedAt)} (${v.VisitorNo}).`);
        if (walkIn) this.openBadge(v);
        this.load();
      },
      error: e => {
        this.saving.set(false);
        this.fieldErrors.set(e?.error?.FieldErrors ?? {});
        this.error.set(apiErrorMessage(e, 'Could not register the visitor.'));
      }
    });
  }

  err(field: string): string { return this.fieldErrors()[field] ?? ''; }

  // -------------------------------------------------------------- badge
  openBadge(v: Visitor): void {
    this.badge.set(v);
    this.badgeQr.set('');
    QRCode.toDataURL(`${location.origin}/visit/${v.BadgeToken}`, { margin: 1, width: 320, errorCorrectionLevel: 'M' })
      .then(url => this.badgeQr.set(url)).catch(() => this.badgeQr.set(''));
  }

  printBadge(): void { window.print(); }

  exportCsv(): void {
    this.api.exportVisitors({ view: this.view(), buildingId: this.scope.selectedId(), status: this.status || undefined, search: this.search || undefined, from: this.from || undefined, to: this.to || undefined }).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `visitors-${this.view()}-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      error: e => this.error.set(apiErrorMessage(e, 'Could not export.'))
    });
  }
}

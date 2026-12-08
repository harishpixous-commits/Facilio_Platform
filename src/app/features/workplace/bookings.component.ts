import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiErrorMessage } from '../../core/api/api.config';
import { SessionService } from '../../core/auth/session.service';
import { formatDate, parseApiDate } from '../../core/format/format';
import { BuildingScope } from '../../core/scope/building-scope.service';
import { Booking, BookingDay, BookingKpis, KIND_LABEL, Resource, ResourceKind, ResourceSave, WorkplaceApi } from './workplace.api';

const pad = (n: number) => String(n).padStart(2, '0');
const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const minutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };

interface Block { b: Booking; left: number; width: number; label: string; mine: boolean; }
interface Row { r: Resource; blocks: Block[]; closedBefore: number; closedAfter: number; }

/**
 * Room and desk booking (milestone J). A day grid per building: rows are rooms
 * and desks, columns are hours. Click a free slot to book it; the server refuses
 * overlaps, out-of-hours and over-capacity bookings with a plain message.
 */
@Component({
  selector: 'app-bookings',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './bookings.component.html',
  styleUrl: './bookings.component.scss'
})
export class BookingsComponent {
  private readonly api = inject(WorkplaceApi);
  private readonly session = inject(SessionService);
  readonly scope = inject(BuildingScope);
  readonly kindLabel = KIND_LABEL;
  readonly fmtDate = formatDate;

  readonly date = signal(isoDay(new Date()));
  readonly kind = signal<'' | ResourceKind>('');
  readonly day = signal<BookingDay | null>(null);
  readonly mine = signal<Booking[]>([]);
  readonly kpis = signal<BookingKpis | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly now = signal(Date.now());

  readonly canBook = computed(() => this.session.can('bookings.create'));
  readonly canManage = computed(() => this.session.can('bookings.edit'));

  // book dialog
  readonly booking = signal(false);
  readonly saving = signal(false);
  readonly fieldErrors = signal<Record<string, string>>({});
  draft = { ResourceId: '', Title: '', Date: '', From: '09:00', To: '10:00', Attendees: 1, Notes: '' };

  // detail / cancel
  readonly selected = signal<Booking | null>(null);
  cancelReason = '';
  readonly cancelling = signal(false);

  // manage rooms
  readonly managing = signal(false);
  readonly allResources = signal<Resource[]>([]);
  readonly editing = signal<{ id: string | null; form: ResourceSave } | null>(null);
  readonly resourceErrors = signal<Record<string, string>>({});

  private requestNo = 0;

  /** Grid hours: from the earliest opening to the latest closing among the rows shown. */
  readonly span = computed(() => {
    const res = this.day()?.Resources ?? [];
    const open = res.length ? Math.min(...res.map(r => minutes(r.OpenFrom))) : 8 * 60;
    const close = res.length ? Math.max(...res.map(r => minutes(r.OpenTo))) : 20 * 60;
    const start = Math.floor(open / 60) * 60;
    const end = Math.ceil(close / 60) * 60;
    const hours: number[] = [];
    for (let h = start; h < end; h += 60) hours.push(h);
    return { start, end, total: end - start, hours };
  });

  readonly rows = computed<Row[]>(() => {
    const d = this.day();
    if (!d) return [];
    const { start, total } = this.span();
    const me = this.session.profile()?.Id;
    const pct = (m: number) => Math.max(0, Math.min(100, ((m - start) / total) * 100));
    return d.Resources.map(r => ({
      r,
      closedBefore: pct(minutes(r.OpenFrom)),
      closedAfter: 100 - pct(minutes(r.OpenTo)),
      blocks: d.Bookings.filter(b => b.ResourceId === r.Id).map(b => {
        const s = parseApiDate(b.StartsAt)!;
        const e = parseApiDate(b.EndsAt)!;
        const sm = this.minutesOfDay(s);
        const em = this.minutesOfDay(e, true);
        return { b, left: pct(sm), width: Math.max(1.5, pct(em) - pct(sm)), label: `${hm(s)}–${hm(e)}`, mine: b.BookedBy === me };
      })
    }));
  });

  /** "Now" line position on today's grid, or null on other days. */
  readonly nowLine = computed(() => {
    if (this.date() !== isoDay(new Date(this.now()))) return null;
    const { start, total } = this.span();
    const m = this.minutesOfDay(new Date(this.now()));
    if (m < start || m > start + total) return null;
    return ((m - start) / total) * 100;
  });

  constructor() {
    this.scope.load();
    this.scope.changes.pipe(takeUntilDestroyed()).subscribe(() => this.load());
    this.load();
    const timer = setInterval(() => this.now.set(Date.now()), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Minutes since midnight on the grid's day (an end at midnight counts as 24:00). */
  private minutesOfDay(d: Date, isEnd = false): number {
    const [y, mo, da] = this.date().split('-').map(Number);
    const midnight = new Date(y, mo - 1, da).getTime();
    const m = Math.round((d.getTime() - midnight) / 60000);
    return isEnd && m === 0 ? 24 * 60 : m;
  }

  load(): void {
    const mine = ++this.requestNo;
    this.loading.set(true);
    this.error.set('');
    const building = this.scope.selectedId();
    this.api.day(this.date(), building, this.kind() || null).subscribe({
      next: d => { if (mine !== this.requestNo) return; this.day.set(d); this.loading.set(false); },
      error: e => { if (mine !== this.requestNo) return; this.loading.set(false); this.error.set(apiErrorMessage(e, 'Could not load bookings.')); }
    });
    this.api.mine().subscribe({ next: m => this.mine.set(m), error: () => this.mine.set([]) });
    this.api.bookingKpis(building).subscribe({
      next: k => { if (mine === this.requestNo) this.kpis.set(k); },
      error: () => { if (mine === this.requestNo) this.kpis.set(null); }
    });
  }

  shiftDay(days: number): void {
    const [y, m, d] = this.date().split('-').map(Number);
    this.date.set(isoDay(new Date(y, m - 1, d + days)));
    this.load();
  }
  today(): void { this.date.set(isoDay(new Date())); this.load(); }
  setDate(value: string): void { if (value) { this.date.set(value); this.load(); } }
  setKind(value: '' | ResourceKind): void { this.kind.set(value); this.load(); }

  dayLabel = computed(() => {
    const [y, m, d] = this.date().split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return `${date.toLocaleDateString('en-IN', { weekday: 'long' })}, ${formatDate(this.date())}`;
  });
  isPast = computed(() => this.date() < isoDay(new Date()));

  hourLabel(m: number): string { return `${pad(Math.floor(m / 60) % 24)}:00`; }

  // -------------------------------------------------------------- book
  /** Click on a row's track: start at the clicked half-hour, one hour long. */
  slotClick(event: MouseEvent, row: Row): void {
    if (!this.canBook() || this.isPast()) return;
    const track = event.currentTarget as HTMLElement;
    const rect = track.getBoundingClientRect();
    const { start, total } = this.span();
    let m = start + Math.floor((((event.clientX - rect.left) / rect.width) * total) / 30) * 30;
    m = Math.max(m, minutes(row.r.OpenFrom));
    if (this.date() === isoDay(new Date())) {
      const nowM = this.minutesOfDay(new Date());
      if (m < nowM) m = Math.ceil(nowM / 15) * 15;
    }
    const end = Math.min(m + 60, minutes(row.r.OpenTo));
    this.openBook(row.r, m, end);
  }

  openBook(resource?: Resource, from?: number, to?: number): void {
    const res = resource ?? this.day()?.Resources[0];
    const now = new Date();
    let f = from ?? (this.date() === isoDay(now) ? Math.ceil((now.getHours() * 60 + now.getMinutes()) / 30) * 30 : 9 * 60);
    if (res && f < minutes(res.OpenFrom)) f = minutes(res.OpenFrom);
    const t = to ?? f + 60;
    this.draft = {
      ResourceId: res?.Id ?? '', Title: '', Date: this.date(),
      From: `${pad(Math.floor(f / 60))}:${pad(f % 60)}`, To: `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`, Attendees: 1, Notes: ''
    };
    this.fieldErrors.set({});
    this.error.set('');
    this.notice.set('');
    this.booking.set(true);
  }

  resourceById(id: string): Resource | undefined { return this.day()?.Resources.find(r => r.Id === id); }

  saveBooking(): void {
    const d = this.draft;
    const [y, m, day] = d.Date.split('-').map(Number);
    const start = new Date(y, m - 1, day, ...(d.From.split(':').map(Number) as [number, number]));
    let end = new Date(y, m - 1, day, ...(d.To.split(':').map(Number) as [number, number]));
    if (d.To === '00:00') end = new Date(y, m - 1, day + 1);
    this.saving.set(true);
    this.fieldErrors.set({});
    this.error.set('');
    this.notice.set('');
    this.api.book({ ResourceId: d.ResourceId, Title: d.Title.trim(), StartsAt: start.toISOString(), EndsAt: end.toISOString(), Attendees: Number(d.Attendees) || 1, Notes: d.Notes.trim() || null }).subscribe({
      next: b => {
        this.saving.set(false);
        this.booking.set(false);
        this.notice.set(`${b.ResourceName} booked ${hm(parseApiDate(b.StartsAt)!)}–${hm(parseApiDate(b.EndsAt)!)} on ${formatDate(b.StartsAt)} (${b.BookingNo}).`);
        if (d.Date !== this.date()) this.date.set(d.Date);
        this.load();
      },
      error: e => {
        this.saving.set(false);
        this.fieldErrors.set(e?.error?.FieldErrors ?? {});
        this.error.set(apiErrorMessage(e, 'Could not book.'));
      }
    });
  }

  err(field: string): string { return this.fieldErrors()[field] ?? ''; }

  // ------------------------------------------------------------ cancel
  openBooking(b: Booking, event?: Event): void {
    event?.stopPropagation();
    this.error.set('');
    this.notice.set('');
    this.cancelReason = '';
    this.selected.set(b);
  }

  timeRange(b: Booking): string {
    const s = parseApiDate(b.StartsAt)!;
    const e = parseApiDate(b.EndsAt)!;
    return `${formatDate(s)}, ${hm(s)}–${hm(e)}`;
  }

  isMine(b: Booking): boolean { return b.BookedBy === this.session.profile()?.Id; }

  cancel(): void {
    const b = this.selected();
    if (!b) return;
    this.cancelling.set(true);
    this.api.cancelBooking(b.Id, this.cancelReason.trim() || undefined).subscribe({
      next: () => { this.cancelling.set(false); this.selected.set(null); this.notice.set(`${b.BookingNo} cancelled.`); this.load(); },
      error: e => { this.cancelling.set(false); this.error.set(apiErrorMessage(e, 'Could not cancel.')); this.selected.set(null); }
    });
  }

  // ------------------------------------------------------ manage rooms
  openManage(): void {
    this.managing.set(true);
    this.editing.set(null);
    this.api.resources(null, true).subscribe({ next: r => this.allResources.set(r), error: e => this.error.set(apiErrorMessage(e, 'Could not load rooms.')) });
  }

  editResource(r?: Resource): void {
    this.resourceErrors.set({});
    this.editing.set({
      id: r?.Id ?? null,
      form: r
        ? { BuildingId: r.BuildingId, Name: r.Name, Kind: r.Kind, Capacity: r.Capacity, Amenities: r.Amenities, OpenFrom: r.OpenFrom, OpenTo: r.OpenTo, MaxHours: r.MaxHours, Active: r.Active }
        : { BuildingId: this.scope.selectedId() ?? this.scope.buildings()[0]?.Id ?? null, Name: '', Kind: 'meeting_room', Capacity: 6, Amenities: null, OpenFrom: '08:00', OpenTo: '20:00', MaxHours: 4, Active: true }
    });
  }

  saveResource(): void {
    const e = this.editing();
    if (!e) return;
    this.api.saveResource(e.id, { ...e.form, Capacity: Number(e.form.Capacity), MaxHours: Number(e.form.MaxHours) }).subscribe({
      next: r => {
        this.editing.set(null);
        this.notice.set(`${r.Name} saved.`);
        this.openManage();
        this.load();
      },
      error: err => { this.resourceErrors.set(err?.error?.FieldErrors ?? {}); this.error.set(apiErrorMessage(err, 'Could not save.')); }
    });
  }

  rerr(field: string): string { return this.resourceErrors()[field] ?? ''; }
}


import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { apiErrorMessage } from '../../../core/api/api.config';
import { SessionService } from '../../../core/auth/session.service';
import { formatDate, formatInr, formatNumber, titleCase } from '../../../core/format/format';
import { BusinessHubApi, CompanyListItem } from '../../business-hub/business-hub.api';
import { AllocationMatch, BuildingsApi, BuildingListItem } from '../../buildings/buildings.api';

interface StepDef { n: number; label: string; }

const STEPS: StepDef[] = [
  { n: 1, label: 'Customer' },
  { n: 2, label: 'Space' },
  { n: 3, label: 'Lease terms' },
  { n: 4, label: 'Review' },
];

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1 + months, d);
  return isoDate(date);
}

/**
 * Allocation wizard: pick a company, match an available space, set lease terms
 * and confirm. The draft is only created on the final step so no reservation
 * is left behind while the user is still choosing.
 */
@Component({
  selector: 'app-allocate',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './allocate.component.html',
  styleUrl: './allocate.component.scss'
})
export class AllocateComponent {
  private readonly hub = inject(BusinessHubApi);
  private readonly api = inject(BuildingsApi);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);

  readonly steps = STEPS;
  readonly inr = formatInr;
  readonly fmtNumber = formatNumber;
  readonly fmtDate = formatDate;
  readonly titleCase = titleCase;
  readonly canApprove = computed(() => this.session.can('allocations.approve'));

  readonly step = signal(1);
  readonly notice = signal('');
  readonly error = signal('');
  readonly fieldErrors = signal<Record<string, string>>({});

  // Options
  readonly customers = signal<CompanyListItem[]>([]);
  readonly buildings = signal<BuildingListItem[]>([]);
  readonly customersLoading = signal(true);
  readonly listErrors = signal<{ customers?: string; buildings?: string }>({});

  // Step 1 – customer
  readonly customerSearch = signal('');
  readonly customerId = signal('');

  // Step 2 – space
  readonly area = signal<number | null>(null);
  readonly buildingFilter = signal('');
  readonly matches = signal<AllocationMatch[]>([]);
  readonly matchesLoading = signal(false);
  readonly matchesLoaded = signal(false);
  readonly matchesError = signal('');
  readonly matchSearch = signal('');
  readonly spaceId = signal('');

  // Step 3 – lease terms
  readonly createLease = signal(true);
  readonly leaseTerm = signal<number | null>(36);
  readonly startDate = signal(isoDate(new Date()));
  readonly monthlyRent = signal<number | null>(null);
  readonly securityDeposit = signal<number | null>(null);
  readonly rentTouched = signal(false);
  readonly depositTouched = signal(false);

  // Submission
  readonly submitting = signal(false);
  readonly cancelling = signal(false);
  readonly draftId = signal<string | null>(null);
  readonly confirmError = signal('');

  private readonly buildingNames = computed(() => {
    const map = new Map<string, string>();
    for (const b of this.buildings()) map.set(b.Id, b.Name);
    return map;
  });

  readonly selectedCustomer = computed(() => this.customers().find(c => c.Id === this.customerId()) ?? null);
  readonly selectedMatch = computed(() => this.matches().find(m => m.Id === this.spaceId()) ?? null);

  readonly filteredCustomers = computed(() => {
    const q = this.customerSearch().trim().toLowerCase();
    const list = this.customers();
    if (!q) return list;
    return list.filter(c =>
      c.Name.toLowerCase().includes(q) ||
      (c.CustomerNo ?? '').toLowerCase().includes(q) ||
      (c.Industry ?? '').toLowerCase().includes(q));
  });

  readonly filteredMatches = computed(() => {
    const q = this.matchSearch().trim().toLowerCase();
    const list = this.matches();
    if (!q) return list;
    return list.filter(m =>
      m.Code.toLowerCase().includes(q) ||
      this.buildingName(m.BuildingId).toLowerCase().includes(q) ||
      (m.Reason ?? '').toLowerCase().includes(q));
  });

  readonly endDatePreview = computed(() => {
    const start = this.startDate();
    const term = this.leaseTerm();
    if (!start || term === null || !Number.isInteger(term) || term < 1) return '';
    return this.fmtDate(addMonths(start, term));
  });

  constructor() {
    const customers$ = this.hub.companies({ page: 1, pageSize: 200 }).pipe(
      catchError(err => {
        this.listErrors.update(e => ({ ...e, customers: apiErrorMessage(err, 'Could not load companies.') }));
        return of({ Items: [] as CompanyListItem[] });
      })
    );
    const buildings$ = this.api.list({ page: 1, pageSize: 100 }).pipe(
      catchError(err => {
        this.listErrors.update(e => ({ ...e, buildings: apiErrorMessage(err, 'Could not load buildings.') }));
        return of({ Items: [] as BuildingListItem[] });
      })
    );
    forkJoin({ customers: customers$, buildings: buildings$ }).subscribe(result => {
      this.customers.set(result.customers.Items);
      this.buildings.set(result.buildings.Items);
      this.customersLoading.set(false);
    });
  }

  // ── helpers ──────────────────────────────────────────────────────────
  numValue(event: Event): number | null {
    const raw = (event.target as HTMLInputElement).value.trim();
    if (raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }

  textValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  buildingName(id: string): string {
    return this.buildingNames().get(id) ?? 'Building';
  }

  customerTone(status: string): string {
    return ({ active: 'st-success', prospect: 'st-info', inactive: 'st-muted' } as Record<string, string>)[status] ?? 'st-muted';
  }

  scoreTone(score: number): string {
    if (score >= 90) return 'good';
    if (score >= 70) return 'mid';
    return 'low';
  }

  requirement(): number {
    return Math.max(num(this.area()), 0);
  }

  deltaLabel(m: AllocationMatch): string {
    const req = this.requirement();
    if (req <= 0) return '';
    const diff = round2(m.AreaSqft - req);
    if (Math.abs(diff) < 1) return 'Exact fit to requirement';
    return diff > 0
      ? `+${this.fmtNumber(diff)} sqft vs requirement`
      : `-${this.fmtNumber(-diff)} sqft vs requirement`;
  }

  clearFieldError(key: string): void {
    this.fieldErrors.update(errors => {
      if (!(key in errors)) return errors;
      const next = { ...errors };
      delete next[key];
      return next;
    });
  }

  // ── step 1 ───────────────────────────────────────────────────────────
  chooseCustomer(id: string): void {
    this.customerId.set(id);
    this.error.set('');
  }

  // ── step 2 ───────────────────────────────────────────────────────────
  setBuildingFilter(id: string): void {
    this.buildingFilter.set(id);
    if (this.matchesLoaded()) this.findMatches();
  }

  findMatches(event?: Event): void {
    event?.preventDefault();
    if (this.matchesLoading()) return;
    this.matchesLoading.set(true);
    this.matchesError.set('');
    const req = this.requirement();
    this.api.allocationMatches({
      area: req > 0 ? req : undefined,
      buildingId: this.buildingFilter() || undefined
    }).subscribe({
      next: rows => {
        this.matches.set(rows);
        this.matchesLoaded.set(true);
        this.matchesLoading.set(false);
        if (this.spaceId() && !rows.some(r => r.Id === this.spaceId())) this.spaceId.set('');
      },
      error: err => {
        this.matches.set([]);
        this.matchesLoaded.set(true);
        this.matchesLoading.set(false);
        this.matchesError.set(apiErrorMessage(err, 'Could not load space matches.'));
      }
    });
  }

  chooseSpace(match: AllocationMatch): void {
    this.spaceId.set(match.Id);
    this.error.set('');
  }

  // ── step 3 ───────────────────────────────────────────────────────────
  private prefillLease(): void {
    const match = this.selectedMatch();
    if (!match) return;
    if (!this.rentTouched()) this.monthlyRent.set(match.BaseRent);
    if (!this.depositTouched()) this.securityDeposit.set(round2(Math.max(num(this.monthlyRent()), 0) * 3));
  }

  setRent(event: Event): void {
    const value = this.numValue(event);
    this.monthlyRent.set(value);
    this.rentTouched.set(true);
    this.clearFieldError('monthlyRent');
    this.clearFieldError('securityDeposit');
    if (!this.depositTouched()) {
      this.securityDeposit.set(value === null ? null : round2(Math.max(value, 0) * 3));
    }
  }

  setDeposit(event: Event): void {
    this.securityDeposit.set(this.numValue(event));
    this.depositTouched.set(true);
    this.clearFieldError('securityDeposit');
  }

  private validateLease(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (this.createLease()) {
      const term = this.leaseTerm();
      if (term === null || !Number.isInteger(term) || term < 1 || term > 240)
        errors['leaseTerm'] = 'Enter a whole number of months between 1 and 240.';
      if (!this.startDate()) errors['startDate'] = 'Choose the lease start date.';
      if (this.monthlyRent() === null) errors['monthlyRent'] = 'Enter the monthly rent.';
      else if (num(this.monthlyRent()) < 0) errors['monthlyRent'] = 'Rent cannot be negative.';
      if (this.securityDeposit() === null) errors['securityDeposit'] = 'Enter the security deposit.';
      else if (num(this.securityDeposit()) < 0) errors['securityDeposit'] = 'Deposit cannot be negative.';
    } else {
      if (this.monthlyRent() !== null && num(this.monthlyRent()) < 0) errors['monthlyRent'] = 'Rent cannot be negative.';
      if (this.securityDeposit() !== null && num(this.securityDeposit()) < 0) errors['securityDeposit'] = 'Deposit cannot be negative.';
    }
    return errors;
  }

  // ── navigation ───────────────────────────────────────────────────────
  goTo(n: number): void {
    if (n >= this.step() || this.draftId() || this.submitting() || this.cancelling()) return;
    this.error.set('');
    this.step.set(n);
  }

  back(): void {
    if (this.draftId() || this.submitting() || this.cancelling()) return;
    this.error.set('');
    this.confirmError.set('');
    this.step.set(Math.max(1, this.step() - 1));
  }

  next(): void {
    this.error.set('');
    if (this.step() === 1) {
      if (!this.customerId()) { this.error.set('Choose a company to continue.'); return; }
      this.step.set(2);
      if (!this.matchesLoaded() && !this.matchesLoading()) this.findMatches();
      return;
    }
    if (this.step() === 2) {
      if (!this.spaceId()) { this.error.set('Choose an available space to continue.'); return; }
      this.prefillLease();
      this.fieldErrors.set({});
      this.step.set(3);
      return;
    }
    if (this.step() === 3) {
      const errors = this.validateLease();
      this.fieldErrors.set(errors);
      if (Object.keys(errors).length) { this.error.set('Please correct the highlighted fields.'); return; }
      this.step.set(4);
    }
  }

  // ── submit ───────────────────────────────────────────────────────────
  submit(): void {
    if (this.submitting() || this.draftId()) return;
    const errors = this.validateLease();
    if (!this.customerId()) errors['customerId'] = 'Choose a company.';
    if (!this.spaceId()) errors['spaceId'] = 'Choose an available space.';
    if (Object.keys(errors).length) {
      this.fieldErrors.set(errors);
      if (errors['customerId']) { this.step.set(1); this.error.set(errors['customerId']); return; }
      if (errors['spaceId']) { this.step.set(2); this.error.set(errors['spaceId']); return; }
      this.step.set(3);
      this.error.set('Please correct the highlighted fields.');
      return;
    }

    const code = this.selectedMatch()?.Code ?? '';
    this.submitting.set(true);
    this.error.set('');
    this.confirmError.set('');
    this.draftId.set(null);

    this.api.createAllocation({ CustomerId: this.customerId(), SpaceId: this.spaceId() }).subscribe({
      next: created => {
        this.draftId.set(created.Id);
        if (!this.canApprove()) {
          this.submitting.set(false);
          void this.router.navigate(['/app/spaces'], { queryParams: { drafted: code, q: code } });
          return;
        }
        this.confirmDraft(created.Id);
      },
      error: err => {
        this.submitting.set(false);
        this.error.set(apiErrorMessage(err, 'Could not reserve the space.'));
      }
    });
  }

  /** Confirms the reserved draft; keeps the draft id on failure so the user can retry or release. */
  retryConfirm(): void {
    const id = this.draftId();
    if (!id || this.submitting() || this.cancelling()) return;
    this.submitting.set(true);
    this.confirmError.set('');
    this.confirmDraft(id);
  }

  private confirmDraft(id: string): void {
    const code = this.selectedMatch()?.Code ?? '';
    this.api.confirmAllocation(id, {
      CreateLease: this.createLease(),
      LeaseTermMonths: this.leaseTerm() ?? 36,
      StartDate: this.startDate() || undefined,
      MonthlyRent: num(this.monthlyRent()),
      SecurityDeposit: num(this.securityDeposit())
    }).subscribe({
      next: res => {
        this.submitting.set(false);
        const pending = (res.Status ?? '').toLowerCase() === 'pending_approval';
        void this.router.navigate(['/app/spaces'], {
          queryParams: pending ? { pending: code, q: code } : { allocated: code, q: code }
        });
      },
      error: err => {
        this.submitting.set(false);
        this.confirmError.set(apiErrorMessage(err, 'Confirmation did not complete.'));
      }
    });
  }

  /** Cancels the held draft so the space is available again, then returns to the space step. */
  releaseReservation(): void {
    const id = this.draftId();
    if (!id || this.cancelling() || this.submitting()) return;
    const code = this.selectedMatch()?.Code ?? 'this space';
    this.cancelling.set(true);
    this.error.set('');
    this.api.cancelAllocation(id).subscribe({
      next: () => {
        this.cancelling.set(false);
        this.draftId.set(null);
        this.confirmError.set('');
        this.spaceId.set('');
        this.fieldsResetForNextPick();
        this.notice.set(`Reservation on space ${code} was released. The space is available again.`);
        this.step.set(2);
        this.findMatches();
      },
      error: err => {
        this.cancelling.set(false);
        this.confirmError.set(apiErrorMessage(err, 'Could not release the reservation.'));
      }
    });
  }

  private fieldsResetForNextPick(): void {
    this.rentTouched.set(false);
    this.depositTouched.set(false);
    this.monthlyRent.set(null);
    this.securityDeposit.set(null);
  }
}

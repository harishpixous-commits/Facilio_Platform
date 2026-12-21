import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { apiErrorMessage, apiFieldErrors } from '../../../core/api/api.config';
import { formatInr, formatNumber, titleCase } from '../../../core/format/format';
import { BusinessHubApi, CompanyListItem } from '../../business-hub/business-hub.api';
import { BuildingsApi, BuildingListItem, SpaceListItem } from '../../buildings/buildings.api';
import { QuotationsApi } from '../quotations.api';

interface QuoteLine {
  ChargeType: string;
  Description: string;
  Quantity: number | null;
  Rate: number | null;
  Frequency: string;
}

const CHARGE_TYPES = [
  { value: 'space_rent', label: 'Space rent' },
  { value: 'cam', label: 'CAM / maintenance' },
  { value: 'parking', label: 'Parking' },
  { value: 'fit_out', label: 'Fit-out' },
  { value: 'deposit', label: 'Security deposit' },
  { value: 'other', label: 'Other' },
];

const FREQUENCIES = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'half_yearly', label: 'Half-yearly' },
  { value: 'annual', label: 'Annual' },
  { value: 'one_time', label: 'One-time' },
];

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * New quotation: saved through POST /api/v1/quotations with live line items,
 * discount, GST and totals. The API decides whether the discount needs approval.
 */
@Component({
  selector: 'app-quotation-create',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './quotation-create.component.html',
  styleUrl: './quotation-create.component.scss'
})
export class QuotationCreateComponent {
  private readonly api = inject(QuotationsApi);
  private readonly hub = inject(BusinessHubApi);
  private readonly buildingsApi = inject(BuildingsApi);
  private readonly router = inject(Router);

  readonly chargeTypes = CHARGE_TYPES;
  readonly frequencies = FREQUENCIES;
  readonly inr = formatInr;
  readonly fmtNumber = formatNumber;
  readonly titleCase = titleCase;

  readonly customers = signal<CompanyListItem[]>([]);
  readonly buildings = signal<BuildingListItem[]>([]);
  readonly spaces = signal<SpaceListItem[]>([]);
  readonly loadingOptions = signal(true);
  readonly spacesLoading = signal(false);
  readonly listErrors = signal<{ customers?: string; buildings?: string; spaces?: string }>({});

  readonly customerId = signal('');
  readonly buildingId = signal('');
  readonly spaceId = signal('');
  readonly leaseTerm = signal<number | null>(null);
  readonly moveInDate = signal('');
  readonly validUntil = signal('');
  readonly discountPct = signal<number | null>(0);
  readonly taxPct = signal<number | null>(18);
  readonly items = signal<QuoteLine[]>([
    { ChargeType: 'space_rent', Description: '', Quantity: 1, Rate: null, Frequency: 'monthly' }
  ]);

  readonly saving = signal(false);
  readonly error = signal('');
  readonly fieldErrors = signal<Record<string, string>>({});

  readonly optionsError = computed(() => {
    const e = this.listErrors();
    if (e.customers) return e.customers;
    if (e.buildings) return e.buildings;
    return '';
  });

  readonly subtotal = computed(() => round2(this.items().reduce((sum, l) => sum + this.amount(l), 0)));
  readonly discountAmount = computed(() => round2(this.subtotal() * this.pct(this.discountPct()) / 100));
  readonly taxable = computed(() => round2(this.subtotal() - this.discountAmount()));
  readonly taxAmount = computed(() => round2(this.taxable() * this.pct(this.taxPct()) / 100));
  readonly total = computed(() => round2(this.taxable() + this.taxAmount()));

  constructor() {
    const customers$ = this.hub.companies({ page: 1, pageSize: 200 }).pipe(
      catchError(err => {
        this.listErrors.update(e => ({ ...e, customers: apiErrorMessage(err, 'Could not load companies.') }));
        return of({ Items: [] as CompanyListItem[] });
      })
    );
    const buildings$ = this.buildingsApi.list({ page: 1, pageSize: 100 }).pipe(
      catchError(err => {
        this.listErrors.update(e => ({ ...e, buildings: apiErrorMessage(err, 'Could not load buildings.') }));
        return of({ Items: [] as BuildingListItem[] });
      })
    );
    forkJoin({ customers: customers$, buildings: buildings$ }).subscribe(result => {
      this.customers.set(result.customers.Items);
      this.buildings.set(result.buildings.Items);
      this.loadingOptions.set(false);
    });
  }

  /** Reads a numeric text field; blank or non-numeric becomes null so live totals stay safe. */
  numValue(event: Event): number | null {
    const raw = (event.target as HTMLInputElement).value.trim();
    if (raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }

  textValue(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
  }

  amount(line: QuoteLine): number {
    return round2(Math.max(num(line.Quantity), 0) * Math.max(num(line.Rate), 0));
  }

  private pct(value: number | null): number {
    const n = num(value);
    return Math.min(Math.max(n, 0), 100);
  }

  private clearError(key: string): void {
    this.fieldErrors.update(errors => {
      if (!(key in errors)) return errors;
      const next = { ...errors };
      delete next[key];
      return next;
    });
  }

  setCustomer(id: string): void {
    this.customerId.set(id);
    this.clearError('customerId');
  }

  setBuilding(id: string): void {
    this.buildingId.set(id);
    this.spaceId.set('');
    this.spaces.set([]);
    this.clearError('buildingId');
    this.listErrors.update(e => ({ ...e, spaces: undefined }));
    if (!id) return;
    this.spacesLoading.set(true);
    this.buildingsApi.spaces({ buildingId: id, page: 1, pageSize: 100 }).subscribe({
      next: page => {
        this.spaces.set(page.Items.filter(s => s.Status !== 'maintenance' && s.Status !== 'blocked'));
        this.spacesLoading.set(false);
      },
      error: err => {
        this.spacesLoading.set(false);
        this.listErrors.update(e => ({ ...e, spaces: apiErrorMessage(err, 'Could not load spaces for this building.') }));
      }
    });
  }

  setSpace(id: string): void {
    this.spaceId.set(id);
    this.clearError('spaceId');
    const space = this.spaces().find(s => s.Id === id);
    if (!space) return;
    // Fill the rent line with the space's base rent when it has not been priced yet.
    const index = this.items().findIndex(l => l.ChargeType === 'space_rent');
    if (index < 0) return;
    const line = this.items()[index];
    if (num(line.Rate) === 0) {
      this.patchLine(index, {
        Description: line.Description.trim() ? line.Description : `Space rent — ${space.Code}`,
        Rate: space.BaseRent,
        Quantity: line.Quantity ?? 1
      });
    }
  }

  addLine(): void {
    this.items.update(lines => [...lines, { ChargeType: 'cam', Description: '', Quantity: 1, Rate: null, Frequency: 'monthly' }]);
    this.clearError('items');
  }

  removeLine(index: number): void {
    if (this.items().length <= 1) return;
    this.items.update(lines => lines.filter((_, i) => i !== index));
    // Per-line error keys are positional, so reset them when the list shifts.
    this.fieldErrors.update(errors => {
      const next = { ...errors };
      for (const key of Object.keys(next)) if (key.startsWith('line-')) delete next[key];
      return next;
    });
  }

  patchLine(index: number, patch: Partial<QuoteLine>): void {
    this.items.update(lines => lines.map((line, i) => i === index ? { ...line, ...patch } : line));
    if ('Description' in patch) this.clearError(`line-${index}-desc`);
    if ('Quantity' in patch) this.clearError(`line-${index}-qty`);
    if ('Rate' in patch) this.clearError(`line-${index}-rate`);
  }

  submit(): void {
    if (this.saving()) return;
    const errors: Record<string, string> = {};
    if (!this.customerId()) errors['customerId'] = 'Choose a company.';
    if (!this.items().length) errors['items'] = 'Add at least one charge line.';
    this.items().forEach((line, i) => {
      if (!line.Description.trim()) errors[`line-${i}-desc`] = 'Describe the charge.';
      if (num(line.Quantity) <= 0) errors[`line-${i}-qty`] = 'Quantity must be more than 0.';
      if (line.Rate === null || line.Rate === undefined) errors[`line-${i}-rate`] = 'Enter a rate.';
      else if (num(line.Rate) < 0) errors[`line-${i}-rate`] = 'Rate cannot be negative.';
    });
    const term = this.leaseTerm();
    if (term !== null && (!Number.isInteger(term) || term < 1 || term > 240))
      errors['leaseTermMonths'] = 'Enter a whole number of months between 1 and 240.';
    if (num(this.discountPct()) < 0 || num(this.discountPct()) > 100) errors['discountPct'] = 'Discount must be between 0 and 100.';
    if (num(this.taxPct()) < 0 || num(this.taxPct()) > 100) errors['taxPct'] = 'Tax must be between 0 and 100.';

    this.fieldErrors.set(errors);
    if (Object.keys(errors).length) { this.error.set('Please correct the highlighted fields.'); return; }

    const body = {
      CustomerId: this.customerId(),
      BuildingId: this.buildingId() || undefined,
      SpaceId: this.spaceId() || undefined,
      LeaseTermMonths: term === null ? undefined : term,
      MoveInDate: this.moveInDate() || undefined,
      ValidUntil: this.validUntil() || undefined,
      DiscountPct: num(this.discountPct()),
      TaxPct: num(this.taxPct()),
      Items: this.items().map((line, i) => ({
        ChargeType: line.ChargeType,
        Description: line.Description.trim(),
        Quantity: num(line.Quantity),
        Rate: num(line.Rate),
        Frequency: line.Frequency,
        SortOrder: i + 1
      }))
    };

    this.saving.set(true);
    this.error.set('');
    this.api.create(body).subscribe({
      next: created => void this.router.navigate(['/app/quotations'], {
        queryParams: { created: 1, quote: created.Quotation.QuoteNo, status: created.Quotation.Status }
      }),
      error: err => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(err, 'Could not save the quotation.'));
        const fields = apiFieldErrors(err);
        this.fieldErrors.set(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k.charAt(0).toLowerCase() + k.slice(1), v])));
      }
    });
  }
}

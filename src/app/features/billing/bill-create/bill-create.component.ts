import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { apiErrorMessage, apiFieldErrors } from '../../../core/api/api.config';
import { formatInr, formatNumber, titleCase } from '../../../core/format/format';
import { BusinessHubApi, CompanyListItem } from '../../business-hub/business-hub.api';
import { BuildingsApi, BuildingListItem, SpaceListItem } from '../../buildings/buildings.api';
import { BillingApi } from '../billing.api';

interface BillLine {
  ChargeType: string;
  Description: string;
  Quantity: number | null;
  Rate: number | null;
  Frequency: string;
  SpaceId: string | null;
}

const CHARGE_TYPES = [
  { value: 'rent', label: 'Rent' },
  { value: 'cam', label: 'CAM / maintenance' },
  { value: 'electricity', label: 'Electricity' },
  { value: 'water', label: 'Water' },
  { value: 'parking', label: 'Parking' },
  { value: 'late_fee', label: 'Late fee' },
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

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + days));
}

/**
 * New bill: saved through POST /api/v1/invoices as a draft invoice with live
 * line totals, discount, GST and previous dues carried into the grand total.
 */
@Component({
  selector: 'app-bill-create',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './bill-create.component.html',
  styleUrl: './bill-create.component.scss'
})
export class BillCreateComponent {
  private readonly api = inject(BillingApi);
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

  readonly today = isoDate(new Date());
  readonly customerId = signal('');
  readonly buildingId = signal('');
  readonly spaceId = signal('');
  readonly billDate = signal(this.today);
  readonly dueDate = signal(addDays(this.today, 10));
  readonly dueTouched = signal(false);
  readonly periodStart = signal('');
  readonly periodEnd = signal('');
  readonly discountPct = signal<number | null>(0);
  readonly taxPct = signal<number | null>(18);
  readonly previousDue = signal<number | null>(0);
  readonly notesInternal = signal('');
  readonly items = signal<BillLine[]>([
    { ChargeType: 'rent', Description: '', Quantity: 1, Rate: null, Frequency: 'monthly', SpaceId: null }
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
  readonly grandTotal = computed(() => round2(this.taxable() + this.taxAmount() + Math.max(num(this.previousDue()), 0)));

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

  amount(line: BillLine): number {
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
        this.spaces.set(page.Items.filter(s => s.Status !== 'blocked'));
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
    const space = this.spaces().find(s => s.Id === id);
    if (!space) return;
    const index = this.items().findIndex(l => l.ChargeType === 'rent');
    const line = index >= 0 ? this.items()[index] : null;
    if (line && num(line.Rate) === 0) {
      this.patchLine(index, {
        Description: line.Description.trim() ? line.Description : `Monthly rent — ${space.Code}`,
        Rate: space.BaseRent,
        Quantity: line.Quantity ?? 1,
        SpaceId: space.Id
      });
    }
  }

  setBillDate(value: string): void {
    this.billDate.set(value);
    this.clearError('billDate');
    if (!this.dueTouched() && value) this.dueDate.set(addDays(value, 10));
  }

  setDueDate(value: string): void {
    this.dueTouched.set(true);
    this.dueDate.set(value);
    this.clearError('dueDate');
  }

  addLine(): void {
    this.items.update(lines => [...lines, { ChargeType: 'cam', Description: '', Quantity: 1, Rate: null, Frequency: 'monthly', SpaceId: null }]);
    this.clearError('items');
  }

  removeLine(index: number): void {
    if (this.items().length <= 1) return;
    this.items.update(lines => lines.filter((_, i) => i !== index));
    this.fieldErrors.update(errors => {
      const next = { ...errors };
      for (const key of Object.keys(next)) if (key.startsWith('line-')) delete next[key];
      return next;
    });
  }

  patchLine(index: number, patch: Partial<BillLine>): void {
    this.items.update(lines => lines.map((line, i) => i === index ? { ...line, ...patch } : line));
    if ('Description' in patch) this.clearError(`line-${index}-desc`);
    if ('Quantity' in patch) this.clearError(`line-${index}-qty`);
    if ('Rate' in patch) this.clearError(`line-${index}-rate`);
  }

  submit(): void {
    if (this.saving()) return;
    const errors: Record<string, string> = {};
    if (!this.customerId()) errors['customerId'] = 'Choose a company.';
    if (!this.buildingId()) errors['buildingId'] = 'Choose a building.';
    if (!this.billDate()) errors['billDate'] = 'Choose the bill date.';
    if (!this.dueDate()) errors['dueDate'] = 'Choose the due date.';
    else if (this.billDate() && this.dueDate() < this.billDate()) errors['dueDate'] = 'Due date cannot be before the bill date.';
    if (this.periodStart() && this.periodEnd() && this.periodEnd() < this.periodStart())
      errors['periodEnd'] = 'Period end cannot be before the period start.';
    if (num(this.discountPct()) < 0 || num(this.discountPct()) > 100) errors['discountPct'] = 'Discount must be between 0 and 100.';
    if (num(this.taxPct()) < 0 || num(this.taxPct()) > 100) errors['taxPct'] = 'GST must be between 0 and 100.';
    if (num(this.previousDue()) < 0) errors['previousDue'] = 'Previous dues cannot be negative.';
    if (!this.items().length) errors['items'] = 'Add at least one billing line.';
    this.items().forEach((line, i) => {
      if (!line.Description.trim()) errors[`line-${i}-desc`] = 'Describe the charge.';
      if (num(line.Quantity) <= 0) errors[`line-${i}-qty`] = 'Quantity must be more than 0.';
      if (line.Rate === null || line.Rate === undefined) errors[`line-${i}-rate`] = 'Enter a rate.';
      else if (num(line.Rate) < 0) errors[`line-${i}-rate`] = 'Rate cannot be negative.';
    });

    this.fieldErrors.set(errors);
    if (Object.keys(errors).length) { this.error.set('Please correct the highlighted fields.'); return; }

    const body = {
      CustomerId: this.customerId(),
      BuildingId: this.buildingId(),
      BillDate: this.billDate(),
      DueDate: this.dueDate(),
      PeriodStart: this.periodStart() || undefined,
      PeriodEnd: this.periodEnd() || undefined,
      DiscountPct: num(this.discountPct()),
      TaxPct: num(this.taxPct()),
      PreviousDue: num(this.previousDue()),
      NotesInternal: this.notesInternal().trim() || undefined,
      Items: this.items().map((line, i) => ({
        ChargeType: line.ChargeType,
        Description: line.Description.trim(),
        Quantity: num(line.Quantity),
        Rate: num(line.Rate),
        Frequency: line.Frequency,
        SpaceId: line.SpaceId || (line.ChargeType === 'rent' ? this.spaceId() || undefined : undefined),
        SortOrder: i + 1
      }))
    };

    this.saving.set(true);
    this.error.set('');
    this.api.createInvoice(body).subscribe({
      next: created => void this.router.navigate(['/app/billing'], {
        queryParams: { created: 1, invoice: created.Invoice.InvoiceNo }
      }),
      error: err => {
        this.saving.set(false);
        this.error.set(apiErrorMessage(err, 'Could not save the bill.'));
        const fields = apiFieldErrors(err);
        this.fieldErrors.set(Object.fromEntries(Object.entries(fields).map(([k, v]) => [k.charAt(0).toLowerCase() + k.slice(1), v])));
      }
    });
  }
}

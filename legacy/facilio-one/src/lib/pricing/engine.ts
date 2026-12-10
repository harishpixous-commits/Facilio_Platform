import {
  percentOfMinor,
  prorateMinor,
  roundHalfUp,
  scaleMinor,
  taxFromInclusiveMinor,
} from "@/lib/money";
import type { ChargeType, RatePeriod, RateUnit, RentalType } from "@/lib/enums";

/**
 * Pricing engine. All amounts are integer minor units (paise). Rounding is
 * half-up per line, then summed. See docs/pricing-spec.md for the full rules.
 */

export type RateItemInput = {
  chargeType: ChargeType;
  unit: RateUnit;
  amountMinor: number;
  period: RatePeriod;
  taxRatePct: number;
  taxInclusive: boolean;
  refundable: boolean;
  escalationPct: number;
  minCommitment?: number | null;
  label?: string | null;
};

export type EstimateInput = {
  currency: string;
  area: number; // sq ft
  seats?: number;
  termMonths: number;
  rentalType: RentalType;
  moveInDate?: Date | null;
  items: RateItemInput[];
  depositMonths: number;
  dayCountBasis: number;
  prorationBasis: "thirty_day" | "actual";
  discountPct?: number;
  includeParking?: boolean;
  includeUtilities?: boolean;
};

export type EstimateLine = {
  key: string;
  label: string;
  chargeType: string;
  unit?: string;
  qty?: number;
  period?: string;
  baseMinor: number; // ex-tax
  taxRatePct: number;
  taxInclusive: boolean;
  taxMinor: number;
  totalMinor: number; // inc tax
  refundable: boolean;
  recurring: boolean;
};

export type Estimate = {
  currency: string;
  area: number;
  seats: number;
  termMonths: number;
  rentalType: RentalType;
  moveInDate: string | null;
  lines: EstimateLine[];
  // Recurring monthly figures
  monthlyRentMinor: number; // rent only, ex-tax
  monthlySubtotalMinor: number; // recurring ex-tax
  monthlyTaxMinor: number;
  monthlyTotalMinor: number; // recurring inc tax
  // First invoice (deposit + prorated first period + one-time)
  depositMinor: number;
  oneTimeMinor: number;
  firstPeriodLabel: string;
  firstPeriodSubtotalMinor: number;
  firstPeriodTaxMinor: number;
  firstInvoiceTotalMinor: number;
  // Forecasts (recurring revenue only)
  escalationPct: number;
  forecast12Minor: number;
  forecast24Minor: number;
  assumptions: string[];
};

function qtyFor(unit: RateUnit, area: number, seats: number): number {
  switch (unit) {
    case "sqft":
      return area;
    case "seat":
      return seats;
    case "unit":
    case "slot":
    case "fixed":
    case "day":
    case "month":
    case "year":
      return 1;
    default:
      return 1;
  }
}

/** Monthly-equivalent per-unit amount (float minor) for a recurring item. */
function monthlyPerUnit(item: RateItemInput, dayCountBasis: number): number {
  switch (item.period) {
    case "monthly":
      return item.amountMinor;
    case "yearly":
      return item.amountMinor / 12;
    case "daily":
      return item.amountMinor * dayCountBasis;
    case "lease":
      return item.amountMinor; // treated as a monthly figure over the lease
    case "one_time":
      return 0;
    default:
      return item.amountMinor;
  }
}

function daysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

function lineTax(baseOrGross: number, pct: number, inclusive: boolean) {
  if (pct <= 0) return { base: baseOrGross, tax: 0, total: baseOrGross };
  if (inclusive) {
    const tax = taxFromInclusiveMinor(baseOrGross, pct);
    return { base: baseOrGross - tax, tax, total: baseOrGross };
  }
  const tax = percentOfMinor(baseOrGross, pct);
  return { base: baseOrGross, tax, total: baseOrGross + tax };
}

const RECURRING_TYPES: ChargeType[] = ["rent", "service", "utility", "parking"];

export function computeEstimate(input: EstimateInput): Estimate {
  const area = input.area || 0;
  const seats = input.seats || 0;
  const assumptions: string[] = [];
  const lines: EstimateLine[] = [];

  const includeCharge = (t: ChargeType) => {
    if (t === "parking") return !!input.includeParking;
    if (t === "utility") return !!input.includeUtilities;
    return true;
  };

  // --- Recurring monthly charges (rent + optional services/utilities/parking) ---
  let monthlyRentMinor = 0;
  for (const item of input.items) {
    if (!RECURRING_TYPES.includes(item.chargeType)) continue;
    if (!includeCharge(item.chargeType)) continue;
    const qty = qtyFor(item.unit, area, seats);
    const monthlyBase = roundHalfUp(monthlyPerUnit(item, input.dayCountBasis) * qty);
    if (monthlyBase === 0) continue;
    const t = lineTax(monthlyBase, item.taxRatePct, item.taxInclusive);
    if (item.chargeType === "rent") monthlyRentMinor += t.base;
    lines.push({
      key: `rec-${lines.length}`,
      label: item.label || defaultLabel(item.chargeType, item.unit),
      chargeType: item.chargeType,
      unit: item.unit,
      qty,
      period: "monthly",
      baseMinor: t.base,
      taxRatePct: item.taxRatePct,
      taxInclusive: item.taxInclusive,
      taxMinor: t.tax,
      totalMinor: t.total,
      refundable: false,
      recurring: true,
    });
  }

  // --- Optional negotiated discount (pre-tax, on rent) ---
  if (input.discountPct && input.discountPct > 0 && monthlyRentMinor > 0) {
    const discBase = -percentOfMinor(monthlyRentMinor, input.discountPct);
    lines.push({
      key: "discount",
      label: `Discount (${input.discountPct}% on rent)`,
      chargeType: "discount",
      period: "monthly",
      baseMinor: discBase,
      taxRatePct: 0,
      taxInclusive: false,
      taxMinor: 0,
      totalMinor: discBase,
      refundable: false,
      recurring: true,
    });
    monthlyRentMinor += discBase; // reduce effective rent
    assumptions.push(`A ${input.discountPct}% discount is applied to rent pre-tax.`);
  }

  const recurringLines = lines.filter((l) => l.recurring);
  const monthlySubtotalMinor = recurringLines.reduce((s, l) => s + l.baseMinor, 0);
  const monthlyTaxMinor = recurringLines.reduce((s, l) => s + l.taxMinor, 0);
  const monthlyTotalMinor = monthlySubtotalMinor + monthlyTaxMinor;

  // --- Deposit (explicit item, else N months of rent) ---
  let depositMinor = 0;
  const depositItem = input.items.find((i) => i.chargeType === "deposit");
  if (depositItem) {
    const qty = qtyFor(depositItem.unit, area, seats);
    depositMinor =
      depositItem.unit === "fixed" ? depositItem.amountMinor : scaleMinor(depositItem.amountMinor, qty);
  } else {
    depositMinor = scaleMinor(monthlyRentMinor, input.depositMonths);
    assumptions.push(`Refundable deposit = ${input.depositMonths} months of rent.`);
  }
  if (depositMinor > 0) {
    lines.push({
      key: "deposit",
      label: "Refundable deposit",
      chargeType: "deposit",
      baseMinor: depositMinor,
      taxRatePct: 0,
      taxInclusive: false,
      taxMinor: 0,
      totalMinor: depositMinor,
      refundable: true,
      recurring: false,
    });
  }

  // --- One-time fees ---
  let oneTimeMinor = 0;
  for (const item of input.items) {
    if (item.chargeType !== "one_time") continue;
    const qty = qtyFor(item.unit, area, seats);
    const base = item.unit === "fixed" ? item.amountMinor : scaleMinor(item.amountMinor, qty);
    const t = lineTax(base, item.taxRatePct, item.taxInclusive);
    oneTimeMinor += t.total;
    lines.push({
      key: `one-${lines.length}`,
      label: item.label || "One-time fee",
      chargeType: "one_time",
      baseMinor: t.base,
      taxRatePct: item.taxRatePct,
      taxInclusive: item.taxInclusive,
      taxMinor: t.tax,
      totalMinor: t.total,
      refundable: false,
      recurring: false,
    });
  }

  // --- First billing period (with proration for monthly move-in) ---
  let firstPeriodMonths = 1;
  let firstPeriodLabel = "First month";
  if (input.rentalType === "yearly") {
    firstPeriodMonths = 12;
    firstPeriodLabel = "First year";
  } else if (input.rentalType === "lease") {
    firstPeriodMonths = Math.max(1, input.termMonths || 1);
    firstPeriodLabel = `Full term (${firstPeriodMonths} months)`;
  } else if (input.rentalType === "daily") {
    firstPeriodMonths = 1;
    firstPeriodLabel = "First day";
  }

  let firstPeriodSubtotal = scaleMinor(monthlySubtotalMinor, firstPeriodMonths);
  let firstPeriodTax = scaleMinor(monthlyTaxMinor, firstPeriodMonths);

  if (input.rentalType === "daily") {
    firstPeriodSubtotal = roundHalfUp(monthlySubtotalMinor / input.dayCountBasis);
    firstPeriodTax = roundHalfUp(monthlyTaxMinor / input.dayCountBasis);
    assumptions.push(`Daily rate = monthly ÷ ${input.dayCountBasis}.`);
  } else if (input.rentalType === "monthly" && input.moveInDate) {
    const d = input.moveInDate;
    const daysInPeriod = input.prorationBasis === "thirty_day" ? 30 : daysInMonth(d);
    const occupied =
      input.prorationBasis === "thirty_day"
        ? Math.max(0, 30 - (d.getDate() - 1))
        : daysInMonth(d) - d.getDate() + 1;
    if (occupied < daysInPeriod) {
      firstPeriodSubtotal = prorateMinor(monthlySubtotalMinor, occupied, daysInPeriod);
      firstPeriodTax = prorateMinor(monthlyTaxMinor, occupied, daysInPeriod);
      assumptions.push(
        `First month prorated for ${occupied}/${daysInPeriod} days from move-in (${input.prorationBasis === "thirty_day" ? "30-day" : "actual-day"} basis).`,
      );
    }
  }

  const firstInvoiceTotalMinor = firstPeriodSubtotal + firstPeriodTax + depositMinor + oneTimeMinor;

  // --- Forecasts (recurring revenue only; escalation at each anniversary) ---
  const escalationPct = Math.max(
    0,
    input.items.filter((i) => i.chargeType === "rent").reduce((m, i) => Math.max(m, i.escalationPct || 0), 0),
  );
  const forecast12Minor = scaleMinor(monthlyTotalMinor, 12);
  const yr2Monthly = scaleMinor(monthlyTotalMinor, 1 + escalationPct / 100);
  const forecast24Minor = forecast12Minor + scaleMinor(yr2Monthly, 12);
  if (escalationPct > 0)
    assumptions.push(`Rent escalates ${escalationPct}% at each 12-month anniversary (applied in the 24-month forecast).`);

  return {
    currency: input.currency,
    area,
    seats,
    termMonths: input.termMonths,
    rentalType: input.rentalType,
    moveInDate: input.moveInDate ? input.moveInDate.toISOString() : null,
    lines,
    monthlyRentMinor,
    monthlySubtotalMinor,
    monthlyTaxMinor,
    monthlyTotalMinor,
    depositMinor,
    oneTimeMinor,
    firstPeriodLabel,
    firstPeriodSubtotalMinor: firstPeriodSubtotal,
    firstPeriodTaxMinor: firstPeriodTax,
    firstInvoiceTotalMinor,
    escalationPct,
    forecast12Minor,
    forecast24Minor,
    assumptions,
  };
}

function defaultLabel(chargeType: string, unit: string): string {
  const base: Record<string, string> = {
    rent: "Base rent",
    service: "Service charge",
    utility: "Utilities",
    parking: "Parking",
  };
  return `${base[chargeType] ?? chargeType} (per ${unit})`;
}

/** Simple 12/24-month forecast for an existing allocation's monthly rent. */
export function forecastForMonthlyRent(monthlyRentMinor: number, escalationPct: number) {
  const forecast12 = scaleMinor(monthlyRentMinor, 12);
  const yr2 = scaleMinor(monthlyRentMinor, 1 + escalationPct / 100);
  return { forecast12Minor: forecast12, forecast24Minor: forecast12 + scaleMinor(yr2, 12) };
}

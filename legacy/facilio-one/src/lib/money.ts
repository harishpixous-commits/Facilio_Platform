/**
 * Money utility. All monetary values are integer MINOR units (e.g. paise for
 * INR). Never store or compute money as floats. Aggregation happens in plain JS
 * numbers which are exact for integers up to 2^53 — far beyond any realistic
 * paise total. Rounding is half-up at the minor unit, applied per line and then
 * summed (never double-rounded).
 */

/** Round to the nearest integer, half away from zero (banker-safe half-up). */
export function roundHalfUp(n: number): number {
  return Math.sign(n) * Math.round(Math.abs(n) + Number.EPSILON);
}

/** Convert a major-unit amount (e.g. rupees) to minor units (paise). */
export function toMinor(major: number): number {
  return roundHalfUp(major * 100);
}

/** Convert minor units back to a major-unit number. */
export function fromMinor(minor: number): number {
  return minor / 100;
}

/** Multiply a minor amount by a factor (e.g. area, quantity), rounding half-up. */
export function scaleMinor(minor: number, factor: number): number {
  return roundHalfUp(minor * factor);
}

/** Percentage of a minor amount, rounded half-up (used for tax, discounts). */
export function percentOfMinor(minor: number, pct: number): number {
  return roundHalfUp((minor * pct) / 100);
}

/**
 * Prorate a full-period minor amount by (occupiedDays / daysInPeriod),
 * rounded half-up. Guards against a zero-length period.
 */
export function prorateMinor(
  fullPeriodMinor: number,
  occupiedDays: number,
  daysInPeriod: number,
): number {
  if (daysInPeriod <= 0) return 0;
  return roundHalfUp((fullPeriodMinor * occupiedDays) / daysInPeriod);
}

/**
 * Back-calculate the tax component of a tax-INCLUSIVE minor amount.
 * e.g. gross 118 at 18% -> tax 18 (base 100).
 */
export function taxFromInclusiveMinor(grossMinor: number, pct: number): number {
  if (pct <= 0) return 0;
  return roundHalfUp((grossMinor * pct) / (100 + pct));
}

const CURRENCY_FRACTION: Record<string, number> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  AED: 2,
};

/** Format a minor amount as a localised currency string. */
export function formatMoney(
  minor: number,
  currency = "INR",
  locale = "en-IN",
): string {
  const fraction = CURRENCY_FRACTION[currency] ?? 2;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: fraction,
      maximumFractionDigits: fraction,
    }).format(minor / Math.pow(10, fraction));
  } catch {
    return `${currency} ${(minor / 100).toFixed(2)}`;
  }
}

/** Compact currency (e.g. ₹12.5L / ₹1.2Cr for INR) for dashboards. */
export function formatMoneyCompact(
  minor: number,
  currency = "INR",
  locale = "en-IN",
): string {
  const major = minor / 100;
  if (currency === "INR") {
    const abs = Math.abs(major);
    if (abs >= 1_00_00_000)
      return `₹${(major / 1_00_00_000).toFixed(2)}Cr`;
    if (abs >= 1_00_000) return `₹${(major / 1_00_000).toFixed(2)}L`;
    if (abs >= 1_000) return `₹${(major / 1_000).toFixed(1)}K`;
    return formatMoney(minor, currency, locale);
  }
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(major);
  } catch {
    return formatMoney(minor, currency, locale);
  }
}

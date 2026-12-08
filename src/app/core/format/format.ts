/**
 * Display formats from CLAUDE.md: Indian digit grouping (2,38,450), rupee
 * symbol, dates as DD Mon YYYY. The API sends UTC timestamps without a zone
 * marker, so they are read as UTC and shown in the browser's local time.
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseApiDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  const date = new Date(iso);
  return isNaN(date.getTime()) ? null : date;
}

/** 04 Dec 2026. Date-only values (due dates) keep their calendar day. */
export function formatDate(value: string | Date | null | undefined, empty = '—'): string {
  if (!value) return empty;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(T00:00:00(\.0+)?)?$/.test(value)) {
    const [y, m, d] = value.slice(0, 10).split('-').map(Number);
    return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`;
  }
  const date = parseApiDate(value);
  if (!date) return empty;
  return `${String(date.getDate()).padStart(2, '0')} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** 04 Dec 2026, 14:05 */
export function formatDateTime(value: string | Date | null | undefined, empty = '—'): string {
  const date = parseApiDate(value);
  if (!date) return empty;
  return `${formatDate(date)}, ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** ₹2,38,450 (no decimals unless there are paise). */
export function formatInr(value: number | null | undefined, empty = '—'): string {
  if (value === null || value === undefined || isNaN(value)) return empty;
  const fraction = Math.round(value * 100) % 100 === 0 ? 0 : 2;
  return '₹' + value.toLocaleString('en-IN', { minimumFractionDigits: fraction, maximumFractionDigits: fraction });
}

export function formatNumber(value: number | null | undefined, empty = '—'): string {
  if (value === null || value === undefined || isNaN(value)) return empty;
  return value.toLocaleString('en-IN');
}

/** "in 3 h", "2 d ago": how far a timestamp is from now. */
export function relativeTime(value: string | Date | null | undefined, now = Date.now()): string {
  const date = parseApiDate(value);
  if (!date) return '';
  const minutes = Math.round((date.getTime() - now) / 60000);
  const abs = Math.abs(minutes);
  if (abs < 1) return 'just now';
  const text = abs < 60 ? `${abs} min` : abs < 48 * 60 ? `${Math.round(abs / 60)} h` : `${Math.round(abs / 1440)} d`;
  return minutes >= 0 ? `in ${text}` : `${text} ago`;
}

export function minutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h < 48) return m ? `${h} h ${m} min` : `${h} h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  return rh ? `${d} d ${rh} h` : `${d} d`;
}

export function titleCase(value: string | null | undefined): string {
  if (!value) return '';
  return value.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase());
}

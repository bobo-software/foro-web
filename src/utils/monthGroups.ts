const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** `YYYY-MM` month key for date-only strings / ISO timestamps, or `unknown`. */
export function monthKeyFromDate(value: string | null | undefined): string {
  const datePart = value?.slice(0, 10) ?? '';
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(datePart);
  if (!match) return 'unknown';
  const month = Number(match[2]);
  if (month < 1 || month > 12) return 'unknown';
  return `${match[1]}-${match[2]}`;
}

/** Human heading for a `YYYY-MM` key, e.g. `September 2026` (or `Undated`). */
export function formatMonthLabel(monthKey: string): string {
  if (monthKey === 'unknown') return 'Undated';
  const [year, month] = monthKey.split('-');
  const monthName = MONTH_NAMES[Number(month) - 1];
  return monthName ? `${monthName} ${year}` : 'Undated';
}

/** Date-only prefix used for stable newest-first sorting; invalid dates go last. */
export function calendarDatePart(value: string | null | undefined): string {
  const datePart = value?.slice(0, 10) ?? '';
  return /^\d{4}-\d{2}-\d{2}$/.test(datePart) ? datePart : '';
}

/** Sorts newest-first while preserving the incoming order for equal dates. */
export function sortRowsByDateDesc<T>(
  items: readonly T[],
  getDate: (item: T) => string | null | undefined,
): T[] {
  return items
    .map((item, index) => ({ item, index, date: calendarDatePart(getDate(item)) }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.index - b.index)
    .map((entry) => entry.item);
}

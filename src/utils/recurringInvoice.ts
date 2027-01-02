import type { RecurringStatus } from '../types/recurringInvoice';

export const RECURRING_INTERVAL_OPTIONS = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
] as const;

export const RECURRING_STATUS_LABELS: Record<RecurringStatus, string> = {
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export function isoDateOnly(value: string | null | undefined): string {
  if (!value) return '';
  return value.slice(0, 10);
}

export function formatDateOnly(value: string | null | undefined): string {
  const dateOnly = isoDateOnly(value);
  if (!dateOnly) return '—';
  const date = new Date(`${dateOnly}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateOnly;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function daysBetweenIsoDates(start: string | null | undefined, end: string | null | undefined): number {
  const from = isoDateOnly(start);
  const to = isoDateOnly(end);
  if (!from || !to) return 30;
  const startMs = Date.parse(`${from}T00:00:00Z`);
  const endMs = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return 30;
  const days = Math.round((endMs - startMs) / 86_400_000);
  return days >= 0 && days <= 365 ? days : 30;
}

import { describe, expect, it } from 'vitest';
import { daysBetweenIsoDates, formatDateOnly, isoDateOnly } from './recurringInvoice';

describe('recurring invoice web helpers', () => {
  it('normalizes API dates to YYYY-MM-DD', () => {
    expect(isoDateOnly('2026-10-15T00:00:00.000Z')).toBe('2026-10-15');
    expect(isoDateOnly(null)).toBe('');
    expect(formatDateOnly('2026-10-15T00:00:00.000Z')).toContain('2026');
  });

  it('computes dueInDays from invoice dates with a 30-day fallback', () => {
    expect(daysBetweenIsoDates('2026-09-01', '2026-09-15')).toBe(14);
    expect(daysBetweenIsoDates('2026-09-15', '2026-09-01')).toBe(30);
    expect(daysBetweenIsoDates(null, '2026-09-15')).toBe(30);
  });
});

import { describe, expect, it } from 'vitest';
import {
  calendarDatePart,
  formatMonthLabel,
  monthKeyFromDate,
  sortRowsByDateDesc,
} from './monthGroups';

describe('month helpers', () => {
  it('derives month keys and labels from date-only strings and timestamps', () => {
    expect(monthKeyFromDate('2026-09-08T00:00:00.000Z')).toBe('2026-09');
    expect(monthKeyFromDate('2026-12-01')).toBe('2026-12');
    expect(monthKeyFromDate('')).toBe('unknown');
    expect(monthKeyFromDate('not-a-date')).toBe('unknown');
    expect(monthKeyFromDate('2026-13-01')).toBe('unknown');
    expect(formatMonthLabel('2026-09')).toBe('September 2026');
    expect(formatMonthLabel('unknown')).toBe('Undated');
    expect(calendarDatePart('2026-12-21T10:00:00.000Z')).toBe('2026-12-21');
    expect(calendarDatePart('bad')).toBe('');
  });

  it('sorts newest month first and preserves order for equal dates', () => {
    const rows = sortRowsByDateDesc(
      [
        { id: 1, date: '2026-09-08' },
        { id: 2, date: '2026-12-02' },
        { id: 3, date: '2026-12-10' },
        { id: 4, date: '2026-12-10' },
        { id: 5, date: '' },
      ],
      (item) => item.date,
    );
    expect(rows.map((row) => row.id)).toEqual([3, 4, 2, 1, 5]);
  });
});

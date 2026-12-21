import { describe, expect, it } from 'vitest';
import type { Expense } from '@/types/expense';
import {
  buildMonthlyExpenseSummaries,
  expenseMonthLabel,
  summarizeExpenses,
} from './expenseSummary';

function expense(overrides: Partial<Expense>): Expense {
  return {
    business_id: 62,
    date: '2026-12-01',
    amount: 100,
    category: 'office',
    currency: 'ZAR',
    ...overrides,
  };
}

describe('expenseSummary', () => {
  const expenses: Expense[] = [
    expense({ date: '2026-12-02', amount: 150, category: 'fuel', invoice_path: 'expenses/62/inv-1.pdf' }),
    expense({ date: '2026-12-10', amount: 50, category: 'meals' }),
    expense({ date: '2026-11-15', amount: 300, category: 'travel', invoice_path: 'expenses/62/inv-2.pdf' }),
    expense({ date: '2026-09-01', amount: 100, category: 'fuel' }),
  ];

  it('labels month keys consistently', () => {
    expect(expenseMonthLabel('2026-12')).toBe('December 2026');
    expect(expenseMonthLabel('2026-09')).toBe('September 2026');
  });

  it('builds monthly totals, category subtotals and invoice counts newest first', () => {
    const rows = buildMonthlyExpenseSummaries(expenses);
    expect(rows.map((row) => row.monthKey)).toEqual(['2026-12', '2026-11', '2026-09']);
    expect(rows[0]).toMatchObject({
      monthLabel: 'December 2026',
      count: 2,
      withInvoiceCount: 1,
      total: 200,
    });
    expect(rows[0].byCategory.fuel).toBe(150);
    expect(rows[0].byCategory.meals).toBe(50);
    expect(rows[1]).toMatchObject({ count: 1, total: 300, currency: 'ZAR' });
    expect(rows[2].byCategory.fuel).toBe(100);
  });

  it('separates currencies and ignores invalid dates', () => {
    const rows = buildMonthlyExpenseSummaries([
      expense({ date: '2026-12-02', amount: 100, currency: 'ZAR' }),
      expense({ date: '2026-12-03', amount: 20, currency: 'USD' }),
      expense({ date: 'not-a-date', amount: 999 }),
    ]);
    expect(rows.map((row) => `${row.key}:${row.total}`)).toEqual([
      '2026-12|USD:20',
      '2026-12|ZAR:100',
    ]);
  });

  it('summarises the primary currency for the headline cards', () => {
    const stats = summarizeExpenses(expenses, new Date(2026, 11, 21));
    expect(stats).toMatchObject({
      currency: 'ZAR',
      total: 600,
      count: 4,
      thisMonthTotal: 200,
      thisMonthCount: 2,
      lastMonthTotal: 300,
      monthCount: 3,
      monthlyAverage: 200,
      withInvoiceCount: 2,
    });
  });

  it('returns zeros for an empty list', () => {
    expect(summarizeExpenses([], new Date(2026, 11, 21))).toMatchObject({
      currency: 'ZAR',
      total: 0,
      count: 0,
      thisMonthTotal: 0,
      lastMonthTotal: 0,
      monthCount: 0,
      monthlyAverage: 0,
      withInvoiceCount: 0,
    });
  });
});

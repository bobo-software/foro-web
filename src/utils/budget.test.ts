import { describe, expect, it } from 'vitest';
import {
  budgetPeriodType,
  monthRange,
  monthVarianceTotals,
  previousMonth,
  projectBudgetVariance,
  projectionCutoff,
} from './budget';
import type { BudgetVarianceLine } from '@/types/budget';

function line(overrides: Partial<BudgetVarianceLine>): BudgetVarianceLine {
  return {
    id: 1,
    categoryId: 1,
    name: 'Category',
    kind: 'expense',
    section: 'expense',
    source: 'manual',
    sourceKey: '',
    hasBudget: true,
    budget: 0,
    actual: 0,
    variance: 0,
    variancePct: null,
    favourable: true,
    budgetByMonth: {},
    actualByMonth: {},
    ...overrides,
  };
}

const lines: BudgetVarianceLine[] = [
  line({
    id: 1,
    categoryId: 1,
    name: 'Sales',
    kind: 'income',
    source: 'sales',
    budgetByMonth: { '2026-03': 1000, '2026-04': 2000 },
    actualByMonth: { '2026-03': 1200, '2026-04': 1500 },
  }),
  line({
    id: 2,
    categoryId: 2,
    name: 'Fuel',
    kind: 'expense',
    source: 'expense_category',
    sourceKey: 'fuel',
    budgetByMonth: { '2026-03': 100, '2026-04': 150 },
    actualByMonth: { '2026-03': 80, '2026-04': 200 },
  }),
];

describe('budgetPeriodType', () => {
  it('distinguishes one-month and financial-year budgets', () => {
    expect(budgetPeriodType('2026-03-01', '2026-03-31')).toBe('monthly');
    expect(budgetPeriodType('2026-03-01', '2027-02-28')).toBe('yearly');
  });
});

describe('monthRange', () => {
  it('returns the first and last day of the month', () => {
    expect(monthRange('2026-02')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(monthRange('2024-02')).toEqual({ start: '2024-02-01', end: '2024-02-29' });
    expect(monthRange('2026-04')).toEqual({ start: '2026-04-01', end: '2026-04-30' });
  });
});

describe('monthVarianceTotals', () => {
  it('sums the selected month by income and expense', () => {
    const totals = monthVarianceTotals(lines, '2026-03');
    expect(totals.income).toMatchObject({ budget: 1000, actual: 1200, variance: 200, favourable: true });
    expect(totals.expense).toMatchObject({ budget: 100, actual: 80, variance: -20, favourable: true });
    expect(totals.net).toMatchObject({ budget: 900, actual: 1120, variance: 220, favourable: true });
  });
});

describe('previousMonth / projectionCutoff', () => {
  it('rolls back across a year boundary', () => {
    expect(previousMonth('2026-01')).toBe('2025-12');
    expect(previousMonth('2026-03')).toBe('2026-02');
  });

  it('uses budget for the current and future months', () => {
    expect(projectionCutoff(['2026-03', '2026-04'], '2026-02-15')).toBe('');
    expect(projectionCutoff(['2026-03', '2026-04'], '2026-03-15')).toBe('');
    expect(projectionCutoff(['2026-03', '2026-04'], '2026-04-15')).toBe('2026-03');
    expect(projectionCutoff(['2026-03', '2026-04'], '2026-05-01')).toBe('2026-04');
  });

  it('treats a single current month as budgeted', () => {
    expect(projectionCutoff(['2026-03'], '2026-03-15')).toBe('');
    expect(projectionCutoff(['2026-03'], '2026-04-01')).toBe('2026-03');
  });
});

describe('projectBudgetVariance', () => {  it('uses actuals to date plus budget for remaining months', () => {
    const projection = projectBudgetVariance(lines, '2026-03');
    expect(projection.income).toEqual({ actualToDate: 1200, remainingBudget: 2000, projected: 3200 });
    expect(projection.expense).toEqual({ actualToDate: 80, remainingBudget: 150, projected: 230 });
    expect(projection.net).toEqual({ actualToDate: 1120, remainingBudget: 1850, projected: 2970 });
  });

  it('uses all actuals when the cutoff is the final month', () => {
    const projection = projectBudgetVariance(lines, '2026-04');
    expect(projection.income).toEqual({ actualToDate: 2700, remainingBudget: 0, projected: 2700 });
    expect(projection.expense).toEqual({ actualToDate: 280, remainingBudget: 0, projected: 280 });
  });

  it('treats a cutoff before the period as all remaining budget', () => {
    const projection = projectBudgetVariance(lines, '');
    expect(projection.income).toEqual({ actualToDate: 0, remainingBudget: 3000, projected: 3000 });
    expect(projection.expense).toEqual({ actualToDate: 0, remainingBudget: 250, projected: 250 });
  });
});

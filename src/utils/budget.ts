import type {
  BudgetCategory,
  BudgetCategorySource,
  BudgetStatus,
  BudgetVarianceLine,
  VarianceTotals,
} from '@/types/budget';

export type BudgetPeriodType = 'monthly' | 'yearly';

/** Every `YYYY-MM` month touched by an inclusive date range. */
export function monthsBetween(periodStart: string, periodEnd: string): string[] {
  const startMonth = periodStart.slice(0, 7);
  const endMonth = periodEnd.slice(0, 7);
  const [startYear, startMonthNumber] = startMonth.split('-').map(Number);
  const [endYear, endMonthNumber] = endMonth.split('-').map(Number);
  const months: string[] = [];
  let year = startYear;
  let month = startMonthNumber;
  while (year < endYear || (year === endYear && month <= endMonthNumber)) {
    months.push(`${year}-${String(month).padStart(2, '0')}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return months;
}

/** A one-calendar-month budget is stored with start/end inside the same month. */
export function budgetPeriodType(periodStart: string, periodEnd: string): BudgetPeriodType {
  return periodStart.slice(0, 7) === periodEnd.slice(0, 7) ? 'monthly' : 'yearly';
}

/** First and last calendar day for a `YYYY-MM` month. */
export function monthRange(month: string): { start: string; end: string } {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    start: `${month}-01`,
    end: `${month}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function currentMonthIso(): string {
  return new Date().toISOString().slice(0, 7);
}

export function previousMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  if (monthNumber <= 1) return `${year - 1}-12`;
  return `${year}-${String(monthNumber - 1).padStart(2, '0')}`;
}

/**
 * Cutoff for projections: actuals through the previous month, then budget for
 * the current and remaining months. The current month is still in progress, so
 * it should contribute its plan rather than a zero/partial actual at month start.
 */
export function projectionCutoff(months: string[], today = currentMonthIso()): string {
  if (months.length === 0) return '';
  const todayMonth = today.slice(0, 7);
  const first = months[0];
  const last = months[months.length - 1];
  if (todayMonth <= first) return '';
  if (todayMonth > last) return last;
  return previousMonth(todayMonth);
}

export interface BudgetProjectionTotals {
  actualToDate: number;
  remainingBudget: number;
  projected: number;
}

export interface BudgetProjection {
  income: BudgetProjectionTotals;
  expense: BudgetProjectionTotals;
  net: BudgetProjectionTotals;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function projectLine(line: BudgetVarianceLine, throughMonth: string): BudgetProjectionTotals {
  let actualToDate = 0;
  let remainingBudget = 0;
  for (const [month, actual] of Object.entries(line.actualByMonth)) {
    if (month <= throughMonth) actualToDate += actual;
  }
  for (const [month, budget] of Object.entries(line.budgetByMonth)) {
    if (month > throughMonth) remainingBudget += budget;
  }
  return {
    actualToDate: round2(actualToDate),
    remainingBudget: round2(remainingBudget),
    projected: round2(actualToDate + remainingBudget),
  };
}

/**
 * Full-period projection from the monthly variance rows: actuals up to
 * `throughMonth` plus the budget for every month after it.
 */
export function projectBudgetVariance(
  lines: BudgetVarianceLine[],
  throughMonth: string,
): BudgetProjection {
  const incomeLines = lines.filter((line) => line.kind === 'income');
  const expenseLines = lines.filter((line) => line.kind !== 'income');

  const totals = (rows: BudgetVarianceLine[]): BudgetProjectionTotals => {
    return rows.reduce<BudgetProjectionTotals>(
      (total, line) => {
        const projected = projectLine(line, throughMonth);
        return {
          actualToDate: round2(total.actualToDate + projected.actualToDate),
          remainingBudget: round2(total.remainingBudget + projected.remainingBudget),
          projected: round2(total.projected + projected.projected),
        };
      },
      { actualToDate: 0, remainingBudget: 0, projected: 0 },
    );
  };

  const income = totals(incomeLines);
  const expense = totals(expenseLines);
  const net: BudgetProjectionTotals = {
    actualToDate: round2(income.actualToDate - expense.actualToDate),
    remainingBudget: round2(income.remainingBudget - expense.remainingBudget),
    projected: round2(income.projected - expense.projected),
  };

  return { income, expense, net };
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  return `${MONTH_NAMES[Math.max(0, Math.min(11, monthNumber - 1))]} ${year}`;
}

export function shortMonthLabel(month: string): string {
  const [, monthNumber] = month.split('-').map(Number);
  return MONTH_NAMES[Math.max(0, Math.min(11, monthNumber - 1))];
}

export function formatPercent(value: number | null, digits = 0): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}

export function varianceTone(favourable: boolean, variance: number): string {
  if (variance === 0) return 'text-slate-600 dark:text-slate-300';
  return favourable ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400';
}

export function monthVarianceTotals(
  lines: BudgetVarianceLine[],
  month: string,
): { income: VarianceTotals; expense: VarianceTotals; net: VarianceTotals } {
  const totalsFor = (
    rows: BudgetVarianceLine[],
    kind: 'income' | 'expense',
  ): VarianceTotals => {
    const budget = round2(rows.reduce((total, line) => total + (line.budgetByMonth[month] ?? 0), 0));
    const actual = round2(rows.reduce((total, line) => total + (line.actualByMonth[month] ?? 0), 0));
    const variance = round2(actual - budget);
    return {
      budget,
      actual,
      variance,
      variancePct: budget === 0 ? null : variance / budget,
      favourable: kind === 'income' ? actual >= budget : actual <= budget,
    };
  };

  const income = totalsFor(lines.filter((line) => line.kind === 'income'), 'income');
  const expense = totalsFor(lines.filter((line) => line.kind !== 'income'), 'expense');
  const netBudget = round2(income.budget - expense.budget);
  const netActual = round2(income.actual - expense.actual);
  const netVariance = round2(netActual - netBudget);
  const net: VarianceTotals = {
    budget: netBudget,
    actual: netActual,
    variance: netVariance,
    variancePct: netBudget === 0 ? null : netVariance / netBudget,
    favourable: netActual >= netBudget,
  };

  return { income, expense, net };
}

export const BUDGET_STATUS_LABELS: Record<BudgetStatus, string> = {
  draft: 'Draft',
  active: 'Active',
  closed: 'Closed',
  archived: 'Archived',
};

export const SOURCE_LABELS: Record<BudgetCategorySource, string> = {
  sales: 'Sales invoices',
  bills: 'Supplier bills',
  expense_category: 'Cash/card expenses',
  payroll: 'Payroll',
  tax: 'Tax (no actuals yet)',
  manual: 'Manual only',
};

export function categorySourceLabel(category: Pick<BudgetCategory, 'source' | 'sourceKey'>): string {
  if (category.source === 'expense_category') {
    const key = category.sourceKey || 'other';
    return `Cash/card: ${key.charAt(0).toUpperCase()}${key.slice(1)}`;
  }
  return SOURCE_LABELS[category.source] ?? category.source;
}

export function statusBadgeClass(status: BudgetStatus): string {
  switch (status) {
    case 'active':
      return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300';
    case 'closed':
      return 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
    case 'archived':
      return 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400';
    default:
      return 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300';
  }
}

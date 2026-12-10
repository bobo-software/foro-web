import type { BudgetCategory, BudgetCategorySource, BudgetStatus } from '@/types/budget';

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

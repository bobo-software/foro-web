import type { Expense, ExpenseCategory } from '@/types/expense';
import { EXPENSE_CATEGORIES } from '@/types/expense';
import { toCalendarDate } from '@/utils/recurrence';

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function expenseCurrency(expense: Expense): string {
  return (expense.currency || 'ZAR').trim().toUpperCase() || 'ZAR';
}

export function expenseMonthKey(dateValue: string | null | undefined): string | null {
  const date = toCalendarDate(dateValue ?? undefined);
  return date ? date.slice(0, 7) : null;
}

function monthKeyForDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function expenseMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return monthKey;
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function emptyCategoryTotals(): Record<ExpenseCategory, number> {
  return Object.fromEntries(EXPENSE_CATEGORIES.map((category) => [category, 0])) as Record<
    ExpenseCategory,
    number
  >;
}

export interface MonthlyExpenseSummary {
  /** Stable row key (`YYYY-MM|currency`). */
  key: string;
  monthKey: string;
  monthLabel: string;
  currency: string;
  count: number;
  withInvoiceCount: number;
  byCategory: Record<ExpenseCategory, number>;
  total: number;
}

/** Groups expenses by calendar month (newest first), with category subtotals per currency. */
export function buildMonthlyExpenseSummaries(expenses: readonly Expense[]): MonthlyExpenseSummary[] {
  const rows = new Map<string, MonthlyExpenseSummary>();
  for (const expense of expenses) {
    const monthKey = expenseMonthKey(expense.date);
    if (!monthKey) continue;
    const currency = expenseCurrency(expense);
    const key = `${monthKey}|${currency}`;
    let row = rows.get(key);
    if (!row) {
      row = {
        key,
        monthKey,
        monthLabel: expenseMonthLabel(monthKey),
        currency,
        count: 0,
        withInvoiceCount: 0,
        byCategory: emptyCategoryTotals(),
        total: 0,
      };
      rows.set(key, row);
    }
    const amount = Number(expense.amount) || 0;
    row.count += 1;
    if (expense.invoice_path) row.withInvoiceCount += 1;
    row.byCategory[expense.category] = round2((row.byCategory[expense.category] ?? 0) + amount);
    row.total = round2(row.total + amount);
  }
  return Array.from(rows.values()).sort(
    (a, b) => b.monthKey.localeCompare(a.monthKey) || a.currency.localeCompare(b.currency),
  );
}

export interface ExpenseSummaryStats {
  currency: string;
  total: number;
  count: number;
  thisMonthTotal: number;
  thisMonthCount: number;
  lastMonthTotal: number;
  monthCount: number;
  monthlyAverage: number;
  withInvoiceCount: number;
}

/** Headline stats for the primary currency in the expense list. */
export function summarizeExpenses(
  expenses: readonly Expense[],
  now: Date = new Date(),
): ExpenseSummaryStats {
  const currencies = new Set(expenses.map(expenseCurrency));
  const currency = currencies.has('ZAR') || currencies.size === 0 ? 'ZAR' : Array.from(currencies).sort()[0];
  const rows = expenses.filter((expense) => expenseCurrency(expense) === currency);
  const thisMonth = monthKeyForDate(now);
  const lastMonth = monthKeyForDate(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const months = new Set<string>();
  let total = 0;
  let thisMonthTotal = 0;
  let lastMonthTotal = 0;
  let thisMonthCount = 0;
  let withInvoiceCount = 0;
  for (const expense of rows) {
    const amount = Number(expense.amount) || 0;
    const monthKey = expenseMonthKey(expense.date);
    total += amount;
    if (monthKey) months.add(monthKey);
    if (monthKey === thisMonth) {
      thisMonthTotal += amount;
      thisMonthCount += 1;
    }
    if (monthKey === lastMonth) lastMonthTotal += amount;
    if (expense.invoice_path) withInvoiceCount += 1;
  }
  const monthCount = months.size;
  return {
    currency,
    total: round2(total),
    count: rows.length,
    thisMonthTotal: round2(thisMonthTotal),
    thisMonthCount,
    lastMonthTotal: round2(lastMonthTotal),
    monthCount,
    monthlyAverage: monthCount > 0 ? round2(total / monthCount) : 0,
    withInvoiceCount,
  };
}

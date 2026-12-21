import { useMemo, useState } from 'react';
import type { Payment } from '@/types/payment';
import { PAYMENT_METHODS } from '@/types/payment';
import type { BillPayment } from '@/types/purchase';
import type { Expense } from '@/types/expense';
import { EXPENSE_CATEGORY_OPTIONS } from '@/types/expense';
import { formatCurrency } from '@/utils/currency';
import { toCalendarDate } from '@/utils/recurrence';

const MONTHS_BACK = 6;

const BAR_COLORS = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-sky-500',
  'bg-rose-500',
  'bg-violet-500',
  'bg-teal-500',
];

function monthKeyOf(dateString: string | undefined | null): string | null {
  if (!dateString) return null;
  const date = toCalendarDate(dateString);
  return date ? date.slice(0, 7) : null;
}

function paymentMethodLabel(value: string | undefined) {
  if (!value) return 'Other';
  return PAYMENT_METHODS.find((item) => item.value === value)?.label ?? value;
}

function expenseCategoryLabel(value: string) {
  return EXPENSE_CATEGORY_OPTIONS.find((item) => item.value === value)?.label ?? value;
}

interface FinanceAnalyticsProps {
  payments: Payment[];
  billPayments: BillPayment[];
  expenses: Expense[];
  loading: boolean;
  variant?: 'all' | 'income' | 'expenses';
}

type BreakdownEntry = { label: string; value: number };

function BreakdownBars({
  entries,
  total,
  currency,
}: {
  entries: BreakdownEntry[];
  total: number;
  currency: string;
}) {
  if (entries.length === 0 || total <= 0) {
    return (
      <p className="text-xs text-slate-400 dark:text-slate-500">No activity recorded in the last 6 months.</p>
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry, index) => {
        const pct = total > 0 ? (entry.value / total) * 100 : 0;
        return (
          <div key={entry.label}>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-slate-600 dark:text-slate-300">{entry.label}</span>
              <span className="shrink-0 font-medium tabular-nums text-slate-800 dark:text-slate-100">
                {formatCurrency(entry.value, currency)}
                <span className="ml-1.5 font-normal text-slate-400 dark:text-slate-500">
                  {pct.toFixed(pct >= 10 ? 0 : 1)}%
                </span>
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
              <div
                className={`h-full rounded-full ${BAR_COLORS[index % BAR_COLORS.length]}`}
                style={{ width: `${Math.max(pct, 2)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function FinanceAnalytics({
  payments,
  billPayments,
  expenses,
  loading,
  variant = 'all',
}: FinanceAnalyticsProps) {
  const [currencyChoice, setCurrencyChoice] = useState('');

  const monthRange = useMemo(() => {
    const now = new Date();
    return Array.from({ length: MONTHS_BACK }, (_, index) => {
      const offset = MONTHS_BACK - 1 - index;
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      return {
        key,
        label: date.toLocaleDateString('en-GB', { month: 'short' }),
        fullLabel: date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
      };
    });
  }, []);

  const availableCurrencies = useMemo(() => {
    const set = new Set<string>();
    for (const payment of payments) set.add(payment.currency || 'ZAR');
    for (const payment of billPayments) set.add(payment.currency || 'ZAR');
    for (const expense of expenses) set.add(expense.currency || 'ZAR');
    return Array.from(set).sort((a, b) => (a === 'ZAR' ? -1 : b === 'ZAR' ? 1 : a.localeCompare(b)));
  }, [payments, billPayments, expenses]);

  const activeCurrency =
    currencyChoice && availableCurrencies.includes(currencyChoice)
      ? currencyChoice
      : availableCurrencies.includes('ZAR')
        ? 'ZAR'
        : availableCurrencies[0] || 'ZAR';

  const analytics = useMemo(() => {
    const bucket = new Map<string, { income: number; outgoing: number }>();
    for (const month of monthRange) bucket.set(month.key, { income: 0, outgoing: 0 });

    const methodTotals = new Map<string, number>();
    for (const payment of payments) {
      if ((payment.currency || 'ZAR') !== activeCurrency) continue;
      const key = monthKeyOf(payment.date);
      const entry = key ? bucket.get(key) : undefined;
      if (!entry) continue;
      const amount = Number(payment.amount) || 0;
      entry.income += amount;
      const method = paymentMethodLabel(payment.payment_method);
      methodTotals.set(method, (methodTotals.get(method) ?? 0) + amount);
    }

    const outgoingTotals = new Map<string, number>();
    let supplierBillsTotal = 0;
    for (const payment of billPayments) {
      if ((payment.currency || 'ZAR') !== activeCurrency) continue;
      const key = monthKeyOf(payment.date);
      const entry = key ? bucket.get(key) : undefined;
      if (!entry) continue;
      const amount = Number(payment.amount) || 0;
      entry.outgoing += amount;
      supplierBillsTotal += amount;
    }
    if (supplierBillsTotal > 0) outgoingTotals.set('Supplier bills', supplierBillsTotal);

    for (const expense of expenses) {
      if ((expense.currency || 'ZAR') !== activeCurrency) continue;
      const key = monthKeyOf(expense.date);
      const entry = key ? bucket.get(key) : undefined;
      if (!entry) continue;
      const amount = Number(expense.amount) || 0;
      entry.outgoing += amount;
      const category = expenseCategoryLabel(expense.category);
      outgoingTotals.set(category, (outgoingTotals.get(category) ?? 0) + amount);
    }

    const series = monthRange.map((month) => ({
      ...month,
      ...(bucket.get(month.key) ?? { income: 0, outgoing: 0 }),
    }));
    const totalIncome = series.reduce((sum, month) => sum + month.income, 0);
    const totalOutgoing = series.reduce((sum, month) => sum + month.outgoing, 0);
    const currentMonth = series[series.length - 1];
    const previousMonth = series[series.length - 2];
    const monthChange =
      previousMonth && previousMonth.income > 0
        ? ((currentMonth.income - previousMonth.income) / previousMonth.income) * 100
        : currentMonth && currentMonth.income > 0
          ? 100
          : null;
    const expenseRatio = totalIncome > 0 ? (totalOutgoing / totalIncome) * 100 : null;

    const methodEntries = Array.from(methodTotals.entries())
      .map(([label, value]) => ({ label, value }))
      .filter((entry) => entry.value > 0)
      .sort((a, b) => b.value - a.value);
    const outgoingEntries = Array.from(outgoingTotals.entries())
      .map(([label, value]) => ({ label, value }))
      .filter((entry) => entry.value > 0)
      .sort((a, b) => b.value - a.value);

    return {
      series,
      totalIncome,
      totalOutgoing,
      net: totalIncome - totalOutgoing,
      currentMonth,
      previousMonth,
      monthChange,
      averageOutgoing: totalOutgoing / MONTHS_BACK,
      expenseRatio,
      methodEntries,
      outgoingEntries,
    };
  }, [monthRange, payments, billPayments, expenses, activeCurrency]);

  const maxMonthly = Math.max(
    1,
    ...analytics.series.flatMap((month) =>
      variant === 'income'
        ? [month.income]
        : variant === 'expenses'
          ? [month.outgoing]
          : [month.income, month.outgoing],
    ),
  );
  const hasCashflowActivity =
    variant === 'income'
      ? analytics.totalIncome > 0
      : variant === 'expenses'
        ? analytics.totalOutgoing > 0
        : analytics.totalIncome > 0 || analytics.totalOutgoing > 0;
  const barHeight = (value: number) => (value > 0 ? Math.max(4, (value / maxMonthly) * 100) : 0);

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
        Loading analytics…
      </div>
    );
  }

  const changeCopy =
    analytics.monthChange == null
      ? 'No income recorded yet'
      : `${analytics.monthChange >= 0 ? '▲' : '▼'} ${Math.abs(analytics.monthChange).toFixed(0)}% vs last month`;
  const changeClass =
    analytics.monthChange == null
      ? 'text-slate-400 dark:text-slate-500'
      : analytics.monthChange >= 0
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-red-600 dark:text-red-400';

  return (
    <div className="space-y-3">
      {/* Key analytics */}
      {variant === 'all' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Net cash flow (6 months)</p>
            <p
              className={`mt-1 text-lg font-semibold tabular-nums ${
                analytics.net > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : analytics.net < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              {formatCurrency(analytics.net, activeCurrency)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">Income minus supplier bills & expenses</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Income this month</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
              {formatCurrency(analytics.currentMonth?.income ?? 0, activeCurrency)}
            </p>
            <p className={`mt-0.5 text-[11px] font-medium ${changeClass}`}>{changeCopy}</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Average monthly spend</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
              {formatCurrency(analytics.averageOutgoing, activeCurrency)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">Supplier bills & expenses, last 6 months</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Expenses vs income</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
              {analytics.expenseRatio == null ? '—' : `${analytics.expenseRatio.toFixed(0)}%`}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
              {analytics.expenseRatio == null
                ? 'Add income and expenses to compare'
                : analytics.expenseRatio <= 100
                  ? 'Spending is within income'
                  : 'Spending is above income'}
            </p>
          </div>
        </div>

      )}

      {/* Monthly cash flow chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {variant === 'income' ? 'Income' : variant === 'expenses' ? 'Spending' : 'Cash flow'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {variant === 'income'
                ? 'Customer payments received · last 6 months'
                : variant === 'expenses'
                  ? 'Supplier bills and expenses · last 6 months'
                  : 'Customer payments in vs supplier bills and expenses out · last 6 months'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              {variant !== 'expenses' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-emerald-500" /> Income
                </span>
              )}
              {variant !== 'income' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-sm bg-rose-500" /> Expenses
                </span>
              )}
            </div>
            {availableCurrencies.length > 1 ? (
              <select
                value={activeCurrency}
                onChange={(e) => setCurrencyChoice(e.target.value)}
                aria-label="Analytics currency"
                className="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                {availableCurrencies.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </select>
            ) : (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                {activeCurrency}
              </span>
            )}
          </div>
        </div>

        {hasCashflowActivity ? (
          <div className="relative mt-5">
            <div className="pointer-events-none absolute inset-x-0 top-0 flex h-36 flex-col justify-between">
              {[0, 1, 2, 3].map((line) => (
                <div key={line} className="border-t border-slate-100 dark:border-slate-700/60" />
              ))}
            </div>
            <div className="relative flex items-end gap-2 sm:gap-4">
              {analytics.series.map((month) => (
                <div key={month.key} className="flex min-w-0 flex-1 flex-col items-center">
                  <div
                    className="flex h-36 w-full items-end justify-center gap-1.5"
                    title={
                      variant === 'income'
                        ? `${month.fullLabel} — Income ${formatCurrency(month.income, activeCurrency)}`
                        : variant === 'expenses'
                          ? `${month.fullLabel} — Spending ${formatCurrency(month.outgoing, activeCurrency)}`
                          : `${month.fullLabel} — Income ${formatCurrency(
                              month.income,
                              activeCurrency,
                            )}, Expenses ${formatCurrency(month.outgoing, activeCurrency)}`
                    }
                  >
                    {variant !== 'expenses' && (
                      <div
                        className="w-2.5 max-w-[18px] rounded-t bg-emerald-500 transition-colors hover:bg-emerald-400 sm:w-3.5 dark:bg-emerald-400 dark:hover:bg-emerald-300"
                        style={{ height: `${barHeight(month.income)}%` }}
                      />
                    )}
                    {variant !== 'income' && (
                      <div
                        className="w-2.5 max-w-[18px] rounded-t bg-rose-500 transition-colors hover:bg-rose-400 sm:w-3.5 dark:bg-rose-400 dark:hover:bg-rose-300"
                        style={{ height: `${barHeight(month.outgoing)}%` }}
                      />
                    )}
                  </div>
                  <span className="mt-1.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {month.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-4 flex h-36 items-center justify-center text-xs text-slate-400 dark:text-slate-500">
            {variant === 'income'
              ? 'No income activity in the last 6 months.'
              : variant === 'expenses'
                ? 'No spending activity in the last 6 months.'
                : 'No cash flow activity in the last 6 months.'}
          </div>
        )}
      </div>

      {/* Breakdown charts */}
      <div className={`grid grid-cols-1 gap-3 ${variant === 'all' ? 'lg:grid-cols-2' : ''}`}>
        {variant !== 'expenses' && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Income by payment method</h2>
            <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
              Customer payments received · last 6 months
            </p>
            <BreakdownBars
              entries={analytics.methodEntries}
              total={analytics.totalIncome}
              currency={activeCurrency}
            />
          </div>
        )}
        {variant !== 'income' && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Outgoing breakdown</h2>
            <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
              Supplier bill payments and expenses · last 6 months
            </p>
            <BreakdownBars
              entries={analytics.outgoingEntries}
              total={analytics.totalOutgoing}
              currency={activeCurrency}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default FinanceAnalytics;

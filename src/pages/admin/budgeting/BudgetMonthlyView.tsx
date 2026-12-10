import { useMemo } from 'react';
import { BudgetTotalsCard } from '@/components/elements/BudgetTotalsCard';
import { BudgetMonthlySpendBars } from '@/components/elements/BudgetMonthlySpendBars';
import { formatCurrency } from '@/utils/currency';
import {
  formatPercent,
  monthLabel,
  monthVarianceTotals,
  projectBudgetVariance,
  projectionCutoff,
  varianceTone,
} from '@/utils/budget';
import type { BudgetVariance } from '@/types/budget';

interface BudgetMonthlyViewProps {
  variance: BudgetVariance;
  currency: string;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  isMonthlyBudget: boolean;
}

export function BudgetMonthlyView({
  variance,
  currency,
  selectedMonth,
  onMonthChange,
  isMonthlyBudget,
}: BudgetMonthlyViewProps) {
  const month = variance.months.includes(selectedMonth)
    ? selectedMonth
    : variance.months[0] ?? '';

  const totals = useMemo(() => monthVarianceTotals(variance.lines, month), [variance.lines, month]);

  const projection = useMemo(() => {
    return projectBudgetVariance(variance.lines, projectionCutoff(variance.months));
  }, [variance.lines, variance.months]);

  const sortedLines = useMemo(
    () =>
      [...variance.lines].sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === 'income' ? -1 : 1;
        return a.name.localeCompare(b.name);
      }),
    [variance.lines],
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
        <span className="text-slate-500 dark:text-slate-400">
          Monthly budget · budget vs actual for the selected month
        </span>
        <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          Month
          <select
            value={month}
            onChange={(event) => onMonthChange(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
          >
            {variance.months.map((item) => (
              <option key={item} value={item}>
                {monthLabel(item)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <BudgetTotalsCard title="Income" totals={totals.income} currency={currency} subtitle={monthLabel(month)} />
        <BudgetTotalsCard title="Expenses" totals={totals.expense} currency={currency} subtitle={monthLabel(month)} />
        <BudgetTotalsCard title="Net" totals={totals.net} currency={currency} subtitle={monthLabel(month)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {isMonthlyBudget ? 'Projected month' : 'Projected full year'}
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Actual year-to-date plus the budget for the remaining months.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-slate-500 dark:text-slate-400">
                <th className="px-2 py-1.5 text-left font-medium">Metric</th>
                <th className="px-2 py-1.5 text-right font-medium">Projected</th>
                <th className="px-2 py-1.5 text-right font-medium">Actual to date</th>
                <th className="px-2 py-1.5 text-right font-medium">Remaining budget</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Income', projection.income],
                  ['Expenses', projection.expense],
                  ['Net', projection.net],
                ] as const
              ).map(([label, value]) => (
                <tr key={label} className="border-t border-slate-100 dark:border-slate-700/60">
                  <td className="px-2 py-1.5 font-medium text-slate-700 dark:text-slate-200">{label}</td>
                  <td className="px-2 py-1.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(value.projected, currency)}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(value.actualToDate, currency)}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(value.remainingBudget, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <th className="px-3 py-2 text-left font-medium">Category</th>
              <th className="px-3 py-2 text-right font-medium">Budget</th>
              <th className="px-3 py-2 text-right font-medium">Actual</th>
              <th className="px-3 py-2 text-right font-medium">Variance</th>
              <th className="px-3 py-2 text-right font-medium">%</th>
              <th className="px-3 py-2 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {sortedLines.map((line) => {
              const budget = line.budgetByMonth[month] ?? 0;
              const actual = line.actualByMonth[month] ?? 0;
              const variance = actual - budget;
              const variancePct = budget === 0 ? null : variance / budget;
              const favourable = line.kind === 'income' ? actual >= budget : actual <= budget;
              return (
                <tr key={line.id} className="border-t border-slate-100 dark:border-slate-700/60">
                  <td className="px-3 py-1.5">
                    <div className="font-medium text-slate-800 dark:text-slate-100">{line.name}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {line.kind === 'income' ? 'Income' : 'Expense'}
                    </div>
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(budget, currency)}
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-slate-700 dark:text-slate-200">
                    {formatCurrency(actual, currency)}
                  </td>
                  <td className={`px-3 py-1.5 text-right tabular-nums ${varianceTone(favourable, variance)}`}>
                    {variance >= 0 ? '+' : ''}
                    {formatCurrency(variance, currency)}
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                    {formatPercent(variancePct, 1)}
                  </td>
                  <td className="px-3 py-1.5 text-right">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        variance === 0
                          ? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                          : favourable
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                      }`}
                    >
                      {variance === 0 ? 'On plan' : favourable ? 'Favourable' : 'Off plan'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          Monthly spend vs budget
        </h2>
        <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
          Expense actuals against the monthly plan across the full period.
        </p>
        <BudgetMonthlySpendBars variance={variance} currency={currency} />
      </div>
    </div>
  );
}

export default BudgetMonthlyView;

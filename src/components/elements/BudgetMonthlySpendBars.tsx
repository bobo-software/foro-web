import { formatCurrency } from '@/utils/currency';
import { monthLabel } from '@/utils/budget';
import type { BudgetVariance } from '@/types/budget';

export function BudgetMonthlySpendBars({
  variance,
  currency,
}: {
  variance: BudgetVariance;
  currency: string;
}) {
  const max = Math.max(
    1,
    ...variance.monthly.map((month) => Math.max(month.expense.budget, month.expense.actual)),
  );

  return (
    <div className="space-y-2">
      {variance.monthly.map((month) => {
        const budgetWidth = Math.max(0, (month.expense.budget / max) * 100);
        const actualWidth = Math.max(0, (month.expense.actual / max) * 100);
        const actualTone = month.expense.favourable ? 'bg-indigo-500' : 'bg-red-500';
        return (
          <div key={month.month} className="grid grid-cols-[90px_1fr_130px] items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">{monthLabel(month.month)}</span>
            <div className="space-y-1">
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700">
                <div
                  className="h-2 rounded-full bg-slate-300 dark:bg-slate-500"
                  style={{ width: `${budgetWidth}%` }}
                />
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700">
                <div
                  className={`h-2 rounded-full ${actualTone}`}
                  style={{ width: `${actualWidth}%` }}
                />
              </div>
            </div>
            <div className="text-right tabular-nums text-slate-500 dark:text-slate-400">
              <div>{formatCurrency(month.expense.budget, currency)}</div>
              <div className="text-slate-700 dark:text-slate-200">
                {formatCurrency(month.expense.actual, currency)}
              </div>
            </div>
          </div>
        );
      })}
      <p className="text-[11px] text-slate-400 dark:text-slate-500">
        Grey = budgeted spend · coloured = actual spend
      </p>
    </div>
  );
}

export default BudgetMonthlySpendBars;

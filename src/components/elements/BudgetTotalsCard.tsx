import { formatCurrency } from '@/utils/currency';
import { formatPercent, varianceTone } from '@/utils/budget';
import type { VarianceTotals } from '@/types/budget';

interface BudgetTotalsCardProps {
  title: string;
  totals: VarianceTotals;
  currency: string;
  subtitle?: string;
}

export function BudgetTotalsCard({ title, totals, currency, subtitle }: BudgetTotalsCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {title}
      </div>
      <div className="mt-2 text-xl font-semibold text-slate-900 dark:text-slate-100">
        {formatCurrency(totals.actual, currency)}
      </div>
      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Budget {formatCurrency(totals.budget, currency)}
      </div>
      <div className={`mt-1 text-xs font-medium ${varianceTone(totals.favourable, totals.variance)}`}>
        {totals.variance >= 0 ? '+' : ''}
        {formatCurrency(totals.variance, currency)}
        {totals.variancePct != null ? ` · ${formatPercent(totals.variancePct, 1)}` : ''}
      </div>
      {subtitle ? (
        <div className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{subtitle}</div>
      ) : null}
    </div>
  );
}

export default BudgetTotalsCard;

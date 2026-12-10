import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LuCalculator } from 'react-icons/lu';
import AppText from '@/components/text/AppText';
import { useCanManagePayroll } from '@/hooks/useBusinessRole';
import { useSubscriptionLimits } from '@/hooks';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { useBudgetStore } from '@/stores/data/BudgetStore';
import { formatCurrency } from '@/utils/currency';
import { formatPercent } from '@/utils/budget';

/** Owner/admin + Bronze+ dashboard summary: budget utilisation and the worst off-plan category. */
export function DashboardBudgetTile() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const { canManage } = useCanManagePayroll(businessId);
  const { tier } = useSubscriptionLimits();
  const budgets = useBudgetStore((s) => s.budgets);
  const variance = useBudgetStore((s) => s.variance);
  const fetchBudgets = useBudgetStore((s) => s.fetchBudgets);
  const fetchVariance = useBudgetStore((s) => s.fetchVariance);

  const enabled = canManage && tier !== 'free';

  useEffect(() => {
    if (enabled && businessId != null) void fetchBudgets();
  }, [enabled, businessId, fetchBudgets]);

  const latest = budgets[0] ?? null;

  useEffect(() => {
    if (enabled && latest) void fetchVariance(latest.id, { mode: 'ytd' });
  }, [enabled, latest, fetchVariance]);

  if (!enabled) return null;

  const current = latest && variance?.budgetId === latest.id ? variance : null;
  const worst = current
    ? [...current.lines]
        .filter((line) => line.variance !== 0 && !line.favourable)
        .sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance))[0]
    : null;
  const utilisation =
    current && current.expense.budget > 0 ? current.expense.actual / current.expense.budget : null;

  return (
    <Link
      to="/app/budgeting"
      className="block no-underline text-inherit bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700 shadow-sm px-3 py-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-1.5 rounded-md shrink-0 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 [&>svg]:w-4 [&>svg]:h-4">
            <LuCalculator />
          </div>
          <div className="min-w-0">
            <AppText
              variant="label"
              className="text-xs"
              text={current ? `Budget spend · ${latest?.name}` : 'Budgeting'}
            />
            <AppText variant="value" className="text-base leading-tight font-semibold">
              {current
                ? `${formatCurrency(current.expense.actual, current.currency)} of ${formatCurrency(
                    current.expense.budget,
                    current.currency,
                  )}`
                : 'Set up a budget'}
            </AppText>
          </div>
        </div>
        <div className="min-w-0">
          <AppText variant="label" className="text-xs" text="Utilisation" />
          <AppText variant="value" className="text-base leading-tight font-semibold">
            {utilisation == null ? '—' : formatPercent(utilisation, 0)}
          </AppText>
        </div>
        <p className="ml-auto max-w-[260px] text-[11px] text-slate-400 dark:text-slate-500">
          {worst
            ? `${worst.name} is ${formatPercent(Math.abs(worst.variancePct ?? 0), 0)} ${
                worst.variance > 0 ? 'over' : 'under'
              } plan`
            : current
              ? 'No categories off plan · open Budgeting'
              : 'Create a budget to compare plan vs actual'}
        </p>
      </div>
    </Link>
  );
}

export default DashboardBudgetTile;

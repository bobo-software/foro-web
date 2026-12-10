import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { LuPlus, LuTriangleAlert } from 'react-icons/lu';
import { useBudgetStore } from '@/stores/data/BudgetStore';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { formatCurrency } from '@/utils/currency';
import { formatPercent, budgetPeriodType, statusBadgeClass, BUDGET_STATUS_LABELS } from '@/utils/budget';
import type { VarianceTotals } from '@/types/budget';

function SummaryCard({
  title,
  totals,
  currency,
}: {
  title: string;
  totals: VarianceTotals;
  currency: string;
}) {
  const tone =
    totals.variance === 0
      ? 'text-slate-600 dark:text-slate-300'
      : totals.favourable
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-red-600 dark:text-red-400';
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
      <div className={`mt-1 text-xs font-medium ${tone}`}>
        {totals.variance >= 0 ? '+' : ''}
        {formatCurrency(totals.variance, currency)}
        {totals.variancePct != null ? ` · ${formatPercent(totals.variancePct, 1)}` : ''}
      </div>
    </div>
  );
}

export function BudgetOverviewPage() {
  const currentBusiness = useBusinessStore((s) => s.currentBusiness);
  const config = useBudgetStore((s) => s.config);
  const budgets = useBudgetStore((s) => s.budgets);
  const variance = useBudgetStore((s) => s.variance);
  const loading = useBudgetStore((s) => s.loading);
  const loadingVariance = useBudgetStore((s) => s.loadingVariance);
  const fetchConfig = useBudgetStore((s) => s.fetchConfig);
  const fetchBudgets = useBudgetStore((s) => s.fetchBudgets);
  const fetchVariance = useBudgetStore((s) => s.fetchVariance);

  useEffect(() => {
    if (!currentBusiness?.id) return;
    void fetchConfig();
    void fetchBudgets();
  }, [currentBusiness?.id, fetchConfig, fetchBudgets]);

  const latestBudget = budgets[0] ?? null;

  useEffect(() => {
    if (latestBudget) void fetchVariance(latestBudget.id, { mode: 'ytd' });
  }, [latestBudget, fetchVariance]);

  const watchlist = useMemo(() => {
    if (!variance) return [];
    return variance.lines
      .filter((line) => line.variance !== 0 && !line.favourable)
      .sort((a, b) => Math.abs(b.variance) - Math.abs(a.variance))
      .slice(0, 4);
  }, [variance]);

  const currency = latestBudget?.currency ?? config?.defaultCurrency ?? 'ZAR';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {latestBudget ? latestBudget.name : 'Budgeting overview'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {latestBudget
              ? `${latestBudget.periodStart} – ${latestBudget.periodEnd} · ${
                  budgetPeriodType(latestBudget.periodStart, latestBudget.periodEnd) === 'monthly'
                    ? 'monthly budget'
                    : 'yearly budget'
                } · year to date`
              : 'Plan income and costs, then compare against the documents Foro already holds.'}
          </p>
        </div>
        <Link
          to="/app/budgeting/budgets/create"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white no-underline hover:bg-indigo-500"
        >
          <LuPlus className="h-3.5 w-3.5" /> New budget
        </Link>
      </div>

      {loading && budgets.length === 0 ? (
        <div className="text-sm text-slate-500 dark:text-slate-400">Loading budgets…</div>
      ) : !latestBudget ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center dark:border-slate-600 dark:bg-slate-800">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No budgets yet. Create your first financial-year budget to start comparing plan vs actual.
          </p>
        </div>
      ) : (
        <>
          {loadingVariance && !variance ? (
            <div className="text-sm text-slate-500 dark:text-slate-400">Loading budget health…</div>
          ) : variance ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <SummaryCard title="Income" totals={variance.income} currency={currency} />
              <SummaryCard title="Expenses" totals={variance.expense} currency={currency} />
              <SummaryCard title="Net" totals={variance.net} currency={currency} />
            </div>
          ) : null}

          <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr]">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  Budget health
                </h3>
                <Link
                  to={`/app/budgeting/budgets/${latestBudget.id}`}
                  className="text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
                >
                  Open budget
                </Link>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Categories currently off plan, largest variance first.
              </p>
              {watchlist.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                  Nothing off plan for the current year to date.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {watchlist.map((line) => (
                    <li
                      key={line.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-red-100 bg-red-50/60 px-3 py-2 text-xs dark:border-red-900/60 dark:bg-red-950/20"
                    >
                      <div className="flex items-center gap-2">
                        <LuTriangleAlert className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-100">{line.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {line.kind === 'income' ? 'Income' : 'Expense'} · budget{' '}
                            {formatCurrency(line.budget, currency)}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-medium text-red-700 dark:text-red-300">
                          {line.variance >= 0 ? '+' : ''}
                          {formatCurrency(line.variance, currency)}
                        </div>
                        <div className="text-[10px] text-red-600/80 dark:text-red-400/80">
                          {line.actual >= line.budget
                            ? `${formatPercent(line.variancePct, 0)} over`
                            : `${formatPercent(Math.abs(line.variancePct ?? 0), 0)} under`}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">All budgets</h3>
                <Link
                  to="/app/budgeting/budgets"
                  className="text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
                >
                  View all
                </Link>
              </div>
              <ul className="mt-2 space-y-1.5">
                {budgets.slice(0, 5).map((budget) => (
                  <li key={budget.id}>
                    <Link
                      to={`/app/budgeting/budgets/${budget.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs no-underline hover:bg-slate-50 dark:hover:bg-slate-700"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-slate-800 dark:text-slate-100">
                          {budget.name}
                        </span>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          {budget.periodStart} – {budget.periodEnd}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${statusBadgeClass(budget.status)}`}
                      >
                        {BUDGET_STATUS_LABELS[budget.status]}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default BudgetOverviewPage;

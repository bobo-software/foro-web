import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuPlus } from 'react-icons/lu';
import { AppDataTable } from '@/components/elements/AppDataTable';
import { useBudgetStore } from '@/stores/data/BudgetStore';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import type { Budget } from '@/types/budget';
import { BUDGET_STATUS_LABELS, budgetPeriodType, statusBadgeClass } from '@/utils/budget';

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

export function BudgetsPage() {
  const navigate = useNavigate();
  const currentBusiness = useBusinessStore((s) => s.currentBusiness);
  const budgets = useBudgetStore((s) => s.budgets);
  const loading = useBudgetStore((s) => s.loading);
  const error = useBudgetStore((s) => s.error);
  const fetchBudgets = useBudgetStore((s) => s.fetchBudgets);
  const deleteBudget = useBudgetStore((s) => s.deleteBudget);

  useEffect(() => {
    if (currentBusiness?.id) void fetchBudgets();
  }, [currentBusiness?.id, fetchBudgets]);

  async function handleDelete(budget: Budget) {
    if (!window.confirm(`Delete “${budget.name}”? This removes its monthly amounts.`)) return;
    try {
      await deleteBudget(budget.id);
      toast.success('Budget deleted');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete the budget');
    }
  }

  return (
    <div className="space-y-3">
      <AppDataTable<Budget>
        title="Budgets"
        toolbar={
          <Link
            to="/app/budgeting/budgets/create"
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white no-underline hover:bg-indigo-500"
          >
            <LuPlus className="h-3.5 w-3.5" /> New budget
          </Link>
        }
        columns={[
          {
            id: 'name',
            header: 'Budget',
            render: (budget) => (
              <div>
                <Link
                  to={`/app/budgeting/budgets/${budget.id}`}
                  className="font-medium text-slate-800 no-underline hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                >
                  {budget.name}
                </Link>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatDate(budget.periodStart)} – {formatDate(budget.periodEnd)}
                  </span>
                  <span className="inline-flex rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                    {budgetPeriodType(budget.periodStart, budget.periodEnd) === 'monthly'
                      ? 'Monthly'
                      : 'Yearly'}
                  </span>
                </div>
              </div>
            ),
          },
          {
            id: 'status',
            header: 'Status',
            render: (budget) => (
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${statusBadgeClass(budget.status)}`}
              >
                {BUDGET_STATUS_LABELS[budget.status]}
              </span>
            ),
          },
          {
            id: 'currency',
            header: 'Currency',
            render: (budget) => budget.currency,
          },
          {
            id: 'actions',
            header: '',
            align: 'right',
            render: (budget) => (
              <div className="flex items-center justify-end gap-2">
                <Link
                  to={`/app/budgeting/budgets/${budget.id}/edit`}
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 no-underline hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => void handleDelete(budget)}
                  className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                >
                  Delete
                </button>
              </div>
            ),
          },
        ]}
        data={budgets}
        getRowKey={(budget) => budget.id}
        loading={loading}
        error={error}
        emptyMessage="No budgets yet. Create one to start planning."
        onRowClick={(budget) => navigate(`/app/budgeting/budgets/${budget.id}`)}
        pageSize={20}
      />
    </div>
  );
}

export default BudgetsPage;

import { Link, Outlet, useLocation } from 'react-router-dom';
import { useCanManagePayroll } from '@/hooks/useBusinessRole';
import { useSubscriptionLimits } from '@/hooks';
import { useBusinessStore } from '@/stores/data/BusinessStore';

const TABS = [
  { label: 'Overview', path: '/app/budgeting/overview' },
  { label: 'Budgets', path: '/app/budgeting/budgets' },
  { label: 'Categories', path: '/app/budgeting/categories' },
] as const;

export function BudgetingPage() {
  const location = useLocation();
  const currentBusiness = useBusinessStore((s) => s.currentBusiness);
  const { canManage, isLoading } = useCanManagePayroll(currentBusiness?.id);
  const { tier } = useSubscriptionLimits();

  if (!currentBusiness) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        Select a business to manage budgets.
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        Loading budgeting access…
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/40">
        <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-100">
          Budgeting is owner/admin only
        </h2>
        <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">
          Budgets show margins, payroll and supplier costs. Ask a business owner or admin if you
          need access.
        </p>
      </div>
    );
  }

  if (tier === 'free') {
    return (
      <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-6 dark:border-indigo-900 dark:bg-indigo-950/40">
        <h2 className="text-sm font-semibold text-indigo-900 dark:text-indigo-100">
          Budgeting is available from Bronze
        </h2>
        <p className="mt-1 text-sm text-indigo-800 dark:text-indigo-200">
          Upgrade your plan to create budgets, track actuals and get budget-health alerts.
        </p>
        <Link
          to="/app/billing"
          className="mt-3 inline-flex rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white no-underline hover:bg-indigo-500"
        >
          View plans
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <h1 className="flex-1 text-sm font-semibold text-slate-800 dark:text-slate-100 leading-none">
          Budgeting
        </h1>
      </div>
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-700">
        {TABS.map((tab) => {
          const isActive = location.pathname.startsWith(tab.path);
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={`px-3 py-1.5 text-xs font-medium border-b-2 -mb-px transition-colors no-underline ${
                isActive
                  ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
      <Outlet />
    </div>
  );
}

export default BudgetingPage;

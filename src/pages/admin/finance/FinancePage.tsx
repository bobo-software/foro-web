import { Link, Outlet, useLocation } from 'react-router-dom';

const FINANCE_TABS = [
  { label: 'Summary', path: '/app/finance/summary' },
  { label: 'Income', path: '/app/finance/payments' },
  { label: 'Expenses', path: '/app/finance/expenses' },
] as const;

function matchesPath(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function FinancePage() {
  const location = useLocation();

  return (
    <div className="space-y-2">
      <div>
        <h1 className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-none">
          Finance
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Income and expenses — customer payments received, supplier bills and business expenses.
        </p>
      </div>

      <div
        className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-700"
        role="tablist"
        aria-label="Finance sections"
      >
        {FINANCE_TABS.map((tab) => {
          const isActive =
            matchesPath(location.pathname, tab.path) ||
            (tab.path === '/app/finance/expenses' &&
              matchesPath(location.pathname, '/app/finance/bills'));
          return (
            <Link
              key={tab.path}
              to={tab.path}
              role="tab"
              aria-selected={isActive}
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

export default FinancePage;

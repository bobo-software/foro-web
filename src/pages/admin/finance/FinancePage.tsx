import { Link, Outlet, useLocation } from 'react-router-dom';

type FinanceTab = {
  label: string;
  path: string;
};

const INCOME_TABS: FinanceTab[] = [
  { label: 'Payments received', path: '/app/finance/payments' },
];

const EXPENSE_TABS: FinanceTab[] = [
  { label: 'Bills', path: '/app/finance/bills' },
  { label: 'Expenses', path: '/app/finance/expenses' },
  { label: 'Purchase orders', path: '/app/finance/orders' },
];

const EXPENSE_PREFIXES = EXPENSE_TABS.map((tab) => tab.path);

function matchesPath(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function FinancePage() {
  const location = useLocation();

  const isSummary =
    location.pathname === '/app/finance' ||
    location.pathname === '/app/finance/' ||
    matchesPath(location.pathname, '/app/finance/summary');
  const isIncome = matchesPath(location.pathname, '/app/finance/payments');
  const isExpenses = !isSummary && EXPENSE_PREFIXES.some((prefix) => matchesPath(location.pathname, prefix));

  const activeGroup = isIncome ? 'income' : isExpenses ? 'expenses' : null;
  const activeTabs = activeGroup === 'income' ? INCOME_TABS : activeGroup === 'expenses' ? EXPENSE_TABS : [];
  const activeGroupLabel = activeGroup === 'income' ? 'Income' : activeGroup === 'expenses' ? 'Expenses' : '';

  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-none">
            Finance
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Income and expenses — customer payments received, supplier bills, expenses and purchase orders.
          </p>
        </div>
        <Link
          to="/app/finance/summary"
          className={`shrink-0 px-2.5 py-1 rounded-md text-xs font-medium no-underline transition-colors ${
            isSummary
              ? 'bg-indigo-600/15 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          Summary
        </Link>
      </div>

      {activeGroup ? (
        <div
          className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-700"
          role="tablist"
          aria-label={`${activeGroupLabel} finance sections`}
        >
          {activeTabs.map((tab) => {
            const isActive = matchesPath(location.pathname, tab.path);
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
      ) : null}

      <Outlet />
    </div>
  );
}

export default FinancePage;

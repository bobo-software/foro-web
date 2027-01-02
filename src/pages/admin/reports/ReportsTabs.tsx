import { Link, useLocation } from 'react-router-dom';

const TABS = [
  { label: 'Aged balances', path: '/app/reports/aged' },
  { label: 'Payment reminders', path: '/app/reports/dunning' },
  { label: 'VAT', path: '/app/reports/vat' },
  { label: 'Cash flow forecast', path: '/app/reports/cash-flow' },
  { label: 'Project profitability', path: '/app/reports/project-profitability' },
  { label: 'Inventory', path: '/app/reports/inventory' },
] as const;

export function ReportsTabs() {
  const location = useLocation();
  return (
    <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-700">
      {TABS.map((tab) => {
        const active = location.pathname === tab.path || location.pathname.startsWith(`${tab.path}/`);
        return (
          <Link
            key={tab.path}
            to={tab.path}
            className={`-mb-px border-b-2 px-3 py-1.5 text-xs font-medium no-underline transition-colors ${
              active
                ? 'border-indigo-600 text-indigo-700 dark:border-indigo-400 dark:text-indigo-300'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}

export default ReportsTabs;

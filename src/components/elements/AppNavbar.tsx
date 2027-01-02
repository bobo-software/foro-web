import { Link, useLocation } from 'react-router-dom';
import { useBusinessStore } from '../../stores/data/BusinessStore';
import AppProfileComponent from './AppProfileComponent';
import { ConnectionDot } from './ConnectionStatus';

interface Crumb {
  label: string;
  path: string;
}

const STATIC_SEGMENT_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  'request-logs': 'Request logs',
  'known-companies': 'Known companies',
  'assistant-metrics': 'Matthew AI metrics',
  tasks: 'My tasks',
  invoices: 'Invoices',
  companies: 'Companies',
  items: 'Stock',
  documents: 'Documents',
  'credit-notes': 'Credit notes',
  received: 'Received',
  quotations: 'Quotations',
  payments: 'Payments',
  purchasing: 'Payments',
  finance: 'Finance',
  expenses: 'Expenses',
  accounts: 'Accounts',
  summary: 'Summary',
  statements: 'Statements',
  settings: 'Settings',
  business: 'Business',
  profile: 'Profile',
  preferences: 'Preferences',
  create: 'New',
  edit: 'Edit',
  reports: 'Reports',
  accounting: 'Accounting',
  budgeting: 'Budgeting',
  budgets: 'Budgets',
  categories: 'Categories',
  vat: 'VAT report',
  aged: 'Aged balances',
  inventory: 'Inventory',
  dunning: 'Payment reminders',
  payroll: 'Payroll',
  tax: 'Tax',
  assistant: 'Matthew AI',
  billing: 'Billing',
  recurring: 'Recurring invoices',
  signing: 'Signing',
  'purchase-orders': 'Purchase orders',
  'record-expense': 'Record expense',
};

const NUMERIC_PARENT_SINGULAR: Record<string, string> = {
  Invoices: 'Invoice',
  Quotations: 'Quotation',
  Companies: 'Company',
  Clients: 'Client',
  Suppliers: 'Supplier',
  'Purchase orders': 'Purchase order',
  Stock: 'Item',
  Documents: 'Document',
  Projects: 'Project',
  'Recurring invoices': 'Recurring invoice',
  Expenses: 'Expense',
  Payments: 'Payment',
  Statements: 'Statement',
};

const ACCOUNTING_TAB_LABELS: Record<string, string> = {
  reports: 'Reports',
  journal: 'Journal',
  bank: 'Bank reconciliation',
  accounts: 'Chart of accounts',
  opening: 'Opening balances',
  periods: 'Periods',
};

function titleCaseSegment(segment: string): string {
  return segment
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function useBreadcrumbs(): Crumb[] {
  const location = useLocation();
  const path = location.pathname;

  if (path === '/app' || path === '/app/' || path === '/app/dashboard') {
    return [{ label: 'Dashboard', path: '/app/dashboard' }];
  }

  const segments = path.replace(/^\/app\/?/, '').split('/').filter(Boolean);
  const crumbs: Crumb[] = [{ label: 'Dashboard', path: '/app/dashboard' }];

  let acc = '/app';
  for (let i = 0; i < segments.length; i++) {
    acc += `/${segments[i]}`;
    const segment = segments[i];
    const previousLabel = crumbs[crumbs.length - 1]?.label ?? '';

    let label: string;
    if (segment === 'projects') {
      label = i === 0 ? 'Projects overview' : 'Projects';
    } else if (/^\d+$/.test(segment)) {
      const singular =
        NUMERIC_PARENT_SINGULAR[previousLabel] ?? previousLabel.replace(/s$/, '');
      label = `${singular} #${segment}`;
    } else {
      label = STATIC_SEGMENT_LABELS[segment] ?? titleCaseSegment(segment);
    }
    crumbs.push({ label, path: acc });
  }

  return crumbs;
}

function usePageTitle(crumbs: Crumb[]): string {
  const location = useLocation();
  if (location.pathname === '/app/accounting' || location.pathname === '/app/accounting/') {
    const tab = new URLSearchParams(location.search).get('tab');
    if (tab && ACCOUNTING_TAB_LABELS[tab]) return ACCOUNTING_TAB_LABELS[tab];
  }
  return crumbs[crumbs.length - 1]?.label ?? 'Dashboard';
}

const AppNavbar = () => {
  const breadcrumbs = useBreadcrumbs();
  const pageTitle = usePageTitle(breadcrumbs);
  const businesses = useBusinessStore((s) => s.businesses);
  const currentBusiness = useBusinessStore((s) => s.currentBusiness);
  const setCurrentBusinessById = useBusinessStore((s) => s.setCurrentBusinessById);

  const lastCrumb = breadcrumbs[breadcrumbs.length - 1];
  const ancestorCrumbs =
    lastCrumb && lastCrumb.label !== pageTitle ? breadcrumbs : breadcrumbs.slice(0, -1);

  return (
    <header className="shrink-0 flex items-center justify-between gap-4 px-6 py-3 print:hidden bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 shadow-sm">
      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="truncate text-base font-semibold leading-tight text-slate-800 dark:text-slate-100">
          {pageTitle}
        </span>
        {ancestorCrumbs.length > 0 && (
          <nav
            className="flex items-center flex-wrap gap-1 text-[11px] text-slate-400 dark:text-slate-500"
            aria-label="Breadcrumb"
          >
            {ancestorCrumbs.map((crumb, i) => (
              <span key={crumb.path} className="inline-flex items-center gap-1">
                {i > 0 && <span className="select-none">/</span>}
                <Link
                  to={crumb.path}
                  className="text-slate-500 dark:text-slate-400 no-underline hover:text-indigo-600 dark:hover:text-indigo-300 hover:underline transition-colors"
                >
                  {crumb.label}
                </Link>
              </span>
            ))}
          </nav>
        )}
      </div>
      <div className="flex items-center gap-4">
        {businesses.length > 1 && (
          <label className="sr-only" htmlFor="org-switcher">
            Switch business
          </label>
        )}
        {businesses.length > 1 && (
          <select
            id="org-switcher"
            value={currentBusiness?.id ?? ''}
            onChange={(event) => setCurrentBusinessById(Number(event.target.value))}
            className="max-w-[210px] rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-700 px-3 py-2 text-sm text-slate-800 dark:text-slate-100"
          >
            {businesses.map((business) => (
              <option key={business.id} value={business.id}>
                {business.name}
              </option>
            ))}
          </select>
        )}
        <div className="shrink-0">
          <input
            type="search"
            placeholder="Search…"
            className="w-48 pl-9 pr-3 py-2 text-sm border border-slate-200 dark:border-slate-600 rounded-lg bg-slate-50 dark:bg-slate-700 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-shadow bg-size-[1rem_1rem] bg-position-[0.5rem_center] bg-no-repeat"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='%2394a3b8' viewBox='0 0 16 16'%3E%3Cpath d='M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z'/%3E%3C/svg%3E")`,
            }}
            aria-label="Search"
          />
        </div>
        <ConnectionDot className="shrink-0" />
        <AppProfileComponent />
      </div>
    </header>
  );
};

export default AppNavbar;

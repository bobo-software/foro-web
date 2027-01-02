import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LuActivity,
  LuLayoutDashboard,
  LuScrollText,
  LuLibrary,
  LuTicket,
  LuBuilding2,
  LuPackage,
  LuFileText,
  LuWallet,
  LuSettings,
  LuListChecks,
  LuCreditCard,
  LuUsers,
  LuLandmark,
  LuCalculator,
  LuChartColumn,
  LuBookOpen,
  LuSparkles,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuChevronDown,
} from 'react-icons/lu';
import useThemeStore from '../../stores/state/ThemeStore';
import useAuthStore from '../../stores/data/AuthStore';
import { useBusinessStore } from '../../stores/data/BusinessStore';
import { useCanManagePayroll } from '../../hooks/useBusinessRole';
import { useSubscriptionLimits } from '../../hooks';
import StorageService from '../../services/storageService';

const FINANCE_ITEMS = [
  {
    label: 'Income',
    path: '/app/finance/payments',
    prefixes: ['/app/finance/payments'],
  },
  {
    label: 'Expenses',
    path: '/app/finance/expenses',
    prefixes: ['/app/finance/expenses', '/app/finance/bills'],
  },
] as const;

function matchesPath(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(`${path}/`);
}

function businessInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'F';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? '' : '';
  return `${first}${last}`.toUpperCase();
}

type NavGroupItem = {
  label: string;
  path: string;
  isActive: boolean;
};

type NavGroupConfig = {
  label: string;
  icon: React.ReactNode;
  isGroupRoute: boolean;
  open: boolean;
  onOpen: () => void;
  onToggle: () => void;
  items: NavGroupItem[];
};

const AppSidebar = () => {
  const location = useLocation();
  const theme = useThemeStore((s) => s.theme);
  const isDark = theme === 'dark';
  const isSuperAdmin = useAuthStore((s) => s.sessionUser?.isSuperAdmin);
  const currentBusiness = useBusinessStore((s) => s.currentBusiness);
  const { canManage: canManagePayroll } = useCanManagePayroll(currentBusiness?.id);
  const { tier } = useSubscriptionLimits();
  const canUseBudgeting = canManagePayroll && tier !== 'free';
  const canUsePayrollAndTax = canManagePayroll && tier !== 'free';
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('foro.sidebar.collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const isFinanceRoute =
    location.pathname === '/app/finance' || location.pathname.startsWith('/app/finance/');
  const isCompaniesRoute =
    location.pathname === '/app/companies' || location.pathname.startsWith('/app/companies/');
  const [financeOpen, setFinanceOpen] = useState<boolean>(() => isFinanceRoute);
  const [companiesOpen, setCompaniesOpen] = useState<boolean>(() => isCompaniesRoute);

  useEffect(() => {
    try {
      window.localStorage.setItem('foro.sidebar.collapsed', String(collapsed));
    } catch {
      // Ignore storage failures (e.g. private mode).
    }
  }, [collapsed]);

  // Auto-open the group you navigated into; collapse it as soon as another menu is opened.
  useEffect(() => {
    if (isFinanceRoute) {
      setFinanceOpen(true);
      setCompaniesOpen(false);
    } else if (isCompaniesRoute) {
      setCompaniesOpen(true);
      setFinanceOpen(false);
    } else {
      setFinanceOpen(false);
      setCompaniesOpen(false);
    }
  }, [isFinanceRoute, isCompaniesRoute]);

  useEffect(() => {
    if (currentBusiness?.logo_url) {
      StorageService.getFileDownloadUrl(currentBusiness.logo_url)
        .then((url) => setLogoUrl(url))
        .catch(() => setLogoUrl(null));
    } else {
      setLogoUrl(null);
    }
  }, [currentBusiness?.logo_url]);

  const activeCls = isDark
    ? 'bg-indigo-500/25 text-indigo-200'
    : 'bg-indigo-600/15 text-indigo-800';
  const inactiveCls = isDark
    ? 'text-slate-400 hover:bg-white/8 hover:text-slate-200'
    : 'text-slate-500 hover:bg-slate-300/70 hover:text-slate-800';

  const navLink = (to: string, label: string, icon: React.ReactNode, exact?: boolean) => {
    const isActive = exact
      ? location.pathname === to
      : (location.pathname === to || location.pathname.startsWith(to + '/'));
    return (
      <Link
        to={to}
        title={collapsed ? label : undefined}
        aria-label={label}
        onClick={() => {
          setFinanceOpen(false);
          setCompaniesOpen(false);
        }}
        className={`flex items-center rounded-lg text-[13px] font-medium transition-colors ${collapsed ? 'justify-center px-0 py-1.5' : 'gap-2 px-2.5 py-1.5'} ${isActive ? activeCls : inactiveCls}`}
      >
        <span className="w-3.5 h-3.5 shrink-0">{icon}</span>
        {!collapsed && <span className="truncate">{label}</span>}
      </Link>
    );
  };

  const renderNavGroup = ({
    label,
    icon,
    isGroupRoute,
    open,
    onOpen,
    onToggle,
    items,
  }: NavGroupConfig) => {
    if (collapsed) {
      return (
        <button
          type="button"
          title={label}
          aria-label={label}
          onClick={() => {
            setCollapsed(false);
            onOpen();
          }}
          className={`flex w-full cursor-pointer items-center justify-center rounded-lg px-0 py-1.5 transition-colors ${
            isGroupRoute ? activeCls : inactiveCls
          }`}
        >
          <span className="w-3.5 h-3.5 shrink-0">{icon}</span>
        </button>
      );
    }

    return (
      <div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium transition-colors ${
            isGroupRoute ? activeCls : inactiveCls
          }`}
        >
          <span className="w-3.5 h-3.5 shrink-0">{icon}</span>
          <span className="flex-1 truncate">{label}</span>
          <LuChevronDown
            aria-hidden="true"
            className={`pointer-events-none h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${
              open ? '' : '-rotate-90'
            }`}
          />
        </button>

        {open ? (
          <div className="ml-[15px] mt-0.5 border-l border-slate-300/70 dark:border-white/10 pl-1.5 pb-0.5 flex flex-col">
            {items.map((item) => (
              <Link
                key={item.label}
                to={item.path}
                aria-current={item.isActive ? 'page' : undefined}
                className={`relative flex items-center rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                  item.isActive ? activeCls : inactiveCls
                }`}
              >
                <span
                  className={`absolute -left-[9px] h-1 w-1 rounded-full ${
                    item.isActive ? 'bg-indigo-500' : 'bg-slate-400/60 dark:bg-slate-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    );
  };

  const sidebarBg = isDark ? 'bg-slate-800' : 'bg-slate-100 dark:bg-slate-800';
  const borderCls = isDark ? 'border-white/10' : 'border-slate-200 dark:border-white/10';
  const logoCls = isDark ? 'text-white' : 'text-slate-900 dark:text-white';
  const companyName = currentBusiness?.name || 'My Company';
  const initials = businessInitials(companyName);
  const hasLogo = Boolean(currentBusiness?.logo_url && logoUrl);

  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <aside
      className={`${collapsed ? 'w-[56px] min-w-[56px]' : 'w-[184px] min-w-[184px]'} transition-[width,min-width] duration-200 flex flex-col shrink-0 print:hidden ${sidebarBg} text-slate-800 dark:text-slate-200 ${isDark ? 'dark' : ''}`}
    >
      <div
        className={`border-b ${borderCls} ${
          collapsed ? 'px-1.5 py-2 flex flex-col items-center gap-1.5' : 'px-3 pt-3 pb-2.5'
        }`}
      >
        {collapsed ? (
          <>
            <Link
              to="/app/dashboard"
              title={companyName}
              className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg no-underline ${logoCls}`}
            >
              {hasLogo ? (
                <img src={logoUrl!} alt={companyName} className="h-full w-full object-contain" />
              ) : (
                <span className="flex h-full w-full items-center justify-center rounded-lg bg-indigo-600/10 text-[11px] font-semibold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-200">
                  {initials}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={toggleLabel}
              aria-expanded={false}
              title={toggleLabel}
              className={`shrink-0 flex items-center justify-center rounded-lg p-1.5 cursor-pointer transition-colors ${
                isDark
                  ? 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                  : 'text-slate-500 hover:bg-slate-300/70 hover:text-slate-800'
              }`}
            >
              <LuPanelLeftOpen className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <Link
                to="/app/dashboard"
                title={companyName}
                className={`no-underline flex min-w-0 items-center ${logoCls}`}
              >
                {hasLogo ? (
                  <img
                    src={logoUrl!}
                    alt={companyName}
                    className="h-16 w-auto max-w-[124px] shrink-0 rounded-lg object-contain object-left"
                  />
                ) : (
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-indigo-600/10 text-base font-semibold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-200">
                    {initials}
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={() => setCollapsed((value) => !value)}
                aria-label={toggleLabel}
                aria-expanded
                title={toggleLabel}
                className={`shrink-0 flex items-center justify-center rounded-lg p-1.5 cursor-pointer transition-colors ${
                  isDark
                    ? 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                    : 'text-slate-500 hover:bg-slate-300/70 hover:text-slate-800'
                }`}
              >
                <LuPanelLeftClose className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-2 min-w-0">
              <p
                className="truncate text-[12.5px] font-semibold leading-tight text-slate-800 dark:text-slate-100"
                title={companyName}
              >
                {companyName}
              </p>
            </div>
          </>
        )}
      </div>
      <nav className={`flex-1 py-2 flex flex-col gap-0 overflow-y-auto ${collapsed ? 'px-1.5' : 'px-2'}`}>
        {navLink('/app/dashboard', 'Dashboard', <LuLayoutDashboard className="w-3.5 h-3.5" />, true)}
        {navLink('/app/practice', 'Practice', <LuBookOpen className="w-3.5 h-3.5" />)}
        {isSuperAdmin && navLink('/app/request-logs', 'Request logs', <LuScrollText className="w-3.5 h-3.5" />)}
        {isSuperAdmin && navLink('/app/known-companies', 'Known companies', <LuLibrary className="w-3.5 h-3.5" />)}
        {isSuperAdmin && navLink('/app/assistant-metrics', 'Matthew AI metrics', <LuActivity className="w-3.5 h-3.5" />)}
        {isSuperAdmin && navLink('/app/promo-codes', 'Promo codes', <LuTicket className="w-3.5 h-3.5" />)}
        {renderNavGroup({
          label: 'Companies',
          icon: <LuBuilding2 className="w-3.5 h-3.5" />,
          isGroupRoute: isCompaniesRoute,
          open: companiesOpen,
          onOpen: () => {
            setCompaniesOpen(true);
            setFinanceOpen(false);
          },
          onToggle: () => {
            if (!companiesOpen) setFinanceOpen(false);
            setCompaniesOpen((value) => !value);
          },
          items: [
            {
              label: 'Clients',
              path: '/app/companies',
              isActive:
                location.pathname === '/app/companies' ||
                (location.pathname.startsWith('/app/companies/') &&
                  !matchesPath(location.pathname, '/app/companies/suppliers')),
            },
            {
              label: 'Suppliers',
              path: '/app/companies/suppliers',
              isActive: matchesPath(location.pathname, '/app/companies/suppliers'),
            },
          ],
        })}
        {navLink('/app/documents', 'Documents', <LuFileText className="w-3.5 h-3.5" />)}
        {navLink('/app/reports', 'Reports', <LuChartColumn className="w-3.5 h-3.5" />)}
        {navLink('/app/accounting', 'Accounting', <LuBookOpen className="w-3.5 h-3.5" />)}
        {renderNavGroup({
          label: 'Finance',
          icon: <LuWallet className="w-3.5 h-3.5" />,
          isGroupRoute: isFinanceRoute,
          open: financeOpen,
          onOpen: () => {
            setFinanceOpen(true);
            setCompaniesOpen(false);
          },
          onToggle: () => {
            if (!financeOpen) setCompaniesOpen(false);
            setFinanceOpen((value) => !value);
          },
          items: FINANCE_ITEMS.map((item) => ({
            label: item.label,
            path: item.path,
            isActive: item.prefixes.some((prefix) => matchesPath(location.pathname, prefix)),
          })),
        })}
        {canUsePayrollAndTax && navLink('/app/payroll', 'Payroll', <LuUsers className="w-3.5 h-3.5" />)}
        {canUsePayrollAndTax && navLink('/app/tax', 'Tax', <LuLandmark className="w-3.5 h-3.5" />)}
        {canUseBudgeting && navLink('/app/budgeting', 'Budgeting', <LuCalculator className="w-3.5 h-3.5" />)}
        {navLink('/app/items', 'Stock', <LuPackage className="w-3.5 h-3.5" />)}
        {navLink('/app/tasks', 'My tasks', <LuListChecks className="w-3.5 h-3.5" />)}
        {navLink('/app/assistant', 'Matthew AI', <LuSparkles className="w-3.5 h-3.5" />)}
      </nav>
      <div className={`py-2 border-t flex flex-col gap-0 ${borderCls} ${collapsed ? 'px-1.5' : 'px-2'}`}>
        {navLink('/app/billing', 'Billing', <LuCreditCard className="w-3.5 h-3.5" />)}
        {navLink('/app/settings', 'Settings', <LuSettings className="w-3.5 h-3.5" />)}
      </div>
    </aside>
  );
}

export default AppSidebar;

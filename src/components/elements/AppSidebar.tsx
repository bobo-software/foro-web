import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LuActivity,
  LuLayoutDashboard,
  LuScrollText,
  LuLibrary,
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
  LuSparkles,
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuChevronDown,
} from 'react-icons/lu';
import AppText from '@/components/text/AppText';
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

type NavGroupItem = {
  label: string;
  path: string;
  isActive: boolean;
};

type NavGroupConfig = {
  label: string;
  icon: React.ReactNode;
  rootPath: string;
  isGroupRoute: boolean;
  toggleOnly?: boolean;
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

  const businessName = currentBusiness?.name || 'Foro';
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
        className={`flex items-center rounded-lg text-sm font-medium transition-colors ${collapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-3 py-2'} ${isActive ? activeCls : inactiveCls}`}
      >
        <span className="w-4 h-4 shrink-0">{icon}</span>
        {!collapsed && <span className="truncate">{label}</span>}
      </Link>
    );
  };

  const renderNavGroup = ({
    label,
    icon,
    rootPath,
    isGroupRoute,
    toggleOnly = false,
    open,
    onOpen,
    onToggle,
    items,
  }: NavGroupConfig) => {
    if (collapsed) {
      if (toggleOnly) {
        return (
          <button
            type="button"
            title={label}
            aria-label={label}
            onClick={() => {
              setCollapsed(false);
              onOpen();
            }}
            className={`flex w-full cursor-pointer items-center justify-center rounded-lg px-0 py-2 transition-colors ${
              isGroupRoute ? activeCls : inactiveCls
            }`}
          >
            <span className="w-4 h-4 shrink-0">{icon}</span>
          </button>
        );
      }
      return (
        <Link
          to={rootPath}
          title={label}
          aria-label={label}
          onClick={() => {
            setCollapsed(false);
            onOpen();
          }}
          className={`flex items-center justify-center rounded-lg px-0 py-2 transition-colors ${
            isGroupRoute ? activeCls : inactiveCls
          }`}
        >
          <span className="w-4 h-4 shrink-0">{icon}</span>
        </Link>
      );
    }

    return (
      <div>
        <div className="flex items-center gap-0.5">
          {toggleOnly ? (
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={open}
              className={`flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isGroupRoute ? activeCls : inactiveCls
              }`}
            >
              <span className="w-4 h-4 shrink-0">{icon}</span>
              <span className="truncate">{label}</span>
            </button>
          ) : (
            <Link
              to={rootPath}
              onClick={onOpen}
              className={`flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isGroupRoute ? activeCls : inactiveCls
              }`}
            >
              <span className="w-4 h-4 shrink-0">{icon}</span>
              <span className="truncate">{label}</span>
            </Link>
          )}
          <button
            type="button"
            onClick={onToggle}
            aria-label={open ? `Collapse ${label} menu` : `Expand ${label} menu`}
            aria-expanded={open}
            className={`shrink-0 flex items-center justify-center rounded-lg p-1.5 cursor-pointer transition-colors ${
              isDark
                ? 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                : 'text-slate-500 hover:bg-slate-300/70 hover:text-slate-800'
            }`}
          >
            <LuChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${open ? '' : '-rotate-90'}`}
            />
          </button>
        </div>

        {open ? (
          <div className="ml-[18px] mt-0.5 border-l border-slate-300/70 dark:border-white/10 pl-2 pb-1 flex flex-col gap-0.5">
            {items.map((item) => (
              <Link
                key={item.label}
                to={item.path}
                aria-current={item.isActive ? 'page' : undefined}
                className={`relative flex items-center rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                  item.isActive ? activeCls : inactiveCls
                }`}
              >
                <span
                  className={`absolute -left-[11px] h-1.5 w-1.5 rounded-full ${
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

  const toggleLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <aside
      className={`${collapsed ? 'w-[60px] min-w-[60px]' : 'w-[220px] min-w-[220px]'} transition-[width,min-width] duration-200 flex flex-col shrink-0 print:hidden ${sidebarBg} text-slate-800 dark:text-slate-200 ${isDark ? 'dark' : ''}`}
    >
      <div
        className={`border-b ${borderCls} ${
          collapsed ? 'px-2 py-3 flex flex-col items-center gap-2' : 'px-4 py-3 flex flex-col gap-2'
        }`}
      >
        {!collapsed && currentBusiness?.logo_url && logoUrl ? (
          <Link to="/app/dashboard" className={`no-underline block ${logoCls}`}>
            <img
              src={logoUrl}
              alt=""
              className="w-full h-auto max-h-20 rounded-md object-contain object-center"
            />
          </Link>
        ) : null}
        <div
          className={`flex items-center gap-2 w-full ${
            collapsed ? 'flex-col' : 'justify-between'
          }`}
        >
          <Link
            to="/app/dashboard"
            title={collapsed ? businessName : undefined}
            className={`no-underline min-w-0 ${logoCls} ${
              collapsed ? 'flex items-center justify-center' : 'flex-1'
            }`}
          >
            {collapsed ? (
              currentBusiness?.logo_url && logoUrl ? (
                <img
                  src={logoUrl}
                  alt={businessName}
                  className="w-8 h-8 rounded-md object-contain object-center"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-indigo-600/15 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                  {businessName.charAt(0).toUpperCase()}
                </span>
              )
            ) : (
              <AppText variant="brand">{businessName}</AppText>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            title={toggleLabel}
            className={`shrink-0 flex items-center justify-center rounded-lg p-1.5 cursor-pointer transition-colors ${
              isDark
                ? 'text-slate-400 hover:bg-white/10 hover:text-slate-200'
                : 'text-slate-500 hover:bg-slate-300/70 hover:text-slate-800'
            }`}
          >
            {collapsed ? (
              <LuPanelLeftOpen className="w-4 h-4" />
            ) : (
              <LuPanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
      <nav className={`flex-1 py-3 flex flex-col gap-0.5 overflow-y-auto ${collapsed ? 'px-1.5' : 'px-2'}`}>
        {navLink('/app/dashboard', 'Dashboard', <LuLayoutDashboard className="w-4 h-4" />, true)}
        {navLink('/app/assistant', 'Assistant', <LuSparkles className="w-4 h-4" />)}
        {isSuperAdmin && navLink('/app/request-logs', 'Request logs', <LuScrollText className="w-4 h-4" />)}
        {isSuperAdmin && navLink('/app/known-companies', 'Known companies', <LuLibrary className="w-4 h-4" />)}
        {isSuperAdmin && navLink('/app/assistant-metrics', 'AI metrics', <LuActivity className="w-4 h-4" />)}
        {renderNavGroup({
          label: 'Companies',
          icon: <LuBuilding2 className="w-4 h-4" />,
          rootPath: '/app/companies',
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
        {navLink('/app/documents', 'Documents', <LuFileText className="w-4 h-4" />)}
        {renderNavGroup({
          label: 'Finance',
          icon: <LuWallet className="w-4 h-4" />,
          rootPath: '/app/finance/payments',
          isGroupRoute: isFinanceRoute,
          toggleOnly: true,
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
        {canUsePayrollAndTax && navLink('/app/payroll', 'Payroll', <LuUsers className="w-4 h-4" />)}
        {canUsePayrollAndTax && navLink('/app/tax', 'Tax', <LuLandmark className="w-4 h-4" />)}
        {canUseBudgeting && navLink('/app/budgeting', 'Budgeting', <LuCalculator className="w-4 h-4" />)}
        {navLink('/app/items', 'Stock', <LuPackage className="w-4 h-4" />)}
        {navLink('/app/tasks', 'My tasks', <LuListChecks className="w-4 h-4" />)}
      </nav>
      <div className={`py-3 border-t flex flex-col gap-0.5 ${borderCls} ${collapsed ? 'px-1.5' : 'px-2'}`}>
        {navLink('/app/billing', 'Billing', <LuCreditCard className="w-4 h-4" />)}
        {navLink('/app/settings', 'Settings', <LuSettings className="w-4 h-4" />)}
      </div>
    </aside>
  );
}

export default AppSidebar;

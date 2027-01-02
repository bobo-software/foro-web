import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuCircleAlert, LuLandmark, LuReceipt, LuWallet } from 'react-icons/lu';
import AppText from '@/components/text/AppText';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import CockpitService from '@/services/cockpitService';
import type { OwnerCockpit } from '@/types/cockpit';
import { formatCurrency } from '@/utils/currency';

interface CockpitCardProps {
  title: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  iconCls: string;
  to: string;
  tone?: 'default' | 'warning' | 'critical' | 'good';
}

function CockpitCard({ title, value, detail, icon, iconCls, to, tone = 'default' }: CockpitCardProps) {
  const borderCls =
    tone === 'critical'
      ? 'border-red-200 dark:border-red-800'
      : tone === 'warning'
        ? 'border-amber-200 dark:border-amber-800'
        : tone === 'good'
          ? 'border-emerald-200 dark:border-emerald-800'
          : 'border-slate-200/80 dark:border-slate-700';
  return (
    <Link
      to={to}
      className={`block no-underline text-inherit rounded-lg border bg-white dark:bg-slate-800 shadow-sm px-3 py-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors ${borderCls}`}
    >
      <div className="flex items-start gap-3">
        <div className={`p-1.5 rounded-md shrink-0 [&>svg]:w-4 [&>svg]:h-4 ${iconCls}`}>
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <AppText variant="label" className="text-xs" text={title} />
          <AppText variant="value" className="text-base leading-tight font-semibold">
            {value}
          </AppText>
          <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{detail}</p>
        </div>
      </div>
    </Link>
  );
}

function formatVatPeriod(periodStart: string, periodEnd: string): string {
  const start = new Date(`${periodStart.slice(0, 10)}T00:00:00Z`);
  const end = new Date(`${periodEnd.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${periodStart.slice(0, 10)} – ${periodEnd.slice(0, 10)}`;
  }
  const monthYear = (date: Date) =>
    date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const full = (date: Date) =>
    date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  if (start.getUTCFullYear() === end.getUTCFullYear() && start.getUTCMonth() === end.getUTCMonth()) {
    return `${start.getUTCDate()}–${end.getUTCDate()} ${monthYear(end)}`;
  }
  return `${full(start)} – ${full(end)}`;
}

/** Owner cockpit: cash, overdue AR/AP, VAT due and bank reconciliation in one strip. */
export function DashboardCockpit() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [cockpit, setCockpit] = useState<OwnerCockpit | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (businessId == null) {
      setCockpit(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    CockpitService.getCockpit(businessId)
      .then((next) => {
        if (!cancelled) setCockpit(next);
      })
      .catch(() => {
        if (!cancelled) setCockpit(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  if (businessId == null) return null;

  const loadingValue = loading && !cockpit ? '—' : null;
  const cash = cockpit?.cashPosition.total ?? 0;
  const arOverdue = cockpit?.receivables.overdue ?? 0;
  const apOverdue = cockpit?.payables.overdue ?? 0;
  const vatPayable = cockpit?.vat.vatPayable ?? 0;
  const vatIsRefund = vatPayable < 0;
  const unreconciled = cockpit?.bankReconciliation.unreconciledStatementCount ?? 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <AppText
          variant="label"
          className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide"
          text="Owner cockpit"
        />
        {cockpit && (
          <span className="text-[10px] text-slate-400 dark:text-slate-500">
            As at {cockpit.asOf}
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
        <CockpitCard
          title="Cash position"
          value={loadingValue ?? formatCurrency(cash)}
          detail={
            cockpit
              ? `${cockpit.cashPosition.accounts.length} bank ledger account${cockpit.cashPosition.accounts.length === 1 ? '' : 's'}`
              : 'Ledger bank balance'
          }
          icon={<LuLandmark />}
          iconCls="bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-300"
          to="/app/accounting?tab=reports"
          tone={cash < 0 ? 'critical' : 'default'}
        />
        <CockpitCard
          title="Overdue receivables"
          value={loadingValue ?? formatCurrency(arOverdue)}
          detail={cockpit ? `${formatCurrency(cockpit.receivables.total)} outstanding` : 'Customer invoices'}
          icon={<LuReceipt />}
          iconCls="bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300"
          to="/app/reports/aged"
          tone={arOverdue > 0 ? 'warning' : 'good'}
        />
        <CockpitCard
          title="Overdue payables"
          value={loadingValue ?? formatCurrency(apOverdue)}
          detail={cockpit ? `${formatCurrency(cockpit.payables.total)} outstanding` : 'Supplier bills'}
          icon={<LuWallet />}
          iconCls="bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-300"
          to="/app/reports/aged"
          tone={apOverdue > 0 ? 'warning' : 'default'}
        />
        <CockpitCard
          title={vatIsRefund ? 'VAT refund this month' : 'VAT payable this month'}
          value={loadingValue ?? formatCurrency(Math.abs(vatPayable))}
          detail={
            cockpit
              ? `${formatVatPeriod(cockpit.vat.periodStart, cockpit.vat.periodEnd)} · ${vatIsRefund ? 'Refund' : 'Payable'}`
              : 'Current month'
          }
          icon={<LuCircleAlert />}
          iconCls="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300"
          to="/app/reports/vat"
          tone={vatIsRefund ? 'good' : vatPayable > 0 ? 'warning' : 'default'}
        />
        <CockpitCard
          title="Bank unreconciled"
          value={loadingValue ?? `${unreconciled}`}
          detail={
            cockpit
              ? `${cockpit.bankReconciliation.mappedAccounts} mapped account${cockpit.bankReconciliation.mappedAccounts === 1 ? '' : 's'}`
              : 'Statement lines to match'
          }
          icon={<LuLandmark />}
          iconCls="bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300"
          to="/app/accounting?tab=bank"
          tone={unreconciled > 0 ? 'warning' : 'good'}
        />
      </div>
      {cockpit && cockpit.alerts.length > 0 && (
        <div className="space-y-1.5 pt-0.5">
          {cockpit.alerts.map((alert) => (
            <Link
              key={alert.key}
              to={alert.link}
              className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-xs no-underline transition-colors ${
                alert.severity === 'critical'
                  ? 'border-red-200 bg-red-50 text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200 dark:hover:bg-red-950/50'
                  : alert.severity === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200 dark:hover:bg-amber-950/50'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <LuCircleAlert size={14} className="mt-0.5 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 leading-snug">
                <span className="font-semibold">{alert.title}</span>
                <span className="opacity-80"> — {alert.message}</span>
              </span>
              <span className="shrink-0 text-[11px] font-semibold underline">Open</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default DashboardCockpit;

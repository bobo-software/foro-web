import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LuChartNoAxesColumn } from 'react-icons/lu';
import AppText from '@/components/text/AppText';
import { useAgedReportStore } from '@/stores/data/AgedReportStore';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { agedOverdueTotal, primaryCurrencyTotal } from '@/utils/agedReport';
import { formatCurrency } from '@/utils/currency';

/** Dashboard summary: aged customer debt (owed to you) and supplier debt (you owe). */
export function DashboardAgedTile() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const report = useAgedReportStore((s) => s.report);
  const loading = useAgedReportStore((s) => s.loading);
  const fetchReport = useAgedReportStore((s) => s.fetchReport);

  useEffect(() => {
    if (businessId != null) void fetchReport();
  }, [businessId, fetchReport]);

  const debtors = report ? primaryCurrencyTotal(report.debtors) : null;
  const creditors = report ? primaryCurrencyTotal(report.creditors) : null;

  return (
    <Link
      to="/app/reports/aged"
      className="block no-underline text-inherit bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700 shadow-sm px-3 py-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-1.5 rounded-md shrink-0 bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 [&>svg]:w-4 [&>svg]:h-4">
            <LuChartNoAxesColumn />
          </div>
          <div className="min-w-0">
            <AppText variant="label" className="text-xs" text="Owed to you" />
            <AppText variant="value" className="text-base leading-tight font-semibold">
              {loading && !report ? '—' : debtors ? formatCurrency(debtors.total, debtors.currency) : '—'}
            </AppText>
            {debtors && (
              <p className="text-[11px] text-red-600 dark:text-red-400">
                {formatCurrency(agedOverdueTotal(debtors), debtors.currency)} overdue
              </p>
            )}
          </div>
        </div>
        <div className="min-w-0">
          <AppText variant="label" className="text-xs" text="You owe" />
          <AppText variant="value" className="text-base leading-tight font-semibold">
            {loading && !report ? '—' : creditors ? formatCurrency(creditors.total, creditors.currency) : '—'}
          </AppText>
          {creditors && agedOverdueTotal(creditors) > 0 && (
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              {formatCurrency(agedOverdueTotal(creditors), creditors.currency)} overdue
            </p>
          )}
        </div>
        <p className="ml-auto text-[11px] text-slate-400 dark:text-slate-500">
          Aged balances · open reports
        </p>
      </div>
    </Link>
  );
}

export default DashboardAgedTile;

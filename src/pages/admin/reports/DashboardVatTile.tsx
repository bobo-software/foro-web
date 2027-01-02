import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuLandmark } from 'react-icons/lu';
import AppText from '@/components/text/AppText';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import vatReportService from '@/services/vatReportService';
import type { VatReport } from '@/types/vatReport';
import { formatCurrency } from '@/utils/currency';

function currentMonthBounds(): { start: string; end: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const start = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const end = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

/** Dashboard summary: current-month VAT payable/refundable from document tax codes. */
export function DashboardVatTile() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [report, setReport] = useState<VatReport | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (businessId == null) {
      setReport(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const bounds = currentMonthBounds();
    vatReportService
      .getReport(businessId, bounds.start, bounds.end)
      .then((next) => {
        if (!cancelled) setReport(next);
      })
      .catch(() => {
        if (!cancelled) setReport(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  const payable = (report?.vat201.vatPayable ?? 0) >= 0;
  return (
    <Link
      to="/app/reports/vat"
      className="block no-underline text-inherit bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700 shadow-sm px-3 py-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-1.5 rounded-md shrink-0 bg-sky-100 dark:bg-sky-900/40 text-sky-600 dark:text-sky-300 [&>svg]:w-4 [&>svg]:h-4">
            <LuLandmark />
          </div>
          <div className="min-w-0">
            <AppText
              variant="label"
              className="text-xs"
              text={payable ? 'VAT due this month' : 'VAT refund this month'}
            />
            <AppText variant="value" className="text-base leading-tight font-semibold">
              {loading && !report
                ? '—'
                : report
                  ? formatCurrency(Math.abs(report.vat201.vatPayable), report.currency)
                  : '—'}
            </AppText>
            {report && (
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Output {formatCurrency(report.vat201.totalOutputVat, report.currency)} · Input{' '}
                {formatCurrency(report.vat201.totalInputVat, report.currency)}
              </p>
            )}
          </div>
        </div>
        <p className="ml-auto text-[11px] text-slate-400 dark:text-slate-500">
          VAT report · view details
        </p>
      </div>
    </Link>
  );
}

export default DashboardVatTile;

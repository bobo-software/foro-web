import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuPackage } from 'react-icons/lu';
import AppText from '@/components/text/AppText';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import InventoryService from '@/services/inventoryService';
import type { InventoryValuationReport } from '@/types/inventory';
import { formatCurrency } from '@/utils/currency';

/** Dashboard tile: stock value + low/out-of-stock alert count. */
export function DashboardInventoryTile() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [report, setReport] = useState<InventoryValuationReport | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (businessId == null) {
      setReport(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    InventoryService.getValuation(businessId)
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

  if (businessId == null) return null;
  const low = (report?.totals.lowStockCount ?? 0) + (report?.totals.outOfStockCount ?? 0);

  return (
    <Link
      to="/app/reports/inventory"
      className="block no-underline text-inherit bg-white dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700 shadow-sm px-3 py-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-1.5 rounded-md shrink-0 bg-teal-100 dark:bg-teal-900/40 text-teal-600 dark:text-teal-300 [&>svg]:w-4 [&>svg]:h-4">
            <LuPackage />
          </div>
          <div className="min-w-0">
            <AppText variant="label" className="text-xs" text="Stock value" />
            <AppText variant="value" className="text-base leading-tight font-semibold">
              {loading && !report ? '—' : report ? formatCurrency(report.totals.totalValue) : '—'}
            </AppText>
            {report && (
              <p
                className={`text-[11px] ${
                  low > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {low > 0
                  ? `${low} item${low === 1 ? '' : 's'} low or out of stock`
                  : 'Stock levels look healthy'}
              </p>
            )}
          </div>
        </div>
        <p className="ml-auto text-[11px] text-slate-400 dark:text-slate-500">
          Inventory report · view
        </p>
      </div>
    </Link>
  );
}

export default DashboardInventoryTile;

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuTrendingUp } from 'react-icons/lu';
import AppText from '@/components/text/AppText';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import cashFlowForecastService from '@/services/cashFlowForecastService';
import type { CashFlowForecast } from '@/types/cashFlowForecast';
import { formatCurrency } from '@/utils/currency';

/** Dashboard summary: 13-week closing cash and shortfall warnings. */
export function DashboardCashForecastTile() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [forecast, setForecast] = useState<CashFlowForecast | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (businessId == null) {
      setForecast(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    cashFlowForecastService
      .getForecast(Number(businessId), { weeks: 13, scenario: 'expected' })
      .then((next) => {
        if (!cancelled) setForecast(next);
      })
      .catch(() => {
        if (!cancelled) setForecast(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  const currency = forecast?.currency ?? 'ZAR';
  const shortfall = forecast?.belowZeroWeeks.length ?? 0;
  return (
    <Link
      to="/app/reports/cash-flow"
      className={`block no-underline text-inherit bg-white dark:bg-slate-800 rounded-lg border shadow-sm px-3 py-3 hover:border-slate-300 dark:hover:border-slate-600 transition-colors ${
        shortfall > 0
          ? 'border-amber-200 dark:border-amber-800'
          : 'border-slate-200/80 dark:border-slate-700'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-1.5 rounded-md shrink-0 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300 [&>svg]:w-4 [&>svg]:h-4">
            <LuTrendingUp />
          </div>
          <div className="min-w-0">
            <AppText
              variant="label"
              className="text-xs"
              text={
                shortfall > 0
                  ? `13-week cash forecast · ${shortfall} shortfall week${shortfall === 1 ? '' : 's'}`
                  : '13-week cash forecast'
              }
            />
            <AppText variant="value" className="text-base leading-tight font-semibold">
              {loading && !forecast
                ? '—'
                : forecast
                  ? formatCurrency(forecast.closingCash, currency)
                  : '—'}
            </AppText>
            {forecast && (
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Lowest {formatCurrency(forecast.minimumCash, currency)} · from{' '}
                {formatCurrency(forecast.openingCash, currency)}
              </p>
            )}
          </div>
        </div>
        <p className="ml-auto text-[11px] text-slate-400 dark:text-slate-500">
          Cash flow forecast · view
        </p>
      </div>
    </Link>
  );
}

export default DashboardCashForecastTile;

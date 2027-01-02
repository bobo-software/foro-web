import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { LuChevronDown, LuChevronRight, LuCircleAlert, LuDownload } from 'react-icons/lu';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import cashFlowForecastService from '@/services/cashFlowForecastService';
import type { CashFlowForecast, ForecastScenario, ForecastWeek } from '@/types/cashFlowForecast';
import { formatCurrency } from '@/utils/currency';
import { downloadCsvFile } from '@/utils/csvDownload';
import { buildCashFlowForecastCsv, cashFlowForecastFilename } from '@/utils/cashFlowForecastCsv';
import { localDateISO } from '@/utils/localDateISO';
import { ReportsTabs } from './ReportsTabs';

const SCENARIOS: { value: ForecastScenario; label: string }[] = [
  { value: 'best', label: 'Best' },
  { value: 'expected', label: 'Expected' },
  { value: 'worst', label: 'Worst' },
];

function formatShortDate(value: string): string {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function formatWeekRange(week: ForecastWeek): string {
  return `${formatShortDate(week.weekStart)} – ${formatShortDate(week.weekEnd)}`;
}

function ClosingCashChart({ forecast }: { forecast: CashFlowForecast }) {
  const values = forecast.weeks.map((week) => week.closingCash);
  const all = [0, forecast.openingCash, ...values];
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const pad = (max - min) * 0.1;
  min -= pad;
  max += pad;
  const W = 720;
  const H = 210;
  const left = 16;
  const right = 16;
  const top = 16;
  const bottom = 26;
  const innerW = W - left - right;
  const innerH = H - top - bottom;
  const count = forecast.weeks.length;
  const xAt = (index: number) =>
    left + (count <= 1 ? innerW / 2 : (index * innerW) / (count - 1));
  const yAt = (value: number) => top + ((max - value) / (max - min)) * innerH;
  const zeroY = yAt(0);
  const points = forecast.weeks
    .map((week, index) => `${xAt(index)},${yAt(week.closingCash)}`)
    .join(' ');
  const lastIndex = Math.max(0, count - 1);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          Weekly closing cash
        </h3>
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          {formatCurrency(forecast.openingCash, forecast.currency)} →{' '}
          {formatCurrency(forecast.closingCash, forecast.currency)}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-52 w-full"
        role="img"
        aria-label="Weekly projected closing cash"
      >
        <line
          x1={left}
          x2={W - right}
          y1={zeroY}
          y2={zeroY}
          stroke="currentColor"
          className="text-slate-300 dark:text-slate-600"
          strokeDasharray="4 4"
        />
        <text
          x={W - right}
          y={zeroY - 4}
          textAnchor="end"
          className="fill-slate-400 text-[10px]"
        >
          0
        </text>
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
          className={
            forecast.belowZeroWeeks.length > 0
              ? 'text-amber-500 dark:text-amber-400'
              : 'text-indigo-600 dark:text-indigo-400'
          }
          points={points}
        />
        {forecast.weeks.map((week, index) => (
          <g key={week.week}>
            <circle
              cx={xAt(index)}
              cy={yAt(week.closingCash)}
              r={week.belowZero ? 4.5 : 3}
              className={
                week.belowZero
                  ? 'fill-red-500 stroke-white dark:stroke-slate-800'
                  : 'fill-indigo-600 stroke-white dark:stroke-slate-800 dark:fill-indigo-400'
              }
              strokeWidth={1.5}
            />
            <title>
              Week {week.week}: {formatCurrency(week.closingCash, forecast.currency)}
            </title>
          </g>
        ))}
        {forecast.belowZeroWeeks.length > 0 && (
          <line
            x1={left}
            x2={W - right}
            y1={yAt(forecast.minimumCash)}
            y2={yAt(forecast.minimumCash)}
            stroke="currentColor"
            className="text-red-400"
            strokeDasharray="2 4"
          />
        )}
        <text x={left} y={H - 8} className="fill-slate-400 text-[10px]">
          W1 · {formatShortDate(forecast.weeks[0]?.weekStart ?? forecast.startDate)}
        </text>
        <text x={W - right} y={H - 8} textAnchor="end" className="fill-slate-400 text-[10px]">
          W{forecast.weeks[lastIndex]?.week ?? count} ·{' '}
          {formatShortDate(forecast.weeks[lastIndex]?.weekEnd ?? forecast.endDate)}
        </text>
      </svg>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span>Inflow items are collected at due date + collection lag; outflows are paid on due date.</span>
        {forecast.belowZeroWeeks.length > 0 && (
          <span className="font-medium text-red-600 dark:text-red-400">
            Red points are weeks closing below zero.
          </span>
        )}
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  tone = 'default',
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: 'default' | 'warning' | 'critical';
}) {
  const valueCls =
    tone === 'critical'
      ? 'text-red-600 dark:text-red-400'
      : tone === 'warning'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-slate-800 dark:text-slate-100';
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${valueCls}`}>{value}</p>
      {detail && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{detail}</p>}
    </div>
  );
}

function ItemList({
  title,
  items,
  currency,
}: {
  title: string;
  items: ForecastWeek['inflowItems'];
  currency: string;
}) {
  return (
    <div>
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
        {title}
      </p>
      {items.length === 0 ? (
        <p className="text-xs text-slate-400">None</p>
      ) : (
        <ul className="space-y-1">
          {items.map((item, index) => (
            <li
              key={`${item.source}-${item.label}-${item.date}-${index}`}
              className="flex items-start justify-between gap-3 text-xs"
            >
              <span className="min-w-0 text-slate-600 dark:text-slate-300">
                <span className="text-slate-400">{formatShortDate(item.date)}</span> ·{' '}
                {item.label}
              </span>
              <span className="shrink-0 font-medium tabular-nums text-slate-800 dark:text-slate-100">
                {formatCurrency(item.amount, currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CashFlowForecastPage() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [startDate, setStartDate] = useState(() => localDateISO());
  const [weeks, setWeeks] = useState(13);
  const [scenario, setScenario] = useState<ForecastScenario>('expected');
  const [delayDays, setDelayDays] = useState(0);
  const [forecast, setForecast] = useState<CashFlowForecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedWeek, setExpandedWeek] = useState<number | null>(null);

  useEffect(() => {
    if (businessId == null) {
      setForecast(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      cashFlowForecastService
        .getForecast(Number(businessId), {
          startDate,
          weeks,
          scenario,
          collectionDelayDays: delayDays,
        })
        .then((next) => {
          if (cancelled) return;
          setForecast(next);
          setError(null);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : 'Failed to load the cash flow forecast');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [businessId, startDate, weeks, scenario, delayDays]);

  const handleExport = () => {
    if (!forecast) return;
    downloadCsvFile(cashFlowForecastFilename(forecast), buildCashFlowForecastCsv(forecast));
    toast.success('Cash flow forecast CSV downloaded');
  };

  const bySource = useMemo(() => {
    if (!forecast) return { inflows: [], outflows: [] };
    return {
      inflows: forecast.bySource.filter((row) => row.direction === 'inflow'),
      outflows: forecast.bySource.filter((row) => row.direction === 'outflow'),
    };
  }, [forecast]);

  if (businessId == null) {
    return (
      <div className="space-y-3">
        <ReportsTabs />
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          Select a business to view its cash flow forecast.
        </div>
      </div>
    );
  }

  const currency = forecast?.currency ?? 'ZAR';

  return (
    <div className="space-y-4">
      <ReportsTabs />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
            Cash flow forecast
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Weekly projected closing cash from open invoices, bills, recurring items, payroll, VAT
            and provisional tax.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={!forecast}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <LuDownload size={14} />
          Export CSV
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="grid gap-4 lg:grid-cols-4">
          <AppInputLabeled
            label="Start date"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Horizon
            </label>
            <select
              value={weeks}
              onChange={(event) => setWeeks(Number(event.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value={8}>8 weeks</option>
              <option value={13}>13 weeks</option>
              <option value={26}>26 weeks</option>
            </select>
          </div>
          <div className="lg:col-span-2">
            <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Scenario
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SCENARIOS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setScenario(option.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    scenario === option.value
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700/50'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="lg:col-span-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="collection-delay"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Extra collection delay: +{delayDays} day{delayDays === 1 ? '' : 's'}
              </label>
              {loading && (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  Updating forecast…
                </span>
              )}
            </div>
            <input
              id="collection-delay"
              type="range"
              min={0}
              max={60}
              step={1}
              value={delayDays}
              onChange={(event) => setDelayDays(Number(event.target.value))}
              className="mt-2 w-full accent-indigo-600"
            />
          </div>
        </div>
        {forecast && (
          <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-700 dark:text-slate-400">
            {forecast.parameters.scenarioLabel}: {forecast.parameters.scenarioDescription} Historical
            collection lag {forecast.parameters.historicalCollectionLagDays} day
            {Math.abs(forecast.parameters.historicalCollectionLagDays) === 1 ? '' : 's'} ·
            effective lag {forecast.parameters.effectiveCollectionLagDays} day
            {forecast.parameters.effectiveCollectionLagDays === 1 ? '' : 's'} · collection rate{' '}
            {Math.round(forecast.parameters.collectionRate * 100)}% · outflow buffer{' '}
            {forecast.parameters.outflowBufferPct}%.
          </p>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {!forecast ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          {loading ? 'Building forecast…' : 'No forecast available.'}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <SummaryCard
              label="Opening cash"
              value={formatCurrency(forecast.openingCash, currency)}
              detail={`Ledger bank cash at ${forecast.startDate}`}
            />
            <SummaryCard
              label={`Closing cash (week ${forecast.weeks.length})`}
              value={formatCurrency(forecast.closingCash, currency)}
              detail={`Net change ${formatCurrency(forecast.netChange, currency)}`}
            />
            <SummaryCard
              label="Lowest projected cash"
              value={formatCurrency(forecast.minimumCash, currency)}
              tone={forecast.minimumCash < 0 ? 'critical' : 'default'}
              detail={
                forecast.minimumCash < 0
                  ? `Shortfall ${formatCurrency(Math.abs(forecast.minimumCash), currency)}`
                  : 'Never goes below zero'
              }
            />
            <SummaryCard
              label="Shortfall weeks"
              value={`${forecast.belowZeroWeeks.length}`}
              tone={forecast.belowZeroWeeks.length > 0 ? 'warning' : 'default'}
              detail={
                forecast.belowZeroWeeks.length > 0
                  ? `Weeks ${forecast.belowZeroWeeks.join(', ')} close below zero`
                  : 'All weeks stay positive'
              }
            />
          </div>

          {forecast.warnings.length > 0 && (
            <div className="space-y-1.5">
              {forecast.warnings.map((warning) => (
                <div
                  key={warning.week}
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
                >
                  <LuCircleAlert size={14} className="mt-0.5 shrink-0" />
                  <span>
                    <span className="font-semibold">Week {warning.week}</span> (
                    {formatShortDate(warning.weekStart)} – {formatShortDate(warning.weekEnd)}) closes
                    at {formatCurrency(warning.closingCash, currency)} — shortfall of{' '}
                    {formatCurrency(warning.shortfall, currency)}.
                  </span>
                </div>
              ))}
            </div>
          )}

          <ClosingCashChart forecast={forecast} />

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Expected inflows by source
              </h3>
              {bySource.inflows.length === 0 ? (
                <p className="text-xs text-slate-400">No expected inflows in this horizon.</p>
              ) : (
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {bySource.inflows.map((row) => (
                    <li key={row.source} className="flex justify-between gap-3">
                      <span>
                        {row.label} <span className="text-slate-400">({row.count})</span>
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(row.amount, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Expected outflows by source
              </h3>
              {bySource.outflows.length === 0 ? (
                <p className="text-xs text-slate-400">No expected outflows in this horizon.</p>
              ) : (
                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {bySource.outflows.map((row) => (
                    <li key={row.source} className="flex justify-between gap-3">
                      <span>
                        {row.label} <span className="text-slate-400">({row.count})</span>
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatCurrency(row.amount, currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
              Week-by-week forecast
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2">Week</th>
                    <th className="px-3 py-2">Dates</th>
                    <th className="px-3 py-2 text-right">Opening</th>
                    <th className="px-3 py-2 text-right">Inflows</th>
                    <th className="px-3 py-2 text-right">Outflows</th>
                    <th className="px-3 py-2 text-right">Net</th>
                    <th className="px-3 py-2 text-right">Closing</th>
                  </tr>
                </thead>
                <tbody className="text-slate-600 dark:text-slate-300">
                  {forecast.weeks.map((week) => {
                    const expanded = expandedWeek === week.week;
                    return (
                      <WeekRows
                        key={week.week}
                        week={week}
                        expanded={expanded}
                        currency={currency}
                        onToggle={() => setExpandedWeek(expanded ? null : week.week)}
                      />
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {forecast.cashAccounts.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Ledger cash accounts included
              </h3>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                {forecast.cashAccounts.map((account) => (
                  <li key={account.accountId}>
                    {account.code} {account.name}:{' '}
                    <span className="font-medium tabular-nums">
                      {formatCurrency(account.balance, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {forecast.notes.length > 0 && (
            <ul className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
              {forecast.notes.map((note) => (
                <li key={note}>• {note}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function WeekRows({
  week,
  expanded,
  currency,
  onToggle,
}: {
  week: ForecastWeek;
  expanded: boolean;
  currency: string;
  onToggle: () => void;
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40 ${
          week.belowZero ? 'bg-red-50/70 dark:bg-red-950/20' : ''
        }`}
      >
        <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-100">
          <span className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={`${expanded ? 'Hide' : 'Show'} week ${week.week} items`}
              onClick={(event) => {
                event.stopPropagation();
                onToggle();
              }}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {expanded ? <LuChevronDown size={13} /> : <LuChevronRight size={13} />}
            </button>
            W{week.week}
          </span>
        </td>
        <td className="px-3 py-1.5 whitespace-nowrap">{formatWeekRange(week)}</td>
        <td className="px-3 py-1.5 text-right tabular-nums">
          {formatCurrency(week.openingCash, currency)}
        </td>
        <td className="px-3 py-1.5 text-right tabular-nums text-emerald-700 dark:text-emerald-400">
          {formatCurrency(week.inflows, currency)}
        </td>
        <td className="px-3 py-1.5 text-right tabular-nums text-rose-700 dark:text-rose-400">
          {formatCurrency(week.outflows, currency)}
        </td>
        <td
          className={`px-3 py-1.5 text-right tabular-nums ${
            week.net < 0
              ? 'text-rose-700 dark:text-rose-400'
              : 'text-emerald-700 dark:text-emerald-400'
          }`}
        >
          {formatCurrency(week.net, currency)}
        </td>
        <td
          className={`px-3 py-1.5 text-right font-semibold tabular-nums ${
            week.belowZero ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-100'
          }`}
        >
          {formatCurrency(week.closingCash, currency)}
        </td>
      </tr>
      {expanded && (
        <tr className="border-t border-slate-100 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/30">
          <td colSpan={7} className="px-4 py-3">
            <div className="grid gap-4 md:grid-cols-2">
              <ItemList title="Inflows" items={week.inflowItems} currency={currency} />
              <ItemList title="Outflows" items={week.outflowItems} currency={currency} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default CashFlowForecastPage;

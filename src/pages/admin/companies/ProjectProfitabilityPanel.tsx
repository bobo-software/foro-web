import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { LuDownload } from 'react-icons/lu';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import projectProfitabilityService from '@/services/projectProfitabilityService';
import type { ProjectProfitabilityReport } from '@/types/projectProfitability';
import { formatCurrency } from '@/utils/currency';
import { downloadCsvFile } from '@/utils/csvDownload';
import {
  buildProjectProfitabilityCsv,
  projectProfitabilityFilename,
} from '@/utils/projectProfitabilityCsv';
import { localDateISO } from '@/utils/localDateISO';

function monthBounds(): { start: string; end: string } {
  const today = localDateISO();
  const [year, month] = today.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  return { start: `${ym}-01`, end: `${ym}-${String(lastDay).padStart(2, '0')}` };
}

function fmtPct(value: number | null): string {
  return value == null ? '—' : `${value.toFixed(1)}%`;
}

export function ProjectProfitabilityPanel({
  businessId,
  projectId,
}: {
  businessId: number;
  projectId: number;
}) {
  const initial = monthBounds();
  const [periodStart, setPeriodStart] = useState(initial.start);
  const [periodEnd, setPeriodEnd] = useState(initial.end);
  const [report, setReport] = useState<ProjectProfitabilityReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!periodStart || !periodEnd) return;
    if (periodEnd < periodStart) {
      setError('Period end must be on or after period start');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setReport(
        await projectProfitabilityService.getReport(businessId, {
          periodStart,
          periodEnd,
          projectId,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load project profitability');
    } finally {
      setLoading(false);
    }
  }, [businessId, projectId, periodStart, periodEnd]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExport = () => {
    if (!report) return;
    downloadCsvFile(
      projectProfitabilityFilename(report.periodStart, report.periodEnd),
      buildProjectProfitabilityCsv(report),
    );
    toast.success('Project profitability CSV downloaded');
  };

  const project = report?.selected ?? null;
  const currency = report?.currency ?? 'ZAR';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AppInputLabeled
            label="Period start"
            type="date"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
          />
          <AppInputLabeled
            label="Period end"
            type="date"
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
          />
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={!report || !project}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <LuDownload size={14} />
          Export CSV
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {!report || !project ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          {loading ? 'Loading project profitability…' : 'No profitability data for this project.'}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Revenue
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {formatCurrency(project.revenue, currency)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Costs (COGS + direct)
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {formatCurrency(project.totalCosts, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                COGS {formatCurrency(project.cogs, currency)} · Direct{' '}
                {formatCurrency(project.directCosts, currency)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Gross profit
              </p>
              <p
                className={`mt-1 text-xl font-semibold tabular-nums ${
                  project.grossProfit < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {formatCurrency(project.grossProfit, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Margin {fmtPct(project.grossMarginPct)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Hours logged
              </p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {project.hours.toFixed(2)} h
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Billable {project.billableHours.toFixed(2)} h · Eff. rate{' '}
                {project.effectiveHourlyRate != null
                  ? `${formatCurrency(project.effectiveHourlyRate, currency)}/h`
                  : '—'}
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-700 dark:bg-slate-800">
              <p className="font-semibold uppercase tracking-wide text-slate-400">WIP</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {formatCurrency(project.wip, currency)}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Billable hours at budget rate less revenue, floored at 0
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-700 dark:bg-slate-800">
              <p className="font-semibold uppercase tracking-wide text-slate-400">Budget hours</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {project.budgetHours != null ? `${project.budgetHours.toFixed(2)} h` : '—'}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Used {fmtPct(project.budgetUtilisationPct)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs dark:border-slate-700 dark:bg-slate-800">
              <p className="font-semibold uppercase tracking-wide text-slate-400">Budget amount</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {project.budgetAmount != null
                  ? formatCurrency(project.budgetAmount, currency)
                  : '—'}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Project {project.code ? `${project.code} · ` : ''}
                {project.status ?? 'active'}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
              Ledger accounts in this project
            </div>
            {project.accounts.length === 0 ? (
              <p className="px-4 py-4 text-sm text-slate-500 dark:text-slate-400">
                No project-allocated income or expense lines in this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                    <tr>
                      <th className="px-4 py-1.5">Account</th>
                      <th className="px-4 py-1.5">Type</th>
                      <th className="px-4 py-1.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-600 dark:text-slate-300">
                    {project.accounts.map((line) => (
                      <tr
                        key={line.accountId}
                        className="border-t border-slate-100 dark:border-slate-700"
                      >
                        <td className="px-4 py-1.5">
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {line.code}
                          </span>{' '}
                          {line.name}
                        </td>
                        <td className="px-4 py-1.5 capitalize">{line.type}</td>
                        <td className="px-4 py-1.5 text-right tabular-nums">
                          {formatCurrency(line.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {report.notes.length > 0 && (
            <ul className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
              {report.notes.map((note) => (
                <li key={note}>• {note}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

export default ProjectProfitabilityPanel;

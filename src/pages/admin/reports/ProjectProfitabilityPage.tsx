import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuDownload } from 'react-icons/lu';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import projectProfitabilityService from '@/services/projectProfitabilityService';
import type { ProjectProfitabilityReport } from '@/types/projectProfitability';
import { formatCurrency } from '@/utils/currency';
import { downloadCsvFile } from '@/utils/csvDownload';
import {
  buildProjectProfitabilityCsv,
  projectProfitabilityFilename,
} from '@/utils/projectProfitabilityCsv';
import { localDateISO } from '@/utils/localDateISO';
import { ReportsTabs } from './ReportsTabs';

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

function fmtHours(value: number): string {
  return `${value.toFixed(2)} h`;
}

function StatCard({
  label,
  value,
  detail,
  tone = 'default',
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: 'default' | 'warning' | 'critical' | 'good';
}) {
  const toneCls =
    tone === 'critical'
      ? 'text-red-600 dark:text-red-400'
      : tone === 'warning'
        ? 'text-amber-700 dark:text-amber-300'
        : tone === 'good'
          ? 'text-emerald-700 dark:text-emerald-300'
          : 'text-slate-800 dark:text-slate-100';
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${toneCls}`}>{value}</p>
      {detail && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{detail}</p>}
    </div>
  );
}

export function ProjectProfitabilityPage() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const bounds = monthBounds();
  const [periodStart, setPeriodStart] = useState(bounds.start);
  const [periodEnd, setPeriodEnd] = useState(bounds.end);
  const [report, setReport] = useState<ProjectProfitabilityReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    if (businessId == null || !periodStart || !periodEnd) {
      setReport(null);
      return;
    }
    if (periodEnd < periodStart) {
      setError('Period end must be on or after period start');
      setReport(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setReport(
        await projectProfitabilityService.getReport(Number(businessId), { periodStart, periodEnd }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load project profitability');
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [businessId, periodStart, periodEnd]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExport = () => {
    if (!report) return;
    downloadCsvFile(
      projectProfitabilityFilename(report.periodStart, report.periodEnd),
      buildProjectProfitabilityCsv(report),
    );
    toast.success('Project profitability CSV downloaded');
  };

  if (businessId == null) {
    return (
      <div className="space-y-3">
        <ReportsTabs />
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          Select a business to view project profitability.
        </div>
      </div>
    );
  }

  const currency = report?.currency ?? 'ZAR';
  const unassigned = report?.unassigned;
  const hasUnassigned =
    unassigned != null && (unassigned.totalCosts !== 0 || unassigned.revenue !== 0);

  return (
    <div className="space-y-4">
      <ReportsTabs />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
            Project profitability
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Revenue, costs, margin, hours and WIP per project from the synced ledger and time
            entries. Unassigned ledger lines are shown separately so totals reconcile.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={!report}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <LuDownload size={14} />
          Export CSV
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
          <div className="flex items-end sm:col-span-2">
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              {loading ? 'Updating report…' : report ? `Generated ${report.generatedAt}` : ''}
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {!report ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          {loading ? 'Loading project profitability…' : 'No report available.'}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              label="Revenue"
              value={formatCurrency(report.totals.revenue, currency)}
              detail={`${report.projects.length} project(s)`}
            />
            <StatCard
              label="Total costs"
              value={formatCurrency(report.totals.totalCosts, currency)}
              detail={`COGS ${formatCurrency(report.totals.cogs, currency)} · Direct ${formatCurrency(report.totals.directCosts, currency)}`}
            />
            <StatCard
              label="Gross profit"
              value={formatCurrency(report.totals.grossProfit, currency)}
              tone={report.totals.grossProfit < 0 ? 'critical' : 'good'}
              detail={`Margin ${fmtPct(report.totals.grossMarginPct)}`}
            />
            <StatCard
              label="Hours logged"
              value={fmtHours(report.totals.hours)}
              detail={`Billable ${fmtHours(report.totals.billableHours)} · Eff. rate ${
                report.totals.effectiveHourlyRate != null
                  ? formatCurrency(report.totals.effectiveHourlyRate, currency)
                  : '—'
              }/h`}
            />
            <StatCard
              label="WIP"
              value={formatCurrency(report.totals.wip, currency)}
              detail="Billable hours at budget rate less revenue (floored at 0)"
            />
          </div>

          {hasUnassigned && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
              <span className="font-semibold">Unassigned ledger lines:</span>{' '}
              revenue {formatCurrency(unassigned!.revenue, currency)}, costs{' '}
              {formatCurrency(unassigned!.totalCosts, currency)}. They are listed separately in the
              table so project totals still reconcile to the ledger.
            </div>
          )}

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
              Portfolio comparison
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                  <tr>
                    <th className="px-3 py-2">Project</th>
                    <th className="px-3 py-2 text-right">Revenue</th>
                    <th className="px-3 py-2 text-right">COGS</th>
                    <th className="px-3 py-2 text-right">Direct costs</th>
                    <th className="px-3 py-2 text-right">Gross profit</th>
                    <th className="px-3 py-2 text-right">Margin</th>
                    <th className="px-3 py-2 text-right">Hours</th>
                    <th className="px-3 py-2 text-right">Eff. rate</th>
                    <th className="px-3 py-2 text-right">WIP</th>
                    <th className="px-3 py-2 text-right">Budget used</th>
                  </tr>
                </thead>
                <tbody className="text-slate-600 dark:text-slate-300">
                  {report.projects.map((project) => {
                    const canLink = project.projectId != null && project.companyId != null;
                    return (
                      <tr
                        key={project.projectId ?? project.name}
                        className="border-t border-slate-100 dark:border-slate-700"
                      >
                        <td className="px-3 py-1.5">
                          {canLink ? (
                            <Link
                              to={`/app/companies/${project.companyId}/projects/${project.projectId}?tab=profitability`}
                              className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              {project.name}
                            </Link>
                          ) : (
                            <span className="font-medium text-slate-800 dark:text-slate-100">
                              {project.name}
                            </span>
                          )}
                          {project.code && (
                            <span className="ml-1.5 text-slate-400">{project.code}</span>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatCurrency(project.revenue, currency)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatCurrency(project.cogs, currency)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatCurrency(project.directCosts, currency)}
                        </td>
                        <td
                          className={`px-3 py-1.5 text-right font-medium tabular-nums ${
                            project.grossProfit < 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {formatCurrency(project.grossProfit, currency)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {fmtPct(project.grossMarginPct)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {fmtHours(project.hours)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {project.effectiveHourlyRate != null
                            ? formatCurrency(project.effectiveHourlyRate, currency)
                            : '—'}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatCurrency(project.wip, currency)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {project.budgetUtilisationPct != null
                            ? `${project.budgetUtilisationPct.toFixed(1)}%`
                            : '—'}
                        </td>
                      </tr>
                    );
                  })}
                  {hasUnassigned && (
                    <tr className="border-t border-amber-200 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-950/20">
                      <td className="px-3 py-1.5 font-medium text-amber-900 dark:text-amber-200">
                        Unassigned (no project)
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {formatCurrency(unassigned!.revenue, currency)}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {formatCurrency(unassigned!.cogs, currency)}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {formatCurrency(unassigned!.directCosts, currency)}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {formatCurrency(unassigned!.grossProfit, currency)}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">—</td>
                      <td className="px-3 py-1.5 text-right">—</td>
                      <td className="px-3 py-1.5 text-right">—</td>
                      <td className="px-3 py-1.5 text-right">—</td>
                      <td className="px-3 py-1.5 text-right">—</td>
                    </tr>
                  )}
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-800 dark:border-slate-600 dark:bg-slate-900/40 dark:text-slate-100">
                    <td className="px-3 py-2">Total (reconciles to ledger)</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatCurrency(report.totals.revenue, currency)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatCurrency(report.totals.cogs, currency)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatCurrency(report.totals.directCosts, currency)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatCurrency(report.totals.grossProfit, currency)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {fmtPct(report.totals.grossMarginPct)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {fmtHours(report.totals.hours)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {report.totals.effectiveHourlyRate != null
                        ? formatCurrency(report.totals.effectiveHourlyRate, currency)
                        : '—'}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatCurrency(report.totals.wip, currency)}
                    </td>
                    <td className="px-3 py-2" />
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            <p>
              Ledger revenue {formatCurrency(report.reconciliation.ledgerRevenue, currency)} = projects{' '}
              {formatCurrency(report.reconciliation.projectsRevenue, currency)} + unassigned{' '}
              {formatCurrency(report.reconciliation.unassignedRevenue, currency)} (variance{' '}
              {formatCurrency(report.reconciliation.revenueVariance, currency)}). Ledger costs{' '}
              {formatCurrency(report.reconciliation.ledgerCosts, currency)} = projects{' '}
              {formatCurrency(report.reconciliation.projectsCosts, currency)} + unassigned{' '}
              {formatCurrency(report.reconciliation.unassignedCosts, currency)} (variance{' '}
              {formatCurrency(report.reconciliation.costVariance, currency)}).
            </p>
            {report.notes.length > 0 && (
              <ul className="mt-2 space-y-0.5">
                {report.notes.map((note) => (
                  <li key={note}>• {note}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default ProjectProfitabilityPage;

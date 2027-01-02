import type { ProjectProfitabilityReport } from '../types/projectProfitability';
import { buildCsvLines } from './csvDownload';

export function projectProfitabilityFilename(
  periodStart: string,
  periodEnd: string,
): string {
  return `foro-project-profitability-${periodStart}-to-${periodEnd}.csv`;
}

export function buildProjectProfitabilityCsv(report: ProjectProfitabilityReport): string {
  const headers = [
    'Project',
    'Code',
    'Status',
    'Revenue',
    'COGS',
    'Direct costs',
    'Total costs',
    'Gross profit',
    'Gross margin %',
    'Hours',
    'Billable hours',
    'Effective hourly rate',
    'WIP',
    'Budget hours',
    'Budget amount',
    'Budget utilisation %',
  ];
  const row = (p: ProjectProfitabilityReport['projects'][number], name = p.name) => [
    name,
    p.code ?? '',
    p.status ?? '',
    p.revenue.toFixed(2),
    p.cogs.toFixed(2),
    p.directCosts.toFixed(2),
    p.totalCosts.toFixed(2),
    p.grossProfit.toFixed(2),
    p.grossMarginPct != null ? p.grossMarginPct.toFixed(2) : '',
    p.hours.toFixed(2),
    p.billableHours.toFixed(2),
    p.effectiveHourlyRate != null ? p.effectiveHourlyRate.toFixed(2) : '',
    p.wip.toFixed(2),
    p.budgetHours != null ? p.budgetHours.toFixed(2) : '',
    p.budgetAmount != null ? p.budgetAmount.toFixed(2) : '',
    p.budgetUtilisationPct != null ? p.budgetUtilisationPct.toFixed(2) : '',
  ];
  const rows = [
    ...report.projects.map((p) => row(p)),
    row(report.unassigned, 'Unassigned'),
    [
      'Total',
      '',
      '',
      report.totals.revenue.toFixed(2),
      report.totals.cogs.toFixed(2),
      report.totals.directCosts.toFixed(2),
      report.totals.totalCosts.toFixed(2),
      report.totals.grossProfit.toFixed(2),
      report.totals.grossMarginPct != null ? report.totals.grossMarginPct.toFixed(2) : '',
      report.totals.hours.toFixed(2),
      report.totals.billableHours.toFixed(2),
      report.totals.effectiveHourlyRate != null
        ? report.totals.effectiveHourlyRate.toFixed(2)
        : '',
      report.totals.wip.toFixed(2),
      '',
      '',
      '',
    ],
  ];
  return buildCsvLines(headers, rows);
}

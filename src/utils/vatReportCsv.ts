import type { VatReport } from '../types/vatReport';
import { buildCsvLines } from './csvDownload';
import { buildVat201WorkingPaper, VAT201_WORKING_PAPER_DISCLAIMER } from './vat201WorkingPaper';

export function vatReportFilename(periodStart: string, periodEnd: string): string {
  return `foro-vat201-working-paper-${periodStart}-to-${periodEnd}.csv`;
}

/** VAT201 field-mapped working paper for manual capture on eFiling (not an upload file). */
export function buildVat201Csv(report: VatReport): string {
  const { officialRows, memoRows } = buildVat201WorkingPaper(report);
  return buildCsvLines(
    ['Field', 'Description', 'Amount', 'Notes'],
    [
      [VAT201_WORKING_PAPER_DISCLAIMER, '', '', ''],
      ['Period', `${report.periodStart} to ${report.periodEnd}`, '', ''],
      ['Currency', report.currency, '', ''],
      ['', '', '', ''],
      ...officialRows.map((row) => [
        row.field,
        row.description,
        row.amount.toFixed(2),
        row.note,
      ]),
      ['', '', '', ''],
      ['Memo', 'Internal working-paper lines (not official VAT201 fields)', '', ''],
      ...memoRows.map((row) => [
        row.field,
        row.description,
        row.amount.toFixed(2),
        row.note,
      ]),
    ],
  );
}

import type { AgedBucket, AgedReport, AgedSection } from '../types/agedReport';
import { AGED_BUCKETS } from '../types/agedReport';
import { buildCsvLines } from './csvDownload';
import { AGED_BUCKET_LABELS } from './agedReport';

const SECTION_LABEL: Record<'debtors' | 'creditors', string> = {
  debtors: 'Debtor',
  creditors: 'Creditor',
};

function sectionRows(section: AgedSection, type: 'debtors' | 'creditors'): unknown[][] {
  const rows: unknown[][] = section.rows.map((row) => [
    SECTION_LABEL[type],
    row.name,
    row.currency,
    ...AGED_BUCKETS.map((bucket) => row[bucket].toFixed(2)),
    row.total.toFixed(2),
  ]);
  for (const total of section.currencyTotals) {
    rows.push([
      SECTION_LABEL[type],
      'Total',
      total.currency,
      ...AGED_BUCKETS.map((bucket) => total[bucket].toFixed(2)),
      total.total.toFixed(2),
    ]);
  }
  return rows;
}

/** Summary rows (one per party per currency, plus a total row per currency) for both sides. */
export function buildAgedReportCsv(report: AgedReport): string {
  const headers = [
    'Type',
    'Party',
    'Currency',
    ...AGED_BUCKETS.map((bucket: AgedBucket) => AGED_BUCKET_LABELS[bucket]),
    'Total',
  ];
  return buildCsvLines(headers, [
    ...sectionRows(report.debtors, 'debtors'),
    ...sectionRows(report.creditors, 'creditors'),
  ]);
}

export function agedReportFilename(asOf: string): string {
  return `foro-aged-debtors-creditors-${asOf}.csv`;
}

/** Per-side CSV files matching the attachments emailed by the statement pack. */
export function buildAgedSectionCsv(section: AgedSection): string {
  const headers = ['Party', 'Currency', ...AGED_BUCKETS.map((bucket) => AGED_BUCKET_LABELS[bucket]), 'Total'];
  return buildCsvLines(
    headers,
    section.rows.map((row) => [
      row.name,
      row.currency,
      ...AGED_BUCKETS.map((bucket) => row[bucket].toFixed(2)),
      row.total.toFixed(2),
    ]),
  );
}

export function agedDebtorsCsvFilename(asOf: string): string {
  return `foro-aged-debtors-${asOf}.csv`;
}

export function agedCreditorsCsvFilename(asOf: string): string {
  return `foro-aged-creditors-${asOf}.csv`;
}

export function buildAgedDebtorsCsv(report: AgedReport): string {
  return buildAgedSectionCsv(report.debtors);
}

export function buildAgedCreditorsCsv(report: AgedReport): string {
  return buildAgedSectionCsv(report.creditors);
}

import type { AgedBucket, AgedSection } from '../types/agedReport';

export const AGED_BUCKET_LABELS: Record<AgedBucket, string> = {
  current: 'Current',
  d1_30: '1–30 days',
  d31_60: '31–60 days',
  d61_90: '61–90 days',
  d90_plus: '90+ days',
};

export const AGED_OVERDUE_BUCKETS: AgedBucket[] = ['d1_30', 'd31_60', 'd61_90', 'd90_plus'];

export function sumBuckets(
  row: Partial<Record<AgedBucket, number>>,
  buckets: AgedBucket[],
): number {
  const total = buckets.reduce((sum, bucket) => sum + (row[bucket] ?? 0), 0);
  return Math.round(total * 100) / 100;
}

export function agedOverdueTotal(row: Partial<Record<AgedBucket, number>>): number {
  return sumBuckets(row, AGED_OVERDUE_BUCKETS);
}

/** First currency total, preferring ZAR when a business has mixed currencies. */
export function primaryCurrencyTotal(section: AgedSection) {
  return (
    section.currencyTotals.find((row) => row.currency === 'ZAR') ??
    section.currencyTotals[0] ??
    null
  );
}

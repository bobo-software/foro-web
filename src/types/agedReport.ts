export type AgedBucket = 'current' | 'd1_30' | 'd31_60' | 'd61_90' | 'd90_plus';

export const AGED_BUCKETS: AgedBucket[] = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus'];

export interface AgedBucketAmounts {
  current: number;
  d1_30: number;
  d31_60: number;
  d61_90: number;
  d90_plus: number;
}

export interface AgedDocumentRow {
  id: number;
  documentNumber: string;
  issueDate: string;
  dueDate: string;
  total: number;
  paid: number;
  credited: number;
  remaining: number;
  daysOverdue: number;
  bucket: AgedBucket;
}

export interface AgedPartyRow extends AgedBucketAmounts {
  key: string;
  partyId: number | null;
  name: string;
  currency: string;
  total: number;
  documents: AgedDocumentRow[];
}

export interface AgedCurrencyTotal extends AgedBucketAmounts {
  currency: string;
  total: number;
}

export interface AgedSection {
  rows: AgedPartyRow[];
  currencyTotals: AgedCurrencyTotal[];
}

export interface AgedReport {
  businessId: number;
  asOf: string;
  generatedAt: string;
  buckets: AgedBucket[];
  debtors: AgedSection;
  creditors: AgedSection;
}

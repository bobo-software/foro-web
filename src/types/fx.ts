export interface FxSettings {
  businessId: number;
  baseCurrency: string;
  currencies: string[];
  rateCount: number;
  latestRateDate: string | null;
}

export interface FxRate {
  id: number;
  businessId: number;
  fromCurrency: string;
  toCurrency: string;
  rate: number;
  rateDate: string;
  source: string;
  createdAt: string;
  updatedAt: string;
}

export interface FxRevaluationExposure {
  documentType: 'invoice' | 'bill';
  documentId: number;
  documentNumber: string;
  party: string;
  currency: string;
  issueDate: string;
  documentRate: number;
  closingRate: number;
  remainingForeign: number;
  carryingBase: number;
  revaluedBase: number;
  difference: number;
  gain: number;
  loss: number;
}

export interface FxRevaluationPreview {
  businessId: number;
  asOf: string;
  baseCurrency: string;
  exposures: FxRevaluationExposure[];
  totals: {
    carryingBase: number;
    revaluedBase: number;
    gain: number;
    loss: number;
    net: number;
  };
  journalLines: Array<{ accountCode: string; debit: number; credit: number }>;
  warnings: string[];
}

export interface FxRevaluationPostResult {
  asOf: string;
  baseCurrency: string;
  preview: FxRevaluationPreview;
  journal: {
    entry: {
      id: number;
      entryDate: string;
      memo: string;
      reference: string | null;
      sourceType: string;
      sourceSubkey: string;
    };
    lines: Array<{
      id: number;
      accountCode: string;
      accountName: string;
      debit: string;
      credit: string;
      lineMemo: string | null;
    }>;
  } | null;
  removed: boolean;
}

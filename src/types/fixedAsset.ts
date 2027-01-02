export interface FixedAssetCategory {
  id: number;
  businessId: number;
  name: string;
  usefulLifeMonths: number;
  residualPercent: string | number;
}

export interface FixedAssetRow {
  id: number;
  businessId: number;
  categoryId: number | null;
  categoryName: string | null;
  name: string;
  description: string | null;
  purchaseDate: string;
  cost: number;
  residualValue: number;
  usefulLifeMonths: number;
  monthlyDepreciation: number;
  accumulatedDepreciation: number;
  netBookValue: number;
  status: 'active' | 'disposed';
  disposalDate: string | null;
  disposalProceeds: number | null;
  disposalGainLoss: number | null;
}

export interface FixedAssetsListResponse {
  businessId: number;
  asOf: string | null;
  assets: FixedAssetRow[];
  totals: {
    cost: number;
    accumulatedDepreciation: number;
    netBookValue: number;
  };
}

export interface FixedAssetScheduleRow {
  month: string;
  amount: number;
  accumulated: number;
  netBookValue: number;
  posted: boolean;
}

export interface FixedAssetJournalLine {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  memo: string | null;
}

export interface FixedAssetJournal {
  id: number;
  entryDate: string;
  memo: string;
  reference: string | null;
  sourceType: string;
  sourceSubkey: string;
  lines: FixedAssetJournalLine[];
}

export interface FixedAssetDetail extends FixedAssetRow {
  schedule: FixedAssetScheduleRow[];
  journals: FixedAssetJournal[];
}

export interface CreateFixedAssetInput {
  businessId: number;
  name: string;
  description?: string;
  categoryId?: number | null;
  purchaseDate: string;
  cost: number;
  residualValue?: number | null;
  usefulLifeMonths?: number | null;
}

export interface DepreciationRunResult {
  businessId: number;
  throughMonth: string;
  assetsProcessed: number;
  created: number;
  skipped: number;
  totalDepreciation: number;
}

export interface DisposeFixedAssetResult {
  assetId: number;
  accumulatedAtDisposal: number;
  netBookValueAtDisposal: number;
  proceeds: number;
  gainLoss: number;
  asset: FixedAssetDetail;
}

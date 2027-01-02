export type LedgerAccountType = 'asset' | 'liability' | 'equity' | 'income' | 'expense';

export interface LedgerAccount {
  id: number;
  businessId: number;
  code: string;
  name: string;
  type: LedgerAccountType;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface JournalLine {
  id: number;
  journalEntryId: number;
  businessId: number;
  accountId: number;
  projectId?: number | null;
  debit: string;
  credit: string;
  lineMemo: string | null;
  accountCode: string;
  accountName: string;
  accountType: LedgerAccountType;
}

export interface JournalEntry {
  id: number;
  businessId: number;
  entryDate: string;
  memo: string;
  reference: string | null;
  sourceType:
    | 'invoice'
    | 'credit_note'
    | 'payment'
    | 'bill'
    | 'bill_payment'
    | 'expense'
    | 'payroll'
    | 'fixed_asset'
    | 'depreciation'
    | 'reversal'
    | 'opening_balance'
    | 'manual'
    | 'bank_statement';
  sourceId: number | null;
  reversedJournalEntryId?: number | null;
  sourceHash: string | null;
  reviewStatus?: 'pending' | 'approved' | 'rejected';
  reviewedByUserId?: number | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  createdByUserId: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface JournalEntryDetail {
  entry: JournalEntry;
  lines: JournalLine[];
}

export interface TrialBalanceRow {
  accountId: number;
  code: string;
  name: string;
  type: LedgerAccountType;
  isActive: boolean;
  debit: number;
  credit: number;
  balance: number;
}

export interface TrialBalanceDisplay {
  currency: string;
  exchangeRate: number;
  rows: TrialBalanceRow[];
  totals: { debit: number; credit: number };
  balanced: boolean;
}

export interface TrialBalance {
  businessId: number;
  asOf: string;
  baseCurrency?: string;
  currency?: string;
  rows: TrialBalanceRow[];
  totals: { debit: number; credit: number };
  balanced: boolean;
  display?: TrialBalanceDisplay | null;
}

export interface ProfitLossLine {
  accountId: number;
  code: string;
  name: string;
  amount: number;
}

export interface ProfitLossDisplay {
  currency: string;
  exchangeRate: number;
  income: ProfitLossLine[];
  expenses: ProfitLossLine[];
  totals: { income: number; expenses: number; netProfit: number };
}

export interface ProfitLossReport {
  businessId: number;
  periodStart: string;
  periodEnd: string;
  baseCurrency?: string;
  currency?: string;
  income: ProfitLossLine[];
  expenses: ProfitLossLine[];
  totals: { income: number; expenses: number; netProfit: number };
  display?: ProfitLossDisplay | null;
}

export interface BalanceSheetReport {
  businessId: number;
  asOf: string;
  assets: TrialBalanceRow[];
  liabilities: TrialBalanceRow[];
  equity: TrialBalanceRow[];
  totals: {
    assets: number;
    liabilities: number;
    equity: number;
    earnings: number;
    liabilitiesAndEquity: number;
  };
  balanced: boolean;
}

export type CashFlowMethod = 'direct' | 'indirect';

export interface CashFlowLine {
  accountId: number | null;
  code: string | null;
  name: string;
  amount: number;
}

export interface CashFlowSection {
  lines: CashFlowLine[];
  total: number;
}

export interface CashFlowAccount {
  accountId: number;
  code: string;
  name: string;
  openingBalance: number;
  closingBalance: number;
}

export interface AccountTransactionLine {
  lineId: number;
  journalEntryId: number;
  entryDate: string;
  memo: string;
  reference: string | null;
  sourceType: string;
  sourceId: number | null;
  sourceSubkey: string;
  lineMemo: string | null;
  debit: number;
  credit: number;
  amount: number;
  runningBalance: number;
}

export interface AccountTransactionsReport {
  businessId: number;
  account: {
    id: number;
    code: string;
    name: string;
    type: LedgerAccountType;
    isActive: boolean;
  };
  periodStart: string;
  periodEnd: string;
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
  transactions: AccountTransactionLine[];
}

export interface CashFlowStatement {
  businessId: number;
  periodStart: string;
  periodEnd: string;
  method: CashFlowMethod;
  cashAccounts: CashFlowAccount[];
  openingCash: number;
  closingCash: number;
  netCashFlow: number;
  difference: number;
  reconciled: boolean;
  sections: {
    operating: CashFlowSection;
    investing: CashFlowSection;
    financing: CashFlowSection;
  };
}

export interface AccountingPeriod {
  periodMonth: string;
  status: 'open' | 'closed';
  closedAt: string | null;
  closedByUserId: number | null;
}

export interface OpeningBalancesResponse {
  entry: JournalEntry | null;
  lines: JournalLine[];
}

export interface JournalLineInput {
  accountId: number;
  debit?: number | string | null;
  credit?: number | string | null;
  memo?: string | null;
}

export interface ManualJournalInput {
  businessId: number;
  entryDate: string;
  memo: string;
  reference?: string | null;
  lines: JournalLineInput[];
}

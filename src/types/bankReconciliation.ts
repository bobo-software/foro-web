export interface BankReconciliationAccountMapping {
  id: number;
  bankingDetailsId: number;
  ledgerAccountId: number;
  ledgerAccountCode: string;
  ledgerAccountName: string;
}

export interface BankReconciliationBankAccount {
  id: number;
  userId: number | null;
  companyId: number | null;
  label: string | null;
  bankName: string;
  accountHolder: string | null;
  accountType: string | null;
  branchCode: string | null;
  isPrimary: boolean | null;
  isActive: boolean | null;
  mapping: BankReconciliationAccountMapping | null;
}

export interface BankReconciliationAccountsResponse {
  bankAccounts: BankReconciliationBankAccount[];
  assetAccounts: Array<{ id: number; code: string; name: string }>;
}

export interface BankCsvPreset {
  key: string;
  label: string;
}

export interface BankStatementImport {
  id: number;
  businessId: number;
  bankingDetailsId: number;
  ledgerAccountId: number;
  periodStart: string | null;
  periodEnd: string | null;
  openingBalance: string | null;
  closingBalance: string | null;
  fileName: string | null;
  transactionCount: number;
  importedByUserId: number | null;
  source?: 'csv' | 'bank_feed' | string;
  bankFeedConnectionId?: number | null;
  closedAt: string | null;
  closedByUserId: number | null;
  closed?: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface BankBookEntry {
  journalEntryId: number;
  entryDate: string;
  sourceType: string;
  sourceId: number | null;
  reference: string | null;
  memo: string;
  amount: number;
  matchedAmount: number;
  residualAmount: number;
  dateDiffDays?: number;
  refMatch?: boolean;
}

export interface BankStatementMatch {
  id: number;
  journalEntryId: number;
  amount: number;
  entryDate: string;
  sourceType: string;
  sourceId: number | null;
  memo: string;
  reference: string | null;
}

export type BankCodingMatchField = 'description' | 'reference' | 'either';
export type BankCodingVatTreatment = 'none' | 'standard';

export interface BankCodingRule {
  id: number;
  businessId: number;
  name: string;
  matchField: BankCodingMatchField;
  pattern: string | null;
  supplierId: number | null;
  supplierName: string | null;
  minAmount: number | null;
  maxAmount: number | null;
  counterAccountId: number;
  counterAccountCode: string | null;
  counterAccountName: string | null;
  vatTreatment: BankCodingVatTreatment;
  memo: string | null;
  autoApply: boolean;
  source: 'manual' | 'learned';
  timesMatched: number;
  lastMatchedAt: string | null;
  createdByUserId: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface BankCodingRuleInput {
  name: string;
  matchField?: BankCodingMatchField;
  pattern?: string | null;
  supplierId?: number | null;
  minAmount?: string | number | null;
  maxAmount?: string | number | null;
  counterAccountId: number;
  vatTreatment?: BankCodingVatTreatment;
  memo?: string | null;
  autoApply?: boolean;
}

export interface CodingRuleSuggestion {
  ruleId: number;
  name: string;
  source: 'manual' | 'learned';
  autoApply: boolean;
  counterAccountId: number;
  counterAccountCode: string | null;
  counterAccountName: string | null;
  vatTreatment: BankCodingVatTreatment;
  memo: string | null;
  timesMatched: number;
}

export interface BankApplyRulesResult {
  importId: number;
  appliedCount: number;
  skippedCount: number;
  failedCount: number;
  results: Array<{
    transactionId: number;
    ruleId: number | null;
    journalEntryId?: number;
    error?: string;
    code?: string;
  }>;
}

export interface BankStatementTransaction {
  id: number;
  importId: number;
  businessId: number;
  bankingDetailsId: number;
  ledgerAccountId: number;
  date: string;
  description: string;
  reference: string | null;
  amount: number;
  balance: number | null;
  matchedJournalEntryId: number | null;
  reconciledAt: string | null;
  matchedAmount: number;
  residualAmount: number;
  matches: BankStatementMatch[];
  suggestions?: BankBookEntry[];
  codingSuggestions?: CodingRuleSuggestion[];
  matchedEntry?: BankBookEntry | null;
}

export interface BankStatementCandidate {
  id: number;
  importId: number;
  date: string;
  description: string;
  reference: string | null;
  amount: number;
  matchedAmount: number;
  residualAmount: number;
}

export interface BankReconciliationDetail {
  import: BankStatementImport;
  summary: {
    asOf: string;
    statementOpeningBalance: number | null;
    statementClosingBalance: number;
    bookBalance: number;
    difference: number;
    unmatchedStatementCount: number;
    unmatchedBookCount: number;
    unmatchedStatementTotal: number;
    reconciled: boolean;
    closed: boolean;
    closedAt: string | null;
    closedByUserId: number | null;
    closedByUserName: string | null;
    closedByUserEmail: string | null;
  };
  unmatchedStatement: BankStatementTransaction[];
  matchedTransactions: BankStatementTransaction[];
  allTransactions: BankStatementTransaction[];
  unmatchedBook: BankBookEntry[];
}

export interface BankImportResult {
  import: BankStatementImport;
  importedCount: number;
  duplicateCount: number;
  skippedInvalidCount: number;
  errors: Array<{ row: number; message: string }>;
  coding?: {
    appliedCount: number;
    skippedCount: number;
    failedCount: number;
  };
}

export interface BankReconciliationSummary {
  mappedAccounts: number;
  unreconciledStatementCount: number;
  lastImport: BankStatementImport | null;
}

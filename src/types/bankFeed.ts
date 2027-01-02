export type BankFeedConnectionStatus = 'pending' | 'active' | 'error' | 'disconnected';

export interface BankFeedConnection {
  id: number;
  businessId: number;
  bankingDetailsId: number;
  provider: string;
  externalAccountId: string | null;
  externalAccountName: string | null;
  status: BankFeedConnectionStatus;
  consentExpiresAt: string | null;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  createdByUserId: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface BankFeedAccountMapping {
  id: number;
  businessId?: number;
  bankingDetailsId?: number;
  ledgerAccountId: number;
  ledgerAccountCode: string;
  ledgerAccountName: string;
}

export interface BankFeedOverviewBankAccount {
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
  mapping: BankFeedAccountMapping | null;
  connection: BankFeedConnection | null;
}

export interface BankFeedOverview {
  provider: string;
  configured: boolean;
  bankAccounts: BankFeedOverviewBankAccount[];
  connections: BankFeedConnection[];
}

export interface BankFeedConnectStartResult {
  connectionId: number;
  provider: string;
  consentUrl: string;
}

export interface BankFeedSyncResult {
  connectionId: number;
  importedCount: number;
  duplicateCount: number;
  importId: number | null;
}

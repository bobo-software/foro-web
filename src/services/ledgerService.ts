import { foroApiClient } from '../backend';
import type {
  AccountTransactionsReport,
  AccountingPeriod,
  BalanceSheetReport,
  CashFlowMethod,
  CashFlowStatement,
  JournalEntryDetail,
  JournalLineInput,
  LedgerAccount,
  LedgerAccountType,
  ManualJournalInput,
  OpeningBalancesResponse,
  ProfitLossReport,
  TrialBalance,
} from '../types/ledger';

const BASE = '/api/v1/ledger';

class LedgerService {
  static async listAccounts(businessId: number): Promise<LedgerAccount[]> {
    const res = await foroApiClient.get<LedgerAccount[]>(`${BASE}/accounts`, { businessId });
    return res.data ?? [];
  }

  static async createAccount(input: {
    businessId: number;
    code: string;
    name: string;
    type: LedgerAccountType;
    description?: string | null;
  }): Promise<LedgerAccount> {
    const res = await foroApiClient.post<LedgerAccount>(`${BASE}/accounts`, input);
    return res.data;
  }

  static async updateAccount(
    id: number,
    input: Partial<{ name: string; type: LedgerAccountType; description: string | null; isActive: boolean }>,
  ): Promise<LedgerAccount> {
    const res = await foroApiClient.put<LedgerAccount>(`${BASE}/accounts/${id}`, input);
    return res.data;
  }

  static async sync(businessId: number): Promise<{ created: number; updated: number; removed: number }> {
    const res = await foroApiClient.post<{ created: number; updated: number; removed: number }>(
      `${BASE}/sync`,
      { businessId },
    );
    return res.data;
  }

  static async getTrialBalance(
    businessId: number,
    asOf: string,
    displayCurrency?: string,
  ): Promise<TrialBalance> {
    const res = await foroApiClient.get<TrialBalance>(`${BASE}/trial-balance`, {
      businessId,
      asOf,
      ...(displayCurrency ? { displayCurrency } : {}),
    });
    return res.data;
  }

  static async getProfitLoss(
    businessId: number,
    periodStart: string,
    periodEnd: string,
    displayCurrency?: string,
  ): Promise<ProfitLossReport> {
    const res = await foroApiClient.get<ProfitLossReport>(`${BASE}/profit-loss`, {
      businessId,
      periodStart,
      periodEnd,
      ...(displayCurrency ? { displayCurrency } : {}),
    });
    return res.data;
  }

  static async getAccountTransactions(
    businessId: number,
    accountId: number,
    periodStart: string,
    periodEnd: string,
  ): Promise<AccountTransactionsReport> {
    const res = await foroApiClient.get<AccountTransactionsReport>(
      `${BASE}/accounts/${accountId}/transactions`,
      { businessId, periodStart, periodEnd },
    );
    return res.data;
  }

  static async getCashFlow(
    businessId: number,
    periodStart: string,
    periodEnd: string,
    method: CashFlowMethod = 'direct',
  ): Promise<CashFlowStatement> {
    const res = await foroApiClient.get<CashFlowStatement>(`${BASE}/cash-flow`, {
      businessId,
      periodStart,
      periodEnd,
      method,
    });
    return res.data;
  }

  static async getBalanceSheet(businessId: number, asOf: string): Promise<BalanceSheetReport> {
    const res = await foroApiClient.get<BalanceSheetReport>(`${BASE}/balance-sheet`, {
      businessId,
      asOf,
    });
    return res.data;
  }

  static async listJournalEntries(
    businessId: number,
    params: { from?: string; to?: string; accountId?: number; limit?: number } = {},
  ): Promise<JournalEntryDetail[]> {
    const res = await foroApiClient.get<JournalEntryDetail[]>(`${BASE}/journal-entries`, {
      businessId,
      ...params,
    });
    return res.data ?? [];
  }

  static async createManualJournal(input: ManualJournalInput): Promise<JournalEntryDetail> {
    const res = await foroApiClient.post<JournalEntryDetail>(`${BASE}/journal-entries`, input);
    return res.data;
  }

  static async updateManualJournal(
    id: number,
    input: Omit<ManualJournalInput, 'businessId'>,
  ): Promise<JournalEntryDetail> {
    const res = await foroApiClient.put<JournalEntryDetail>(
      `${BASE}/journal-entries/${id}`,
      input,
    );
    return res.data;
  }

  static async deleteManualJournal(id: number, businessId: number): Promise<void> {
    await foroApiClient.delete(`${BASE}/journal-entries/${id}`, { businessId });
  }

  static async reverseJournalEntry(
    id: number,
    input: { businessId: number; reversalDate: string; memo?: string | null },
  ): Promise<JournalEntryDetail> {
    const res = await foroApiClient.post<JournalEntryDetail>(
      `${BASE}/journal-entries/${id}/reverse`,
      input,
    );
    return res.data;
  }

  static async getOpeningBalances(businessId: number): Promise<OpeningBalancesResponse> {
    const res = await foroApiClient.get<OpeningBalancesResponse>(`${BASE}/opening-balances`, {
      businessId,
    });
    return res.data;
  }

  static async saveOpeningBalances(input: {
    businessId: number;
    asOfDate: string;
    lines: JournalLineInput[];
  }): Promise<OpeningBalancesResponse> {
    const res = await foroApiClient.post<OpeningBalancesResponse>(`${BASE}/opening-balances`, input);
    return res.data;
  }

  static async listPeriods(businessId: number): Promise<AccountingPeriod[]> {
    const res = await foroApiClient.get<AccountingPeriod[]>(`${BASE}/periods`, { businessId });
    return res.data ?? [];
  }

  static async setPeriodStatus(
    businessId: number,
    periodMonth: string,
    status: 'open' | 'closed',
  ): Promise<AccountingPeriod> {
    const res = await foroApiClient.post<AccountingPeriod>(`${BASE}/periods/status`, {
      businessId,
      periodMonth,
      status,
    });
    return res.data;
  }
}

export default LedgerService;

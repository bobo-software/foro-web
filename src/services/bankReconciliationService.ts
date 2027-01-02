import { foroApiClient } from '../backend';
import type {
  BankApplyRulesResult,
  BankCodingRule,
  BankCodingRuleInput,
  BankCsvPreset,
  BankImportResult,
  BankReconciliationAccountsResponse,
  BankReconciliationDetail,
  BankReconciliationSummary,
  BankStatementCandidate,
  BankStatementImport,
} from '../types/bankReconciliation';

const BASE = '/api/v1/bank-reconciliation';

class BankReconciliationService {
  static async getAccounts(businessId: number): Promise<BankReconciliationAccountsResponse> {
    const res = await foroApiClient.get<BankReconciliationAccountsResponse>(`${BASE}/accounts`, {
      businessId,
    });
    return res.data;
  }

  static async saveMapping(
    bankingDetailsId: number,
    input: { businessId: number; ledgerAccountId: number },
  ) {
    const res = await foroApiClient.put(`${BASE}/accounts/${bankingDetailsId}/mapping`, input);
    return res.data;
  }

  static async getPresets(): Promise<BankCsvPreset[]> {
    const res = await foroApiClient.get<BankCsvPreset[]>(`${BASE}/presets`);
    return res.data ?? [];
  }

  static async importStatement(input: {
    businessId: number;
    bankingDetailsId: number;
    periodStart?: string;
    periodEnd?: string;
    openingBalance?: string | number | null;
    closingBalance?: string | number | null;
    fileName?: string | null;
    csvText: string;
    preset?: string;
  }): Promise<BankImportResult> {
    const res = await foroApiClient.post<BankImportResult>(`${BASE}/imports`, input);
    return res.data;
  }

  static async listImports(businessId: number, bankingDetailsId?: number): Promise<BankStatementImport[]> {
    const res = await foroApiClient.get<BankStatementImport[]>(`${BASE}/imports`, {
      businessId,
      ...(bankingDetailsId != null ? { bankingDetailsId } : {}),
    });
    return res.data ?? [];
  }

  static async getDetail(businessId: number, importId: number): Promise<BankReconciliationDetail> {
    const res = await foroApiClient.get<BankReconciliationDetail>(`${BASE}/imports/${importId}`, {
      businessId,
    });
    return res.data;
  }

  static async match(
    transactionId: number,
    input: { businessId: number; journalEntryId: number; amount?: number | string | null },
  ): Promise<BankReconciliationDetail> {
    const res = await foroApiClient.post<BankReconciliationDetail>(
      `${BASE}/transactions/${transactionId}/match`,
      input,
    );
    return res.data;
  }

  static async matchFromBook(
    journalEntryId: number,
    input: { businessId: number; transactionId: number; amount?: number | string | null },
  ): Promise<BankReconciliationDetail> {
    const res = await foroApiClient.post<BankReconciliationDetail>(
      `${BASE}/journal-entries/${journalEntryId}/match`,
      input,
    );
    return res.data;
  }

  static async unmatch(
    transactionId: number,
    input: { businessId: number; matchId?: number },
  ): Promise<BankReconciliationDetail> {
    const res = await foroApiClient.post<BankReconciliationDetail>(
      `${BASE}/transactions/${transactionId}/unmatch`,
      input,
    );
    return res.data;
  }

  static async batchMatch(
    importId: number,
    input: { businessId: number; dateWindowDays?: number },
  ): Promise<BankReconciliationDetail & { matchedCount: number }> {
    const res = await foroApiClient.post<BankReconciliationDetail & { matchedCount: number }>(
      `${BASE}/imports/${importId}/batch-match`,
      input,
    );
    return res.data;
  }

  static async closeImport(
    importId: number,
    input: { businessId: number },
  ): Promise<BankReconciliationDetail> {
    const res = await foroApiClient.post<BankReconciliationDetail>(
      `${BASE}/imports/${importId}/close`,
      input,
    );
    return res.data;
  }

  static async reopenImport(
    importId: number,
    input: { businessId: number },
  ): Promise<BankReconciliationDetail> {
    const res = await foroApiClient.post<BankReconciliationDetail>(
      `${BASE}/imports/${importId}/reopen`,
      input,
    );
    return res.data;
  }

  static async getStatementCandidates(
    businessId: number,
    ledgerAccountId: number,
  ): Promise<BankStatementCandidate[]> {
    const res = await foroApiClient.get<BankStatementCandidate[]>(
      `${BASE}/statement-candidates`,
      { businessId, ledgerAccountId },
    );
    return res.data ?? [];
  }

  static async createJournal(
    transactionId: number,
    input: {
      businessId: number;
      counterAccountId: number;
      memo?: string | null;
      vatTreatment?: 'none' | 'standard';
    },
  ): Promise<
    BankReconciliationDetail & {
      journalEntryId: number;
      learnedRuleId?: number | null;
      vatAmount?: number;
    }
  > {
    const res = await foroApiClient.post<
      BankReconciliationDetail & {
        journalEntryId: number;
        learnedRuleId?: number | null;
        vatAmount?: number;
      }
    >(`${BASE}/transactions/${transactionId}/create-journal`, input);
    return res.data;
  }

  static async listCodingRules(businessId: number): Promise<BankCodingRule[]> {
    const res = await foroApiClient.get<BankCodingRule[]>(`${BASE}/coding-rules`, { businessId });
    return res.data ?? [];
  }

  static async createCodingRule(
    input: BankCodingRuleInput & { businessId: number },
  ): Promise<BankCodingRule> {
    const res = await foroApiClient.post<BankCodingRule>(`${BASE}/coding-rules`, input);
    return res.data;
  }

  static async updateCodingRule(
    ruleId: number,
    input: Partial<BankCodingRuleInput> & { businessId: number },
  ): Promise<BankCodingRule> {
    const res = await foroApiClient.put<BankCodingRule>(`${BASE}/coding-rules/${ruleId}`, input);
    return res.data;
  }

  static async deleteCodingRule(ruleId: number, businessId: number): Promise<void> {
    await foroApiClient.delete(`${BASE}/coding-rules/${ruleId}`, { businessId });
  }

  static async applyRule(
    transactionId: number,
    input: { businessId: number; ruleId?: number | null; memo?: string | null },
  ): Promise<BankReconciliationDetail & { journalEntryId: number; ruleId: number }> {
    const res = await foroApiClient.post<
      BankReconciliationDetail & { journalEntryId: number; ruleId: number }
    >(`${BASE}/transactions/${transactionId}/apply-rule`, input);
    return res.data;
  }

  static async applyRules(
    importId: number,
    input: { businessId: number },
  ): Promise<BankApplyRulesResult> {
    const res = await foroApiClient.post<BankApplyRulesResult>(
      `${BASE}/imports/${importId}/apply-rules`,
      input,
    );
    return res.data;
  }

  static async getSummary(businessId: number): Promise<BankReconciliationSummary> {
    const res = await foroApiClient.get<BankReconciliationSummary>(`${BASE}/summary`, {
      businessId,
    });
    return res.data;
  }
}

export default BankReconciliationService;

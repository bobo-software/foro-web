import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import AppLabeledAreaInput from '@/components/forms/AppLabledAreaInput';
import LedgerService from '@/services/ledgerService';
import BankReconciliationService from '@/services/bankReconciliationService';
import SupplierService from '@/services/supplierService';
import type {
  BankCodingMatchField,
  BankCodingRule,
  BankCodingVatTreatment,
  BankCsvPreset,
  BankReconciliationAccountsResponse,
  BankReconciliationDetail,
  BankStatementCandidate,
  BankStatementImport,
  BankStatementTransaction,
} from '@/types/bankReconciliation';
import type { LedgerAccount } from '@/types/ledger';
import type { Supplier } from '@/types/supplier';
import { formatCurrency } from '@/utils/currency';

function formatDateOnly(value: string | null): string {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function sourceLabel(entry: { sourceType: string; sourceId: number | null; journalEntryId?: number; memo?: string }): string {
  const noun = entry.sourceType.replace(/_/g, ' ');
  if (entry.sourceId != null) return `${noun} #${entry.sourceId}`;
  if (entry.journalEntryId != null) return `${noun} #${entry.journalEntryId}`;
  return noun;
}

export function BankReconciliationSection({
  businessId,
  canWrite,
}: {
  businessId: number;
  canWrite: boolean;
}) {
  const [accountData, setAccountData] = useState<BankReconciliationAccountsResponse | null>(null);
  const [ledgerAccounts, setLedgerAccounts] = useState<LedgerAccount[]>([]);
  const [presets, setPresets] = useState<BankCsvPreset[]>([]);
  const [imports, setImports] = useState<BankStatementImport[]>([]);
  const [loading, setLoading] = useState(true);
  const [mappingDrafts, setMappingDrafts] = useState<Record<number, string>>({});
  const [savingMappingId, setSavingMappingId] = useState<number | null>(null);

  const [importBankingId, setImportBankingId] = useState('');
  const [preset, setPreset] = useState('auto');
  const [csvText, setCsvText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [closingBalance, setClosingBalance] = useState('');
  const [importing, setImporting] = useState(false);
  const [statementDetailsOpen, setStatementDetailsOpen] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    importedCount: number;
    duplicateCount: number;
    skippedInvalidCount: number;
    errors: Array<{ row: number; message: string }>;
    coding?: { appliedCount: number; skippedCount: number; failedCount: number };
  } | null>(null);

  const [selectedImportId, setSelectedImportId] = useState<number | null>(null);
  const [detail, setDetail] = useState<BankReconciliationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busyTxnId, setBusyTxnId] = useState<number | null>(null);
  const [journalTxnId, setJournalTxnId] = useState<number | null>(null);
  const [counterAccountId, setCounterAccountId] = useState('');
  const [journalMemo, setJournalMemo] = useState('');
  const [matchPickerTxnId, setMatchPickerTxnId] = useState<number | null>(null);
  const [matchQuery, setMatchQuery] = useState('');
  const [matchAmount, setMatchAmount] = useState('');
  const [bookPickerEntryId, setBookPickerEntryId] = useState<number | null>(null);
  const [bookPickerQuery, setBookPickerQuery] = useState('');
  const [bookPickerAmount, setBookPickerAmount] = useState('');
  const [statementCandidates, setStatementCandidates] = useState<BankStatementCandidate[]>([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [codingRules, setCodingRules] = useState<BankCodingRule[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [ruleFormOpen, setRuleFormOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [ruleName, setRuleName] = useState('');
  const [ruleMatchField, setRuleMatchField] = useState<BankCodingMatchField>('either');
  const [rulePattern, setRulePattern] = useState('');
  const [ruleSupplierId, setRuleSupplierId] = useState('');
  const [ruleMinAmount, setRuleMinAmount] = useState('');
  const [ruleMaxAmount, setRuleMaxAmount] = useState('');
  const [ruleCounterAccountId, setRuleCounterAccountId] = useState('');
  const [ruleVatTreatment, setRuleVatTreatment] = useState<BankCodingVatTreatment>('none');
  const [ruleMemo, setRuleMemo] = useState('');
  const [ruleAutoApply, setRuleAutoApply] = useState(true);
  const [ruleSaving, setRuleSaving] = useState(false);
  const [applyingRules, setApplyingRules] = useState(false);
  const [journalVatTreatment, setJournalVatTreatment] = useState<BankCodingVatTreatment>('none');

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [accountsRes, ledgerRows, presetRows, importRows, ruleRows, supplierRows] =
        await Promise.all([
          BankReconciliationService.getAccounts(businessId),
          LedgerService.listAccounts(businessId),
          BankReconciliationService.getPresets(),
          BankReconciliationService.listImports(businessId),
          BankReconciliationService.listCodingRules(businessId),
          SupplierService.findAll({ where: { businessId } }).catch(() => []),
        ]);
      setAccountData(accountsRes);
      setLedgerAccounts(ledgerRows);
      setPresets(presetRows);
      setImports(importRows);
      setCodingRules(ruleRows);
      setSuppliers(supplierRows);
      const drafts: Record<number, string> = {};
      for (const account of accountsRes.bankAccounts) {
        drafts[account.id] = account.mapping ? String(account.mapping.ledgerAccountId) : '';
      }
      setMappingDrafts(drafts);
      const mapped = accountsRes.bankAccounts.filter((account) => account.mapping);
      setImportBankingId((current) => current || (mapped[0] ? String(mapped[0].id) : ''));
      setSelectedImportId((current) => current ?? importRows[0]?.id ?? null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load bank reconciliation');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void loadBase();
  }, [loadBase]);

  const loadDetail = useCallback(
    async (importId: number) => {
      setDetailLoading(true);
      try {
        setDetail(await BankReconciliationService.getDetail(businessId, importId));
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to load reconciliation');
      } finally {
        setDetailLoading(false);
      }
    },
    [businessId],
  );

  useEffect(() => {
    if (selectedImportId != null) void loadDetail(selectedImportId);
  }, [selectedImportId, loadDetail]);

  const bankLabelById = useMemo(() => {
    const map = new Map<number, string>();
    for (const account of accountData?.bankAccounts ?? []) {
      map.set(account.id, account.label || account.bankName || `Bank account #${account.id}`);
    }
    return map;
  }, [accountData]);

  const mappedBankAccounts = useMemo(
    () => (accountData?.bankAccounts ?? []).filter((account) => account.mapping),
    [accountData],
  );

  const counterAccountOptions = useMemo(() => {
    const bankLedgerId = detail?.import.ledgerAccountId;
    return ledgerAccounts
      .filter((account) => account.isActive && account.id !== bankLedgerId)
      .map((account) => ({
        value: String(account.id),
        label: `${account.code} · ${account.name} (${account.type})`,
      }));
  }, [ledgerAccounts, detail?.import.ledgerAccountId]);

  const saveMapping = async (bankingDetailsId: number) => {
    const ledgerAccountId = Number(mappingDrafts[bankingDetailsId]);
    if (!ledgerAccountId) {
      toast.error('Choose a ledger bank account');
      return;
    }
    setSavingMappingId(bankingDetailsId);
    try {
      await BankReconciliationService.saveMapping(bankingDetailsId, {
        businessId,
        ledgerAccountId,
      });
      toast.success('Bank account mapping saved');
      await loadBase();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save mapping');
    } finally {
      setSavingMappingId(null);
    }
  };

  const handleFileChange = async (file: File | null) => {
    setFileName(file?.name ?? null);
    if (!file) return;
    try {
      setCsvText(await file.text());
    } catch {
      toast.error('Could not read the selected file');
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    const bankingDetailsId = Number(importBankingId);
    if (!bankingDetailsId) {
      toast.error('Choose a mapped bank account');
      return;
    }
    if (!csvText.trim()) {
      toast.error('Choose a CSV file or paste statement text');
      return;
    }
    setImporting(true);
    try {
      const result = await BankReconciliationService.importStatement({
        businessId,
        bankingDetailsId,
        preset: preset === 'auto' ? undefined : preset,
        csvText,
        fileName,
        ...(periodStart ? { periodStart } : {}),
        ...(periodEnd ? { periodEnd } : {}),
        ...(openingBalance !== '' ? { openingBalance } : {}),
        ...(closingBalance !== '' ? { closingBalance } : {}),
      });
      toast.success(
        `Imported ${result.importedCount} transaction(s)${
          result.duplicateCount ? `, skipped ${result.duplicateCount} duplicate(s)` : ''
        }${result.skippedInvalidCount ? `, skipped ${result.skippedInvalidCount} invalid row(s)` : ''}${
          result.coding?.appliedCount ? `, auto-coded ${result.coding.appliedCount}` : ''
        }`,
      );
      setImportSummary({
        importedCount: result.importedCount,
        duplicateCount: result.duplicateCount,
        skippedInvalidCount: result.skippedInvalidCount,
        errors: result.errors,
        coding: result.coding,
      });
      setCsvText('');
      setFileName(null);
      setOpeningBalance('');
      setClosingBalance('');
      setPeriodStart('');
      setPeriodEnd('');
      await loadBase();
      setSelectedImportId(result.import.id);
      if (result.errors.length > 0) {
        toast.error(
          result.errors
            .slice(0, 3)
            .map((error) => `Line ${error.row}: ${error.message}`)
            .join(' · '),
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to import statement');
    } finally {
      setImporting(false);
    }
  };

  const updateDetail = (next: BankReconciliationDetail) => {
    setDetail(next);
    setJournalTxnId(null);
    setCounterAccountId('');
    setJournalMemo('');
    setJournalVatTreatment('none');
    setMatchPickerTxnId(null);
    setMatchQuery('');
    setMatchAmount('');
    setBookPickerEntryId(null);
    setBookPickerQuery('');
    setBookPickerAmount('');
  };

  const handleMatch = async (
    transactionId: number,
    journalEntryId: number,
    amount?: string,
  ) => {
    setBusyTxnId(transactionId);
    try {
      updateDetail(
        await BankReconciliationService.match(transactionId, {
          businessId,
          journalEntryId,
          ...(amount && amount.trim() !== '' ? { amount: amount.trim() } : {}),
        }),
      );
      toast.success('Statement line matched');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to match transaction');
    } finally {
      setBusyTxnId(null);
    }
  };

  const handleUnmatch = async (transactionId: number, matchId?: number) => {
    setBusyTxnId(transactionId);
    try {
      updateDetail(
        await BankReconciliationService.unmatch(transactionId, {
          businessId,
          ...(matchId != null ? { matchId } : {}),
        }),
      );
      toast.success('Statement line unmatched');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to unmatch transaction');
    } finally {
      setBusyTxnId(null);
    }
  };

  const openBookPicker = async (journalEntryId: number) => {
    setBookPickerEntryId(journalEntryId);
    setBookPickerQuery('');
    setBookPickerAmount('');
    if (!detail) return;
    setCandidatesLoading(true);
    try {
      setStatementCandidates(
        await BankReconciliationService.getStatementCandidates(
          businessId,
          detail.import.ledgerAccountId,
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load statement lines');
      setStatementCandidates([]);
    } finally {
      setCandidatesLoading(false);
    }
  };

  const handleMatchFromBook = async (journalEntryId: number, transactionId: number) => {
    setBusyTxnId(transactionId);
    try {
      updateDetail(
        await BankReconciliationService.matchFromBook(journalEntryId, {
          businessId,
          transactionId,
          ...(bookPickerAmount.trim() !== '' ? { amount: bookPickerAmount.trim() } : {}),
        }),
      );
      toast.success('Journal entry matched to statement line');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to match journal entry');
    } finally {
      setBusyTxnId(null);
    }
  };

  const handleBatchMatch = async () => {
    if (!detail) return;
    setActionBusy(true);
    try {
      const result = await BankReconciliationService.batchMatch(detail.import.id, { businessId });
      updateDetail(result);
      toast.success(
        result.matchedCount > 0
          ? `Batch matched ${result.matchedCount} statement line${result.matchedCount === 1 ? '' : 's'}`
          : 'No unambiguous equal candidates to batch match',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to batch match');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCloseReconciliation = async () => {
    if (!detail) return;
    setActionBusy(true);
    try {
      updateDetail(await BankReconciliationService.closeImport(detail.import.id, { businessId }));
      toast.success('Reconciliation closed and locked');
      await loadBase();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to close reconciliation');
    } finally {
      setActionBusy(false);
    }
  };

  const handleReopenReconciliation = async () => {
    if (!detail) return;
    setActionBusy(true);
    try {
      updateDetail(await BankReconciliationService.reopenImport(detail.import.id, { businessId }));
      toast.success('Reconciliation reopened');
      await loadBase();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reopen reconciliation');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateJournal = async (transaction: BankStatementTransaction) => {
    const accountId = Number(counterAccountId);
    if (!accountId) {
      toast.error('Choose a counter account');
      return;
    }
    setBusyTxnId(transaction.id);
    try {
      const result = await BankReconciliationService.createJournal(transaction.id, {
        businessId,
        counterAccountId: accountId,
        memo: journalMemo.trim() || null,
        vatTreatment: journalVatTreatment,
      });
      updateDetail(result);
      toast.success(
        result.learnedRuleId
          ? 'Journal posted and matched; learned a rule for similar lines'
          : 'Journal posted and matched',
      );
      await loadBase();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create journal');
    } finally {
      setBusyTxnId(null);
    }
  };

  const resetRuleForm = () => {
    setEditingRuleId(null);
    setRuleName('');
    setRuleMatchField('either');
    setRulePattern('');
    setRuleSupplierId('');
    setRuleMinAmount('');
    setRuleMaxAmount('');
    setRuleCounterAccountId('');
    setRuleVatTreatment('none');
    setRuleMemo('');
    setRuleAutoApply(true);
  };

  const startEditRule = (rule: BankCodingRule) => {
    setEditingRuleId(rule.id);
    setRuleFormOpen(true);
    setRuleName(rule.name);
    setRuleMatchField(rule.matchField);
    setRulePattern(rule.pattern ?? '');
    setRuleSupplierId(rule.supplierId != null ? String(rule.supplierId) : '');
    setRuleMinAmount(rule.minAmount != null ? String(rule.minAmount) : '');
    setRuleMaxAmount(rule.maxAmount != null ? String(rule.maxAmount) : '');
    setRuleCounterAccountId(String(rule.counterAccountId));
    setRuleVatTreatment(rule.vatTreatment);
    setRuleMemo(rule.memo ?? '');
    setRuleAutoApply(rule.autoApply);
  };

  const reloadRules = async () => {
    try {
      setCodingRules(await BankReconciliationService.listCodingRules(businessId));
    } catch {
      // Keep the existing list if a refresh fails; the next loadBase retries.
    }
  };

  const saveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const counterAccountId = Number(ruleCounterAccountId);
    if (!ruleName.trim()) {
      toast.error('Give the rule a name');
      return;
    }
    if (!counterAccountId) {
      toast.error('Choose a counter account');
      return;
    }
    if (
      !rulePattern.trim() &&
      !ruleSupplierId &&
      ruleMinAmount === '' &&
      ruleMaxAmount === ''
    ) {
      toast.error('Provide a pattern, supplier or amount range');
      return;
    }
    setRuleSaving(true);
    try {
      const payload = {
        businessId,
        name: ruleName.trim(),
        matchField: ruleMatchField,
        pattern: rulePattern.trim() || null,
        supplierId: ruleSupplierId ? Number(ruleSupplierId) : null,
        minAmount: ruleMinAmount === '' ? null : ruleMinAmount,
        maxAmount: ruleMaxAmount === '' ? null : ruleMaxAmount,
        counterAccountId,
        vatTreatment: ruleVatTreatment,
        memo: ruleMemo.trim() || null,
        autoApply: ruleAutoApply,
      };
      if (editingRuleId != null) {
        await BankReconciliationService.updateCodingRule(editingRuleId, payload);
        toast.success('Coding rule updated');
      } else {
        await BankReconciliationService.createCodingRule(payload);
        toast.success('Coding rule created');
      }
      resetRuleForm();
      setRuleFormOpen(false);
      await reloadRules();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save coding rule');
    } finally {
      setRuleSaving(false);
    }
  };

  const removeRule = async (ruleId: number) => {
    if (!window.confirm('Delete this auto-coding rule?')) return;
    try {
      await BankReconciliationService.deleteCodingRule(ruleId, businessId);
      toast.success('Coding rule deleted');
      await reloadRules();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete coding rule');
    }
  };

  const handleApplyRule = async (transaction: BankStatementTransaction, ruleId?: number) => {
    setBusyTxnId(transaction.id);
    try {
      const result = await BankReconciliationService.applyRule(transaction.id, {
        businessId,
        ruleId: ruleId ?? null,
      });
      updateDetail(result);
      toast.success('Coding rule applied, journal posted and matched');
      await loadBase();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to apply coding rule');
    } finally {
      setBusyTxnId(null);
    }
  };

  const handleApplyRules = async () => {
    if (!detail) return;
    setApplyingRules(true);
    try {
      const result = await BankReconciliationService.applyRules(detail.import.id, { businessId });
      toast.success(
        `Applied ${result.appliedCount} rule(s)${
          result.skippedCount ? ` · ${result.skippedCount} line(s) left for review` : ''
        }${result.failedCount ? ` · ${result.failedCount} failed` : ''}`,
      );
      await loadDetail(detail.import.id);
      await loadBase();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to apply coding rules');
    } finally {
      setApplyingRules(false);
    }
  };

  if (loading && !accountData) {
    return <p className="text-sm text-slate-500">Loading bank reconciliation…</p>;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Bank accounts &amp; ledger mapping
        </h2>
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
          Map each banking account to a bank or cash asset account from the chart of accounts
          (e.g. 1000 Bank). Trade debtors, inventory and VAT input cannot be mapped. Imports and
          matching use that ledger account.
        </p>
        <div className="space-y-2">
          {(accountData?.bankAccounts ?? []).map((account) => (
            <div
              key={account.id}
              className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-100 p-3 dark:border-slate-700"
            >
              <div className="min-w-[200px] flex-1">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {account.label || account.bankName}
                </p>
                <p className="text-xs text-slate-500">
                  {account.bankName}
                  {account.accountHolder ? ` · ${account.accountHolder}` : ''}
                  {account.accountType ? ` · ${account.accountType}` : ''}
                </p>
              </div>
              <AppLabeledSelectInput
                label="Ledger bank account"
                className="w-72"
                value={mappingDrafts[account.id] ?? ''}
                options={[
                  { value: '', label: 'Not mapped' },
                  ...(accountData?.assetAccounts ?? []).map((ledgerAccount) => ({
                    value: String(ledgerAccount.id),
                    label: `${ledgerAccount.code} · ${ledgerAccount.name}`,
                  })),
                ]}
                onChange={(e) =>
                  setMappingDrafts((current) => ({ ...current, [account.id]: e.target.value }))
                }
                disabled={!canWrite || savingMappingId === account.id}
              />
              {canWrite && (
                <button
                  type="button"
                  onClick={() => void saveMapping(account.id)}
                  disabled={savingMappingId === account.id}
                  className="mb-0.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {savingMappingId === account.id ? 'Saving…' : 'Save mapping'}
                </button>
              )}
            </div>
          ))}
          {(accountData?.bankAccounts ?? []).length === 0 && (
            <p className="text-sm text-slate-500">
              No business bank accounts found. Add banking details in Settings → Banking first.
            </p>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Auto-coding rules ({codingRules.length})
          </h2>
          {canWrite && (
            <button
              type="button"
              onClick={() => {
                if (ruleFormOpen) {
                  resetRuleForm();
                  setRuleFormOpen(false);
                } else {
                  resetRuleForm();
                  setRuleFormOpen(true);
                }
              }}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700/50"
            >
              {ruleFormOpen ? 'Close' : 'Add rule'}
            </button>
          )}
        </div>
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
          Match statement description/reference, supplier and signed amount range (negative = money
          out), then post a journal to the counter account (optionally splitting standard 15% VAT)
          and match the line. Rules marked auto-post run on import; learned rules from manual
          categorisations are suggested for one-click confirmation.
        </p>
        {ruleFormOpen && canWrite && (
          <form
            onSubmit={(e) => void saveRule(e)}
            className="mb-3 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/40"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <AppInputLabeled
                label="Rule name *"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="Mill & Grain → Cost of sales"
                required
              />
              <AppLabeledSelectInput
                label="Match field"
                value={ruleMatchField}
                options={[
                  { value: 'either', label: 'Description or reference' },
                  { value: 'description', label: 'Description' },
                  { value: 'reference', label: 'Reference' },
                ]}
                onChange={(e) => setRuleMatchField(e.target.value as BankCodingMatchField)}
              />
              <AppInputLabeled
                label="Pattern (contains)"
                value={rulePattern}
                onChange={(e) => setRulePattern(e.target.value)}
                placeholder="mill & grain"
              />
              <AppLabeledSelectInput
                label="Supplier (optional)"
                value={ruleSupplierId}
                options={[
                  { value: '', label: 'Any supplier' },
                  ...suppliers.map((supplier) => ({
                    value: String(supplier.id),
                    label: supplier.name,
                  })),
                ]}
                onChange={(e) => setRuleSupplierId(e.target.value)}
              />
              <AppInputLabeled
                label="Min signed amount"
                type="number"
                step={0.01}
                value={ruleMinAmount}
                onChange={(e) => setRuleMinAmount(e.target.value)}
                placeholder="e.g. -5000"
              />
              <AppInputLabeled
                label="Max signed amount"
                type="number"
                step={0.01}
                value={ruleMaxAmount}
                onChange={(e) => setRuleMaxAmount(e.target.value)}
                placeholder="e.g. -1"
              />
              <AppLabeledSelectInput
                label="Counter account *"
                value={ruleCounterAccountId}
                options={[
                  { value: '', label: 'Choose account' },
                  ...ledgerAccounts
                    .filter((account) => account.isActive && account.code !== '1000')
                    .map((account) => ({
                      value: String(account.id),
                      label: `${account.code} · ${account.name} (${account.type})`,
                    })),
                ]}
                onChange={(e) => setRuleCounterAccountId(e.target.value)}
              />
              <AppLabeledSelectInput
                label="VAT treatment"
                value={ruleVatTreatment}
                options={[
                  { value: 'none', label: 'No VAT split' },
                  { value: 'standard', label: 'Standard 15% inclusive' },
                ]}
                onChange={(e) => setRuleVatTreatment(e.target.value as BankCodingVatTreatment)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <AppInputLabeled
                label="Memo (optional)"
                value={ruleMemo}
                onChange={(e) => setRuleMemo(e.target.value)}
              />
              <label className="flex items-center gap-2 pt-5 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={ruleAutoApply}
                  onChange={(e) => setRuleAutoApply(e.target.checked)}
                />
                Auto-post on import &amp; bulk apply
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={ruleSaving}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {ruleSaving ? 'Saving…' : editingRuleId != null ? 'Save rule' : 'Create rule'}
              </button>
              <button
                type="button"
                onClick={() => {
                  resetRuleForm();
                  setRuleFormOpen(false);
                }}
                className="text-xs text-slate-500 underline"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
        {codingRules.length === 0 ? (
          <p className="text-sm text-slate-500">No auto-coding rules yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-1.5">Rule</th>
                  <th className="px-3 py-1.5">Counter account</th>
                  <th className="px-3 py-1.5">VAT</th>
                  <th className="px-3 py-1.5">Auto apply</th>
                  <th className="px-3 py-1.5 text-right">Used</th>
                  <th className="px-3 py-1.5" />
                </tr>
              </thead>
              <tbody className="text-slate-600 dark:text-slate-300">
                {codingRules.map((rule) => (
                  <tr key={rule.id} className="border-t border-slate-100 dark:border-slate-700">
                    <td className="px-3 py-1.5">
                      <span className="font-medium text-slate-800 dark:text-slate-100">
                        {rule.name}
                      </span>
                      {rule.source === 'learned' && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                          learned
                        </span>
                      )}
                      {rule.pattern && (
                        <p className="text-slate-400">
                          {rule.matchField} contains “{rule.pattern}”
                        </p>
                      )}
                      {rule.supplierName && (
                        <p className="text-slate-400">Supplier: {rule.supplierName}</p>
                      )}
                      {(rule.minAmount != null || rule.maxAmount != null) && (
                        <p className="text-slate-400">
                          Amount {rule.minAmount ?? '−∞'} to {rule.maxAmount ?? '+∞'}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-1.5">
                      {rule.counterAccountCode} {rule.counterAccountName}
                    </td>
                    <td className="px-3 py-1.5">
                      {rule.vatTreatment === 'standard' ? 'Standard 15%' : 'None'}
                    </td>
                    <td className="px-3 py-1.5">{rule.autoApply ? 'Yes' : 'Suggest only'}</td>
                    <td className="px-3 py-1.5 text-right">{rule.timesMatched}</td>
                    <td className="px-3 py-1.5 text-right">
                      {canWrite && (
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => startEditRule(rule)}
                            className="text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeRule(rule.id)}
                            className="text-red-600 hover:underline dark:text-red-400"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canWrite && (
        <form
          onSubmit={(e) => void handleImport(e)}
          className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Import bank statement CSV
          </h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Supported presets detect common South African bank columns; auto-detect works for most
            US-style headers. Duplicate lines (same date, amount and reference) are skipped.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <AppLabeledSelectInput
              label="Bank account *"
              value={importBankingId}
              options={mappedBankAccounts.map((account) => ({
                value: String(account.id),
                label: account.label || account.bankName,
              }))}
              onChange={(e) => setImportBankingId(e.target.value)}
            />
            <AppLabeledSelectInput
              label="CSV preset"
              value={preset}
              options={[
                { value: 'auto', label: 'Auto-detect headers' },
                ...presets.map((item) => ({ value: item.key, label: item.label })),
              ]}
              onChange={(e) => setPreset(e.target.value)}
            />
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label htmlFor="bank-csv-file" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                CSV file
              </label>
              <input
                id="bank-csv-file"
                type="file"
                accept=".csv,text/csv,text/plain"
                onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-slate-500 file:mr-2 file:rounded-md file:border-0 file:bg-slate-100 file:px-2.5 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200 dark:text-slate-400 dark:file:bg-slate-700 dark:file:text-slate-200"
              />
              {fileName && <span className="text-[11px] text-slate-400">{fileName}</span>}
            </div>
          </div>
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setStatementDetailsOpen((open) => !open)}
              aria-expanded={statementDetailsOpen}
              className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              {statementDetailsOpen ? '▾' : '▸'} Statement details (optional)
            </button>
            {statementDetailsOpen && (
              <div className="mt-2 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-700 dark:bg-slate-900/40">
                <AppInputLabeled
                  label="Opening balance (optional)"
                  type="number"
                  step={0.01}
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                />
                <AppInputLabeled
                  label="Closing balance (optional)"
                  type="number"
                  step={0.01}
                  value={closingBalance}
                  onChange={(e) => setClosingBalance(e.target.value)}
                />
                <AppInputLabeled
                  label="Period start (optional)"
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                />
                <AppInputLabeled
                  label="Period end (optional)"
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                />
              </div>
            )}
          </div>
          <div className="mt-3">
            <AppLabeledAreaInput
              label="CSV text (or paste here)"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              rows={4}
              placeholder="Date,Description,Reference,Debit,Credit,Balance…"
            />
          </div>
          <button
            type="submit"
            disabled={importing || mappedBankAccounts.length === 0}
            className="mt-3 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {importing ? 'Importing…' : 'Import statement'}
          </button>
          {mappedBankAccounts.length === 0 && (
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
              Save a ledger account mapping for a bank account first.
            </p>
          )}
        </form>
      )}

      {importSummary && (
        <div
          role="status"
          className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
        >
          <div>
            <p className="font-semibold">
              Import complete — {importSummary.importedCount} transaction
              {importSummary.importedCount === 1 ? '' : 's'} imported
            </p>
            <p className="text-xs opacity-80">
              {importSummary.duplicateCount} duplicate{importSummary.duplicateCount === 1 ? '' : 's'} skipped ·{' '}
              {importSummary.skippedInvalidCount} invalid row{importSummary.skippedInvalidCount === 1 ? '' : 's'} skipped
              {importSummary.coding?.appliedCount
                ? ` · ${importSummary.coding.appliedCount} auto-coded by rules`
                : ''}
            </p>
            {importSummary.errors.length > 0 && (
              <ul className="mt-1 list-disc pl-4 text-xs">
                {importSummary.errors.slice(0, 5).map((error) => (
                  <li key={error.row}>
                    Line {error.row}: {error.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button
            type="button"
            onClick={() => setImportSummary(null)}
            className="text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
          Statement imports
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-1.5">Bank account</th>
                <th className="px-4 py-1.5">Period</th>
                <th className="px-4 py-1.5 text-right">Transactions</th>
                <th className="px-4 py-1.5 text-right">Closing balance</th>
                <th className="px-4 py-1.5">File</th>
                <th className="px-4 py-1.5">Status</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {imports.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => setSelectedImportId(row.id)}
                  className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40 ${
                    selectedImportId === row.id ? 'bg-indigo-50/60 dark:bg-indigo-950/30' : ''
                  }`}
                >
                  <td className="px-4 py-1.5 font-medium">
                    {bankLabelById.get(row.bankingDetailsId) ?? `Bank account #${row.bankingDetailsId}`}
                  </td>
                  <td className="px-4 py-1.5">
                    {row.periodStart ? formatDateOnly(row.periodStart) : '—'} –{' '}
                    {row.periodEnd ? formatDateOnly(row.periodEnd) : '—'}
                  </td>
                  <td className="px-4 py-1.5 text-right">{row.transactionCount}</td>
                  <td className="px-4 py-1.5 text-right tabular-nums">
                    {row.closingBalance != null ? formatCurrency(Number(row.closingBalance)) : '—'}
                  </td>
                  <td className="px-4 py-1.5 text-slate-500">
                    {row.source === 'bank_feed' && (
                      <span className="mr-1.5 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">
                        Live feed
                      </span>
                    )}
                    {row.fileName || '—'}
                  </td>
                  <td className="px-4 py-1.5">
                    {row.closedAt ? (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                        Closed
                      </span>
                    ) : (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        Open
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {imports.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No statements imported yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detailLoading && <p className="text-sm text-slate-500">Loading reconciliation…</p>}

      {detail && !detailLoading && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Statement closing balance
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
                {formatCurrency(detail.summary.statementClosingBalance)}
              </p>
              <p className="text-[11px] text-slate-400">As at {formatDateOnly(detail.summary.asOf)}</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Book balance (ledger)
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
                {formatCurrency(detail.summary.bookBalance)}
              </p>
              <p className="text-[11px] text-slate-400">Bank account ledger to date</p>
            </div>
            <div
              className={`rounded-lg border px-4 py-3 ${
                Math.abs(detail.summary.difference) < 0.005
                  ? 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30'
                  : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Difference
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
                {formatCurrency(detail.summary.difference)}
              </p>
              <p className="text-[11px] text-slate-500">Statement − book</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Status
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {detail.summary.closed
                  ? 'Closed / locked'
                  : detail.summary.reconciled
                    ? 'Reconciled'
                    : 'Unreconciled'}
              </p>
              <p className="text-[11px] text-slate-400">
                {detail.summary.closed
                  ? `Closed ${formatDateOnly(detail.summary.closedAt)}${
                      detail.summary.closedByUserName ||
                      detail.summary.closedByUserEmail
                        ? ` by ${detail.summary.closedByUserName ?? detail.summary.closedByUserEmail}`
                        : ''
                    }`
                  : `${detail.summary.unmatchedStatementCount} statement · ${detail.summary.unmatchedBookCount} book unmatched`}
              </p>
            </div>
          </div>

          {detail.summary.closed ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-xs text-slate-700 dark:border-slate-600 dark:bg-slate-900/50 dark:text-slate-200">
              <span>
                <strong>Reconciliation locked.</strong> Matches, unmatching and journals are frozen
                until this reconciliation is reopened.
                {detail.summary.closedAt
                  ? ` Closed ${formatDateOnly(detail.summary.closedAt)}${
                      detail.summary.closedByUserName
                        ? ` by ${detail.summary.closedByUserName}`
                        : ''
                    }.`
                  : ''}
              </span>
              {canWrite && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleReopenReconciliation()}
                  className="rounded-md border border-slate-400 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white disabled:opacity-50 dark:border-slate-500 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {actionBusy ? 'Working…' : 'Reopen reconciliation'}
                </button>
              )}
            </div>
          ) : (
            canWrite && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={
                    actionBusy ||
                    applyingRules ||
                    detail.summary.unmatchedStatementCount === 0 ||
                    codingRules.length === 0
                  }
                  onClick={() => void handleApplyRules()}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700/50"
                >
                  {applyingRules ? 'Applying rules…' : 'Apply coding rules'}
                </button>
                <button
                  type="button"
                  disabled={actionBusy || detail.summary.unmatchedStatementCount === 0}
                  onClick={() => void handleBatchMatch()}
                  className="rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
                >
                  {actionBusy ? 'Working…' : 'Batch match exact candidates'}
                </button>
                <button
                  type="button"
                  disabled={actionBusy || detail.summary.unmatchedStatementCount > 0}
                  title={
                    detail.summary.unmatchedStatementCount > 0
                      ? 'Match all statement lines before closing'
                      : 'Lock this reconciliation'
                  }
                  onClick={() => void handleCloseReconciliation()}
                  className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  Close reconciliation
                </button>
              </div>
            )
          )}

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
              Statement transactions
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                  <tr>
                    <th className="px-4 py-1.5">Date</th>
                    <th className="px-4 py-1.5">Description</th>
                    <th className="px-4 py-1.5">Reference</th>
                    <th className="px-4 py-1.5 text-right">Amount</th>
                    <th className="px-4 py-1.5">Reconciliation</th>
                  </tr>
                </thead>
                <tbody className="text-slate-600 dark:text-slate-300">
                  {detail.allTransactions.map((txn) => {
                    const matches = txn.matches ?? [];
                    const isFullyMatched = Math.round(txn.residualAmount * 100) === 0;
                    const isPartial = matches.length > 0 && !isFullyMatched;
                    const suggestions = txn.suggestions ?? [];
                    const codingSuggestions = txn.codingSuggestions ?? [];
                    const busy = busyTxnId === txn.id;
                    const pickerOpen = matchPickerTxnId === txn.id;
                    const query = matchQuery.trim().toLowerCase();
                    const canEdit = canWrite && !detail.summary.closed;
                    const txnSign = Math.sign(txn.residualAmount || txn.amount);
                    const eligibleBook = detail.unmatchedBook.filter(
                      (entry) =>
                        Math.sign(entry.residualAmount || entry.amount) === txnSign &&
                        Math.abs(entry.residualAmount) <= Math.abs(txn.residualAmount) + 0.01,
                    );
                    const filteredBook = eligibleBook.filter((entry) => {
                      if (!query) return true;
                      return [
                        sourceLabel(entry),
                        entry.memo,
                        entry.reference ?? '',
                        formatDateOnly(entry.entryDate),
                        String(entry.amount),
                        String(entry.residualAmount),
                      ]
                        .join(' ')
                        .toLowerCase()
                        .includes(query);
                    });
                    return (
                      <tr
                        key={txn.id}
                        className={`border-t border-slate-100 align-top dark:border-slate-700 ${
                          isFullyMatched
                            ? 'bg-emerald-50/30 dark:bg-emerald-950/10'
                            : 'bg-amber-50/30 dark:bg-amber-950/10'
                        }`}
                      >
                        <td className="px-4 py-2 whitespace-nowrap">{formatDateOnly(txn.date)}</td>
                        <td className="px-4 py-2">{txn.description}</td>
                        <td className="px-4 py-2 text-slate-500">{txn.reference || '—'}</td>
                        <td
                          className={`px-4 py-2 text-right font-medium tabular-nums ${
                            txn.amount >= 0
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-red-700 dark:text-red-300'
                          }`}
                        >
                          {txn.amount >= 0 ? '+' : ''}
                          {formatCurrency(txn.amount)}
                        </td>
                        <td className="px-4 py-2">
                          <div className="space-y-2">
                            {matches.length > 0 && (
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                      isFullyMatched
                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                                        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                    }`}
                                  >
                                    {isFullyMatched ? 'Matched' : 'Partially matched'}
                                  </span>
                                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {formatCurrency(Math.abs(txn.matchedAmount))} of{' '}
                                    {formatCurrency(Math.abs(txn.amount))}
                                  </span>
                                  {canEdit && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleUnmatch(txn.id)}
                                      className="text-[11px] font-medium text-slate-500 underline hover:text-slate-700 disabled:opacity-50"
                                    >
                                      Unmatch all
                                    </button>
                                  )}
                                </div>
                                <ul className="space-y-1">
                                  {matches.map((match) => (
                                    <li
                                      key={match.id}
                                      className="flex flex-wrap items-center gap-2 rounded border border-slate-200 bg-white/80 px-2 py-1 text-[11px] dark:border-slate-600 dark:bg-slate-800/70"
                                    >
                                      <span className="font-medium text-slate-700 dark:text-slate-200">
                                        {sourceLabel(match)} · {formatDateOnly(match.entryDate)}
                                      </span>
                                      <span className="tabular-nums text-slate-600 dark:text-slate-300">
                                        {formatCurrency(Math.abs(match.amount))}
                                      </span>
                                      {canEdit && (
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => void handleUnmatch(txn.id, match.id)}
                                          className="text-slate-500 underline hover:text-red-600 disabled:opacity-50"
                                        >
                                          Remove
                                        </button>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {!isFullyMatched && (
                              <div className="space-y-2">
                                {!isPartial && (
                                  <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                    Unmatched
                                  </span>
                                )}
                                <span className="block text-[11px] font-medium text-amber-800 dark:text-amber-300">
                                  Residual {formatCurrency(txn.residualAmount)}
                                </span>
                                {suggestions.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {suggestions.map((suggestion) => (
                                      <button
                                        key={suggestion.journalEntryId}
                                        type="button"
                                        disabled={!canEdit || busy}
                                        onClick={() =>
                                          void handleMatch(txn.id, suggestion.journalEntryId)
                                        }
                                        className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
                                      >
                                        Match {sourceLabel(suggestion)} ·{' '}
                                        {formatDateOnly(suggestion.entryDate)}
                                        {suggestion.dateDiffDays != null
                                          ? ` (${suggestion.dateDiffDays}d)`
                                          : ''}
                                        {suggestion.refMatch ? ' · ref' : ''}
                                        {Math.abs(
                                          suggestion.residualAmount - txn.residualAmount,
                                        ) > 0.005
                                          ? ` · ${formatCurrency(Math.abs(suggestion.residualAmount))}`
                                          : ''}
                                      </button>
                                    ))}
                                  </div>
                                )}
                                {suggestions.length === 0 && (
                                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                                    No close book match.
                                  </span>
                                )}
                                {codingSuggestions.length > 0 && (
                                  <div className="space-y-1">
                                    <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                      Coding rules
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {codingSuggestions.map((suggestion) => (
                                        <button
                                          key={`${suggestion.ruleId}-${suggestion.counterAccountId}`}
                                          type="button"
                                          disabled={!canEdit || busy}
                                          onClick={() => void handleApplyRule(txn, suggestion.ruleId)}
                                          className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                        >
                                          Apply rule: {suggestion.name} → {suggestion.counterAccountCode}{' '}
                                          {suggestion.counterAccountName}
                                          {suggestion.vatTreatment === 'standard' ? ' · VAT 15%' : ''}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {canEdit && !pickerOpen && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setMatchPickerTxnId(txn.id);
                                      setMatchQuery('');
                                      setMatchAmount('');
                                    }}
                                    className="block text-[11px] font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
                                  >
                                    Match another entry…
                                  </button>
                                )}
                                {canEdit && pickerOpen && (
                                  <div className="space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-2 dark:border-slate-600 dark:bg-slate-900/40">
                                    <AppInputLabeled
                                      label="Search unmatched book entries"
                                      value={matchQuery}
                                      onChange={(e) => setMatchQuery(e.target.value)}
                                      placeholder="Date, source, memo, reference…"
                                    />
                                    <AppInputLabeled
                                      label="Amount to allocate (optional)"
                                      type="number"
                                      min={0.01}
                                      step={0.01}
                                      value={matchAmount}
                                      onChange={(e) => setMatchAmount(e.target.value)}
                                      placeholder="Defaults to the lower residual"
                                    />
                                    {eligibleBook.length === 0 ? (
                                      <p className="text-[11px] text-slate-500">
                                        No unmatched book entry fits this residual.
                                      </p>
                                    ) : filteredBook.length === 0 ? (
                                      <p className="text-[11px] text-slate-500">
                                        No entries match your search.
                                      </p>
                                    ) : (
                                      <div className="max-h-40 space-y-1 overflow-y-auto">
                                        {filteredBook.map((entry) => (
                                          <button
                                            key={entry.journalEntryId}
                                            type="button"
                                            disabled={busy}
                                            onClick={() =>
                                              void handleMatch(
                                                txn.id,
                                                entry.journalEntryId,
                                                matchAmount,
                                              )
                                            }
                                            className="flex w-full items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2 py-1 text-left text-[11px] hover:border-indigo-300 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
                                          >
                                            <span className="min-w-0 truncate">
                                              <span className="font-medium">
                                                {sourceLabel(entry)}
                                              </span>
                                              {' · '}
                                              {formatDateOnly(entry.entryDate)}
                                              {(entry.memo || entry.reference) && (
                                                <span className="text-slate-500">
                                                  {' · '}
                                                  {entry.memo}
                                                  {entry.reference
                                                    ? ` (${entry.reference})`
                                                    : ''}
                                                </span>
                                              )}
                                            </span>
                                            <span className="shrink-0 tabular-nums font-medium">
                                              {formatCurrency(entry.residualAmount)}
                                            </span>
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setMatchPickerTxnId(null);
                                        setMatchQuery('');
                                        setMatchAmount('');
                                      }}
                                      className="text-[11px] text-slate-500 underline"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                )}
                                {canEdit && journalTxnId !== txn.id && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setJournalTxnId(txn.id);
                                      setCounterAccountId('');
                                      setJournalMemo('');
                                      setJournalVatTreatment('none');
                                    }}
                                    className="block text-[11px] font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
                                  >
                                    Create journal for residual (fees/interest/other)
                                  </button>
                                )}
                                {canEdit && journalTxnId === txn.id && (
                                  <div className="mt-2 space-y-2 rounded-md border border-slate-200 bg-slate-50 p-2 dark:border-slate-600 dark:bg-slate-900/40">
                                    <AppLabeledSelectInput
                                      label="Counter account"
                                      value={counterAccountId}
                                      options={counterAccountOptions}
                                      onChange={(e) => setCounterAccountId(e.target.value)}
                                    />
                                    <AppInputLabeled
                                      label="Memo (optional)"
                                      value={journalMemo}
                                      onChange={(e) => setJournalMemo(e.target.value)}
                                    />
                                    <AppLabeledSelectInput
                                      label="VAT treatment"
                                      value={journalVatTreatment}
                                      options={[
                                        { value: 'none', label: 'No VAT split' },
                                        { value: 'standard', label: 'Standard 15% inclusive' },
                                      ]}
                                      onChange={(e) =>
                                        setJournalVatTreatment(
                                          e.target.value as BankCodingVatTreatment,
                                        )
                                      }
                                    />
                                    <div className="flex flex-wrap gap-2">
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleCreateJournal(txn)}
                                        className="rounded bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                                      >
                                        {busy ? 'Posting…' : 'Post journal & match'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setJournalTxnId(null)}
                                        className="text-[11px] text-slate-500 underline"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {detail.allTransactions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                        No statement transactions.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            <div className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
              Unmatched book entries (bank ledger to date)
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                  <tr>
                    <th className="px-4 py-1.5">Date</th>
                    <th className="px-4 py-1.5">Source</th>
                    <th className="px-4 py-1.5">Memo / reference</th>
                    <th className="px-4 py-1.5 text-right">Amount</th>
                    <th className="px-4 py-1.5 text-right">Residual</th>
                    <th className="px-4 py-1.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-slate-600 dark:text-slate-300">
                  {detail.unmatchedBook.map((entry) => {
                    const pickerOpen = bookPickerEntryId === entry.journalEntryId;
                    const canEdit = canWrite && !detail.summary.closed;
                    const entrySign = Math.sign(entry.residualAmount || entry.amount);
                    const query = bookPickerQuery.trim().toLowerCase();
                    const filteredCandidates = statementCandidates.filter((candidate) => {
                      if (Math.sign(candidate.residualAmount || candidate.amount) !== entrySign) {
                        return false;
                      }
                      if (!query) return true;
                      return [
                        candidate.date,
                        candidate.description,
                        candidate.reference ?? '',
                        String(candidate.amount),
                        String(candidate.residualAmount),
                      ]
                        .join(' ')
                        .toLowerCase()
                        .includes(query);
                    });
                    return (
                      <tr key={entry.journalEntryId} className="border-t border-slate-100 align-top dark:border-slate-700">
                        <td className="px-4 py-1.5 whitespace-nowrap">{formatDateOnly(entry.entryDate)}</td>
                        <td className="px-4 py-1.5">{sourceLabel(entry)}</td>
                        <td className="px-4 py-1.5">
                          {entry.memo}
                          {entry.reference ? ` · ${entry.reference}` : ''}
                        </td>
                        <td className="px-4 py-1.5 text-right tabular-nums">
                          {formatCurrency(entry.amount)}
                          {Math.abs(entry.matchedAmount) > 0.005 && (
                            <div className="text-[10px] text-slate-400">
                              matched {formatCurrency(Math.abs(entry.matchedAmount))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-1.5 text-right font-medium tabular-nums text-amber-800 dark:text-amber-300">
                          {formatCurrency(entry.residualAmount)}
                        </td>
                        <td className="px-4 py-1.5">
                          {canEdit && !pickerOpen && (
                            <button
                              type="button"
                              disabled={busyTxnId != null}
                              onClick={() => void openBookPicker(entry.journalEntryId)}
                              className="text-[11px] font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
                            >
                              Match statement line…
                            </button>
                          )}
                          {canEdit && pickerOpen && (
                            <div className="min-w-[18rem] space-y-1.5 rounded-md border border-slate-200 bg-slate-50 p-2 dark:border-slate-600 dark:bg-slate-900/40">
                              <AppInputLabeled
                                label="Search open statement lines"
                                value={bookPickerQuery}
                                onChange={(e) => setBookPickerQuery(e.target.value)}
                                placeholder="Date, description, reference…"
                              />
                              <AppInputLabeled
                                label="Amount to allocate (optional)"
                                type="number"
                                min={0.01}
                                step={0.01}
                                value={bookPickerAmount}
                                onChange={(e) => setBookPickerAmount(e.target.value)}
                                placeholder="Defaults to the lower residual"
                              />
                              {candidatesLoading ? (
                                <p className="text-[11px] text-slate-500">Loading statement lines…</p>
                              ) : filteredCandidates.length === 0 ? (
                                <p className="text-[11px] text-slate-500">
                                  No open statement line with the same direction.
                                </p>
                              ) : (
                                <div className="max-h-40 space-y-1 overflow-y-auto">
                                  {filteredCandidates.map((candidate) => (
                                    <button
                                      key={candidate.id}
                                      type="button"
                                      disabled={busyTxnId != null}
                                      onClick={() =>
                                        void handleMatchFromBook(
                                          entry.journalEntryId,
                                          candidate.id,
                                        )
                                      }
                                      className="flex w-full items-center justify-between gap-2 rounded border border-slate-200 bg-white px-2 py-1 text-left text-[11px] hover:border-indigo-300 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700"
                                    >
                                      <span className="min-w-0 truncate">
                                        <span className="font-medium">
                                          {formatDateOnly(candidate.date)}
                                        </span>
                                        {' · '}
                                        {candidate.description}
                                        {candidate.reference
                                          ? ` · ${candidate.reference}`
                                          : ''}
                                      </span>
                                      <span className="shrink-0 tabular-nums font-medium">
                                        {formatCurrency(candidate.residualAmount)}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setBookPickerEntryId(null);
                                  setBookPickerQuery('');
                                  setBookPickerAmount('');
                                }}
                                className="text-[11px] text-slate-500 underline"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {detail.unmatchedBook.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                        All book bank entries to date are matched.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}

export default BankReconciliationSection;

import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import LedgerService from '@/services/ledgerService';
import type { LedgerAccount } from '@/types/ledger';
import { formatCurrency } from '@/utils/currency';
import { localDateISO } from '@/utils/localDateISO';

interface BalanceDraft {
  debit: string;
  credit: string;
}

export function OpeningBalancesSection({
  businessId,
  canWrite,
}: {
  businessId: number;
  canWrite: boolean;
}) {
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [asOfDate, setAsOfDate] = useState(localDateISO());
  const [draft, setDraft] = useState<Record<number, BalanceDraft>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [accountRows, opening] = await Promise.all([
        LedgerService.listAccounts(businessId),
        LedgerService.getOpeningBalances(businessId),
      ]);
      setAccounts(accountRows);
      const next: Record<number, BalanceDraft> = {};
      for (const account of accountRows) next[account.id] = { debit: '', credit: '' };
      for (const line of opening.lines) {
        next[line.accountId] = {
          debit: Number(line.debit) ? String(Number(line.debit)) : '',
          credit: Number(line.credit) ? String(Number(line.credit)) : '',
        };
      }
      setDraft(next);
      if (opening.entry) setAsOfDate(String(opening.entry.entryDate).slice(0, 10));
      setHasSaved(Boolean(opening.entry));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load opening balances');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    let debitCents = 0;
    let creditCents = 0;
    for (const value of Object.values(draft)) {
      debitCents += Math.round((Number(value.debit) || 0) * 100);
      creditCents += Math.round((Number(value.credit) || 0) * 100);
    }
    return {
      debit: debitCents / 100,
      credit: creditCents / 100,
      diff: (debitCents - creditCents) / 100,
    };
  }, [draft]);

  const updateDraft = (accountId: number, patch: Partial<BalanceDraft>) => {
    setDraft((current) => ({
      ...current,
      [accountId]: { ...(current[accountId] ?? { debit: '', credit: '' }), ...patch },
    }));
  };

  const handleSave = async () => {
    if (Math.abs(totals.diff) > 0.004) {
      toast.error('Opening balances must balance (debits = credits)');
      return;
    }
    const lines = accounts
      .filter((account) => {
        const row = draft[account.id];
        return row && (Number(row.debit) || Number(row.credit));
      })
      .map((account) => ({
        accountId: account.id,
        debit: draft[account.id]?.debit || '0',
        credit: draft[account.id]?.credit || '0',
      }));
    if (lines.length === 1) {
      toast.error('Add at least two lines or clear a line');
      return;
    }
    setSaving(true);
    try {
      await LedgerService.saveOpeningBalances({ businessId, asOfDate, lines });
      toast.success(lines.length ? 'Opening balances saved' : 'Opening balances cleared');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save opening balances');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (!confirm('Clear saved opening balances?')) return;
    setSaving(true);
    try {
      await LedgerService.saveOpeningBalances({ businessId, asOfDate, lines: [] });
      toast.success('Opening balances cleared');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to clear opening balances');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-xl text-xs text-slate-500 dark:text-slate-400">
            Enter opening debit/credit balances per account (bank, debtors, creditors, VAT, retained
            earnings). The journal must balance. Once saved it posts one opening-balance journal entry
            dated on the opening date.
          </div>
          <AppInputLabeled
            label="Opening date"
            type="date"
            className="w-44"
            value={asOfDate}
            onChange={(e) => setAsOfDate(e.target.value)}
            disabled={!canWrite || saving}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
          <span>Debits {formatCurrency(totals.debit)}</span>
          <span>Credits {formatCurrency(totals.credit)}</span>
          <span className={Math.abs(totals.diff) < 0.005 ? 'text-emerald-600' : 'text-red-600'}>
            Difference {formatCurrency(totals.diff)}
          </span>
          {hasSaved && <span className="text-emerald-600">Saved opening balances loaded</span>}
        </div>
        {canWrite && (
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || loading}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save opening balances'}
            </button>
            {hasSaved && (
              <button
                type="button"
                onClick={() => void handleClear()}
                disabled={saving}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/30"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-2">Account</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2 text-right">Debit</th>
                <th className="px-4 py-2 text-right">Credit</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {accounts
                .filter((account) => account.isActive)
                .map((account) => {
                  const row = draft[account.id] ?? { debit: '', credit: '' };
                  return (
                    <tr key={account.id} className="border-t border-slate-100 dark:border-slate-700">
                      <td className="px-4 py-2">
                        <span className="mr-2 font-mono text-xs text-slate-400">{account.code}</span>
                        {account.name}
                      </td>
                      <td className="px-4 py-2 capitalize">{account.type}</td>
                      <td className="px-4 py-2 text-right">
                        <AppInputLabeled
                          label="Debit"
                          type="number"
                          min={0}
                          step={0.01}
                          value={row.debit}
                          onChange={(e) =>
                            updateDraft(account.id, { debit: e.target.value, credit: '' })
                          }
                          disabled={!canWrite || saving}
                        />
                      </td>
                      <td className="px-4 py-2 text-right">
                        <AppInputLabeled
                          label="Credit"
                          type="number"
                          min={0}
                          step={0.01}
                          value={row.credit}
                          onChange={(e) =>
                            updateDraft(account.id, { credit: e.target.value, debit: '' })
                          }
                          disabled={!canWrite || saving}
                        />
                      </td>
                    </tr>
                  );
                })}
              {loading && accounts.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                    Loading accounts…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default OpeningBalancesSection;

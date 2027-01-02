import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { LuPencil, LuPlus, LuTrash2 } from 'react-icons/lu';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import LedgerService from '@/services/ledgerService';
import PracticeService from '@/services/practiceService';
import type { JournalEntryDetail, LedgerAccount } from '@/types/ledger';
import { formatCurrency } from '@/utils/currency';
import { localDateISO } from '@/utils/localDateISO';

interface DraftLine {
  key: string;
  accountId: string;
  debit: string;
  credit: string;
  memo: string;
}

function newLine(): DraftLine {
  return {
    key: crypto.randomUUID?.() ?? `line-${Date.now()}-${Math.random()}`,
    accountId: '',
    debit: '',
    credit: '',
    memo: '',
  };
}

export function JournalSection({
  businessId,
  canWrite,
}: {
  businessId: number;
  canWrite: boolean;
}) {
  const [entries, setEntries] = useState<JournalEntryDetail[]>([]);
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [entryDate, setEntryDate] = useState(localDateISO());
  const [memo, setMemo] = useState('');
  const [reference, setReference] = useState('');
  const [lines, setLines] = useState<DraftLine[]>(() => [newLine(), newLine()]);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [reversingId, setReversingId] = useState<number | null>(null);
  const [reversalDate, setReversalDate] = useState(localDateISO());
  const [reversalMemo, setReversalMemo] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [entryRows, accountRows] = await Promise.all([
        LedgerService.listJournalEntries(businessId, { limit: 100 }),
        LedgerService.listAccounts(businessId),
      ]);
      setEntries(entryRows);
      setAccounts(accountRows);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load journal');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  const accountOptions = useMemo(
    () =>
      accounts
        .filter((account) => account.isActive)
        .map((account) => ({
          value: String(account.id),
          label: `${account.code} · ${account.name}`,
        })),
    [accounts],
  );

  const reversedIds = useMemo(
    () =>
      new Set(
        entries
          .map((detail) => detail.entry.reversedJournalEntryId)
          .filter((value): value is number => value != null),
      ),
    [entries],
  );

  const totals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    for (const line of lines) {
      debit += Math.round((Number(line.debit) || 0) * 100);
      credit += Math.round((Number(line.credit) || 0) * 100);
    }
    return { debit: debit / 100, credit: credit / 100, diff: (debit - credit) / 100 };
  }, [lines]);

  const updateLine = (key: string, patch: Partial<DraftLine>) => {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memo.trim()) {
      toast.error('Add a memo');
      return;
    }
    const parsedLines = lines
      .filter((line) => line.accountId && (line.debit || line.credit))
      .map((line) => ({
        accountId: Number(line.accountId),
        debit: line.debit || '0',
        credit: line.credit || '0',
        memo: line.memo.trim() || null,
      }));
    if (parsedLines.length < 2) {
      toast.error('Add at least two lines');
      return;
    }
    if (Math.abs(totals.diff) > 0.004) {
      toast.error('Debits and credits must balance');
      return;
    }
    setSaving(true);
    try {
      if (editingId != null) {
        await LedgerService.updateManualJournal(editingId, {
          entryDate,
          memo: memo.trim(),
          reference: reference.trim() || null,
          lines: parsedLines,
        });
        toast.success('Manual journal updated');
        setEditingId(null);
      } else {
        await LedgerService.createManualJournal({
          businessId,
          entryDate,
          memo: memo.trim(),
          reference: reference.trim() || null,
          lines: parsedLines,
        });
        toast.success('Manual journal posted');
      }
      setMemo('');
      setReference('');
      setLines([newLine(), newLine()]);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to post journal');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (detail: JournalEntryDetail) => {
    setEditingId(detail.entry.id);
    setReversingId(null);
    setEntryDate(String(detail.entry.entryDate).slice(0, 10));
    setMemo(detail.entry.memo);
    setReference(detail.entry.reference ?? '');
    setLines(
      detail.lines.map((line) => ({
        key: crypto.randomUUID?.() ?? `line-${Date.now()}-${Math.random()}`,
        accountId: String(line.accountId),
        debit: Number(line.debit) ? String(line.debit) : '',
        credit: Number(line.credit) ? String(line.credit) : '',
        memo: line.lineMemo ?? '',
      })),
    );
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEntryDate(localDateISO());
    setMemo('');
    setReference('');
    setLines([newLine(), newLine()]);
  };

  const startReverse = (id: number) => {
    setReversingId(id);
    setReversalDate(localDateISO());
    setReversalMemo('');
  };

  const submitReverse = async (id: number) => {
    if (!reversalDate) {
      toast.error('Choose a reversal date');
      return;
    }
    setBusyId(id);
    try {
      await LedgerService.reverseJournalEntry(id, {
        businessId,
        reversalDate,
        memo: reversalMemo.trim() || null,
      });
      toast.success('Reversing journal posted');
      setReversingId(null);
      setReversalMemo('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to reverse journal');
    } finally {
      setBusyId(null);
    }
  };

  const reviewEntry = async (id: number, decision: 'approve' | 'reject') => {
    setReviewingId(id);
    try {
      await PracticeService.reviewJournalEntry(businessId, id, { decision });
      toast.success(decision === 'approve' ? 'Journal approved' : 'Journal rejected');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to review journal');
    } finally {
      setReviewingId(null);
    }
  };

  const removeEntry = async (id: number) => {
    if (!confirm('Delete this manual journal entry?')) return;
    setBusyId(id);
    try {
      await LedgerService.deleteManualJournal(id, businessId);
      toast.success('Manual journal deleted');
      if (editingId === id) cancelEdit();
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete journal');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {canWrite && (
        <form
          onSubmit={(e) => void submit(e)}
          className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {editingId != null ? `Edit manual journal #${editingId}` : 'New manual journal'}
            </h2>
            {editingId != null && (
              <button
                type="button"
                onClick={cancelEdit}
                className="text-xs font-medium text-slate-500 underline hover:text-slate-700 dark:text-slate-400"
              >
                Cancel edit
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <AppInputLabeled
              label="Date"
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
            />
            <AppInputLabeled
              label="Memo"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              placeholder="e.g. Depreciation, wages, opening adjustment"
              required
            />
            <AppInputLabeled
              label="Reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>

          <div className="mt-4 space-y-2">
            {lines.map((line) => (
              <div key={line.key} className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))_minmax(0,1fr)_auto] sm:items-end">
                <AppLabeledSelectInput
                  label="Account"
                  value={line.accountId}
                  options={accountOptions}
                  onChange={(e) => updateLine(line.key, { accountId: e.target.value })}
                />
                <AppInputLabeled
                  label="Debit"
                  type="number"
                  min={0}
                  step={0.01}
                  value={line.debit}
                  onChange={(e) => updateLine(line.key, { debit: e.target.value, credit: '' })}
                />
                <AppInputLabeled
                  label="Credit"
                  type="number"
                  min={0}
                  step={0.01}
                  value={line.credit}
                  onChange={(e) => updateLine(line.key, { credit: e.target.value, debit: '' })}
                />
                <AppInputLabeled
                  label="Line memo"
                  value={line.memo}
                  onChange={(e) => updateLine(line.key, { memo: e.target.value })}
                />
                <button
                  type="button"
                  aria-label="Remove line"
                  disabled={lines.length <= 2}
                  onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))}
                  className="mb-0.5 rounded-lg border border-slate-200 px-2 py-2 text-slate-500 hover:bg-slate-50 disabled:opacity-30 dark:border-slate-600 dark:text-slate-400 dark:hover:bg-slate-700"
                >
                  <LuTrash2 size={14} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setLines((current) => [...current, newLine()])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LuPlus size={13} />
              Add line
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-xs dark:border-slate-700">
            <div className="flex gap-4 text-slate-600 dark:text-slate-300">
              <span>Debits {formatCurrency(totals.debit)}</span>
              <span>Credits {formatCurrency(totals.credit)}</span>
              <span className={Math.abs(totals.diff) < 0.005 ? 'text-emerald-600' : 'text-red-600'}>
                Difference {formatCurrency(totals.diff)}
              </span>
            </div>
            <button
              type="submit"
              disabled={saving || Math.abs(totals.diff) > 0.004}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving
                ? 'Saving…'
                : editingId != null
                  ? 'Save changes'
                  : 'Post journal'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {entries.map((detail) => (
          <div
            key={detail.entry.id}
            className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2 text-xs dark:border-slate-700">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {String(detail.entry.entryDate).slice(0, 10)}
              </span>
              <span className="text-slate-500">{detail.entry.memo}</span>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                {detail.entry.sourceType.replace(/_/g, ' ')}
              </span>
              <span
                title={detail.entry.reviewNote ?? undefined}
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  detail.entry.reviewStatus === 'pending'
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                    : detail.entry.reviewStatus === 'rejected'
                      ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                }`}
              >
                {detail.entry.reviewStatus === 'pending'
                  ? 'Review pending'
                  : detail.entry.reviewStatus === 'rejected'
                    ? 'Rejected'
                    : 'Approved'}
              </span>
              {detail.entry.sourceType === 'reversal' &&
                detail.entry.reversedJournalEntryId != null && (
                  <span className="text-slate-400">
                    reverses #{detail.entry.reversedJournalEntryId}
                  </span>
                )}
              {reversedIds.has(detail.entry.id) && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  Reversed
                </span>
              )}
              {detail.entry.reference && (
                <span className="text-slate-400">Ref: {detail.entry.reference}</span>
              )}
              <div className="ml-auto flex items-center gap-3">
                {canWrite && detail.entry.reviewStatus === 'pending' && (
                  <>
                    <button
                      type="button"
                      disabled={reviewingId === detail.entry.id}
                      onClick={() => void reviewEntry(detail.entry.id, 'approve')}
                      className="text-xs font-medium text-emerald-600 hover:underline disabled:opacity-50 dark:text-emerald-400"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === detail.entry.id}
                      onClick={() => void reviewEntry(detail.entry.id, 'reject')}
                      className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                    >
                      Reject
                    </button>
                  </>
                )}
                {canWrite &&
                  detail.entry.sourceType === 'manual' &&
                  !reversedIds.has(detail.entry.id) && (
                    <button
                      type="button"
                      disabled={busyId === detail.entry.id}
                      onClick={() => startEdit(detail)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
                    >
                      <LuPencil size={12} />
                      Edit
                    </button>
                  )}
                {canWrite &&
                  detail.entry.sourceType !== 'reversal' &&
                  !reversedIds.has(detail.entry.id) && (
                    <button
                      type="button"
                      disabled={busyId === detail.entry.id}
                      onClick={() => startReverse(detail.entry.id)}
                      className="text-xs font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
                    >
                      Reverse
                    </button>
                  )}
                {canWrite &&
                  detail.entry.sourceType === 'manual' &&
                  !reversedIds.has(detail.entry.id) && (
                    <button
                      type="button"
                      disabled={busyId === detail.entry.id}
                      onClick={() => void removeEntry(detail.entry.id)}
                      className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                    >
                      Delete
                    </button>
                  )}
              </div>
            </div>
            {reversingId === detail.entry.id && (
              <div className="flex flex-wrap items-end gap-3 border-b border-slate-200 bg-indigo-50/50 px-4 py-3 dark:border-slate-700 dark:bg-indigo-950/20">
                <AppInputLabeled
                  label="Reversal date *"
                  type="date"
                  value={reversalDate}
                  onChange={(e) => setReversalDate(e.target.value)}
                  required
                />
                <AppInputLabeled
                  label="Reversal memo"
                  value={reversalMemo}
                  onChange={(e) => setReversalMemo(e.target.value)}
                  placeholder={`Reversal of journal #${detail.entry.id}`}
                />
                <button
                  type="button"
                  disabled={busyId === detail.entry.id}
                  onClick={() => void submitReverse(detail.entry.id)}
                  className="mb-0.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  {busyId === detail.entry.id ? 'Posting…' : 'Post reversal'}
                </button>
                <button
                  type="button"
                  onClick={() => setReversingId(null)}
                  className="mb-0.5 text-xs font-medium text-slate-500 underline dark:text-slate-400"
                >
                  Cancel
                </button>
              </div>
            )}
            <table className="min-w-full text-xs">
              <thead className="text-left uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-1.5">Account</th>
                  <th className="px-4 py-1.5">Memo</th>
                  <th className="px-4 py-1.5 text-right">Debit</th>
                  <th className="px-4 py-1.5 text-right">Credit</th>
                </tr>
              </thead>
              <tbody className="text-slate-600 dark:text-slate-300">
                {detail.lines.map((line) => (
                  <tr key={line.id} className="border-t border-slate-100 dark:border-slate-700">
                    <td className="px-4 py-1.5">
                      <span className="mr-2 font-mono text-slate-400">{line.accountCode}</span>
                      {line.accountName}
                    </td>
                    <td className="px-4 py-1.5 text-slate-500">{line.lineMemo || '—'}</td>
                    <td className="px-4 py-1.5 text-right tabular-nums">
                      {Number(line.debit) ? formatCurrency(Number(line.debit)) : '—'}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums">
                      {Number(line.credit) ? formatCurrency(Number(line.credit)) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        {entries.length === 0 && (
          <p className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-400 dark:border-slate-700 dark:bg-slate-800">
            {loading ? 'Loading journal…' : 'No journal entries yet.'}
          </p>
        )}
      </div>
    </div>
  );
}

export default JournalSection;

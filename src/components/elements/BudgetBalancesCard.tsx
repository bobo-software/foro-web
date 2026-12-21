import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuPlus, LuX } from 'react-icons/lu';
import { useAccountStore } from '@/stores/data/AccountStore';
import { formatCurrency } from '@/utils/currency';

export function BudgetBalancesCard({ currency }: { currency: string }) {
  const accounts = useAccountStore((s) => s.accounts);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const createAccount = useAccountStore((s) => s.createAccount);
  const updateAccount = useAccountStore((s) => s.updateAccount);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetchAccounts();
  }, [fetchAccounts]);

  const activeAccounts = accounts.filter((account) => !account.isArchived);
  const total = activeAccounts.reduce((sum, account) => sum + account.balance, 0);

  async function handleAdd() {
    if (!name.trim()) return;
    const value = Number(amount.trim() === '' ? 0 : amount);
    if (!Number.isFinite(value) || value < 0) {
      toast.error('Enter a valid balance');
      return;
    }
    setSaving(true);
    try {
      await createAccount({
        name: name.trim(),
        balance: value,
        type: 'other',
        currency,
        sortOrder: activeAccounts.length,
      });
      setName('');
      setAmount('');
      setShowAdd(false);
      toast.success('Account added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add the account');
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(accountId: number) {
    setSaving(true);
    try {
      await updateAccount(accountId, { isArchived: true });
      toast.success('Account archived');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not archive the account');
    } finally {
      setSaving(false);
    }
  }

  function cancelAdd() {
    setName('');
    setAmount('');
    setShowAdd(false);
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Accounts with balances
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Outstanding balances for reference; payments toward them are recorded as expenses.{' '}
            <Link
              to="/app/finance/expenses/accounts"
              className="font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
            >
              Manage accounts
            </Link>
          </p>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Total
          </div>
          <div className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {formatCurrency(total, currency)}
          </div>
        </div>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-slate-500 dark:text-slate-400">
              <th className="px-2 py-1.5 text-left font-medium">Account</th>
              <th className="px-2 py-1.5 text-right font-medium">Balance</th>
              <th className="w-8 px-2 py-1.5" />
            </tr>
          </thead>
          <tbody>
            {activeAccounts.length === 0 && !showAdd ? (
              <tr className="border-t border-slate-100 dark:border-slate-700/60">
                <td className="px-2 py-2 text-slate-500 dark:text-slate-400" colSpan={3}>
                  No accounts yet. Add one below.
                </td>
              </tr>
            ) : null}
            {activeAccounts.map((account) => (
              <tr key={account.id} className="border-t border-slate-100 dark:border-slate-700/60">
                <td className="px-2 py-1.5 text-slate-800 dark:text-slate-100">{account.name}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                  {formatCurrency(account.balance, account.currency || currency)}
                </td>
                <td className="px-2 py-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => void handleRemove(account.id)}
                    disabled={saving}
                    title="Archive account"
                    aria-label={`Archive ${account.name}`}
                    className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-red-600 disabled:opacity-50 dark:hover:text-red-400"
                  >
                    <LuX className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {showAdd ? (
              <tr className="border-t border-slate-100 bg-slate-50/60 dark:border-slate-700/60 dark:bg-slate-800/30">
                <td className="px-2 py-1.5">
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Account name"
                    maxLength={150}
                    autoFocus
                    className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-900"
                  />
                </td>
                <td className="px-2 py-1.5 text-right">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="0.00"
                    className="w-28 rounded border border-slate-200 bg-white px-1.5 py-1 text-right text-xs tabular-nums dark:border-slate-600 dark:bg-slate-900"
                  />
                </td>
                <td className="px-2 py-1.5 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={cancelAdd}
                      className="cursor-pointer rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAdd()}
                      disabled={saving || !name.trim()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      <LuPlus className="h-3 w-3" /> {saving ? 'Saving…' : 'Add'}
                    </button>
                  </div>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="mt-2">
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          disabled={showAdd}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700/50"
        >
          <LuPlus className="h-3 w-3" /> Add account
        </button>
      </div>
    </div>
  );
}

export default BudgetBalancesCard;

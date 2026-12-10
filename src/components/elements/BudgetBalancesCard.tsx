import { useState } from 'react';
import toast from 'react-hot-toast';
import { LuPlus, LuX } from 'react-icons/lu';
import { useBudgetStore } from '@/stores/data/BudgetStore';
import { formatCurrency } from '@/utils/currency';
import type { BudgetBalance, SaveBudgetBalanceInput } from '@/types/budget';

export function BudgetBalancesCard({
  budgetId,
  balances,
  currency,
}: {
  budgetId: number;
  balances: BudgetBalance[];
  currency: string;
}) {
  const saveBalances = useBudgetStore((s) => s.saveBalances);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const total = balances.reduce((sum, balance) => sum + Number(balance.balance), 0);

  function toInputs(list: BudgetBalance[]): SaveBudgetBalanceInput[] {
    return list.map((balance) => ({
      name: balance.name,
      balance: Number(balance.balance),
      sortOrder: balance.sortOrder,
      notes: balance.notes,
    }));
  }

  async function persist(next: SaveBudgetBalanceInput[]) {
    setSaving(true);
    try {
      await saveBalances(budgetId, next);
    } finally {
      setSaving(false);
    }
  }

  async function handleAdd() {
    if (!name.trim()) return;
    const value = Number(amount.trim() === '' ? 0 : amount);
    if (!Number.isFinite(value)) {
      toast.error('Enter a valid balance');
      return;
    }
    try {
      await persist([
        ...toInputs(balances),
        {
          name: name.trim(),
          balance: value,
          sortOrder: balances.length,
        },
      ]);
      setName('');
      setAmount('');
      setShowAdd(false);
      toast.success('Account added');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add the account');
    }
  }

  async function handleRemove(balance: BudgetBalance) {
    try {
      await persist(toInputs(balances.filter((item) => item.id !== balance.id)));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove the account');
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
            Outstanding balances for reference; not counted as monthly income or expenses.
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
            {balances.length === 0 && !showAdd ? (
              <tr className="border-t border-slate-100 dark:border-slate-700/60">
                <td className="px-2 py-2 text-slate-500 dark:text-slate-400" colSpan={3}>
                  No accounts yet. Add one below.
                </td>
              </tr>
            ) : null}
            {balances.map((balance) => (
              <tr key={balance.id} className="border-t border-slate-100 dark:border-slate-700/60">
                <td className="px-2 py-1.5 text-slate-800 dark:text-slate-100">{balance.name}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                  {formatCurrency(Number(balance.balance), currency)}
                </td>
                <td className="px-2 py-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => void handleRemove(balance)}
                    disabled={saving}
                    title="Remove account"
                    aria-label={`Remove ${balance.name}`}
                    className="rounded p-0.5 text-slate-400 hover:text-red-600 disabled:opacity-50 dark:hover:text-red-400"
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
                      className="rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAdd()}
                      disabled={saving || !name.trim()}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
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
          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700/50"
        >
          <LuPlus className="h-3 w-3" /> Add account
        </button>
      </div>
    </div>
  );
}

export default BudgetBalancesCard;

import { formatCurrency } from '@/utils/currency';
import type { BudgetBalance } from '@/types/budget';

export function BudgetBalancesCard({
  balances,
  currency,
}: {
  balances: BudgetBalance[];
  currency: string;
}) {
  if (balances.length === 0) return null;
  const total = balances.reduce((sum, balance) => sum + Number(balance.balance), 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Debt balances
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
            </tr>
          </thead>
          <tbody>
            {balances.map((balance) => (
              <tr key={balance.id} className="border-t border-slate-100 dark:border-slate-700/60">
                <td className="px-2 py-1.5 text-slate-800 dark:text-slate-100">{balance.name}</td>
                <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                  {formatCurrency(Number(balance.balance), currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default BudgetBalancesCard;

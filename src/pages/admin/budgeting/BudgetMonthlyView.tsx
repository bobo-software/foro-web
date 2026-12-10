import { Fragment, useMemo, useState } from 'react';
import { LuPlus } from 'react-icons/lu';
import { BudgetTotalsCard } from '@/components/elements/BudgetTotalsCard';
import { BudgetMonthlySpendBars } from '@/components/elements/BudgetMonthlySpendBars';
import { BudgetBalancesCard } from '@/components/elements/BudgetBalancesCard';
import { formatCurrency } from '@/utils/currency';
import {
  formatPercent,
  monthLabel,
  monthVarianceTotals,
  varianceTone,
} from '@/utils/budget';
import type { BudgetBalance, BudgetVariance, BudgetVarianceLine } from '@/types/budget';

interface BudgetMonthlyViewProps {
  variance: BudgetVariance;
  currency: string;
  selectedMonth: string;
  balances: BudgetBalance[];
  onUpdateAmount: (line: BudgetVarianceLine, value: string) => Promise<void>;
  onAddItem: (input: {
    name: string;
    section: 'income' | 'expense';
    amount: string;
  }) => Promise<void>;
}

export function BudgetMonthlyView({
  variance,
  currency,
  selectedMonth,
  balances,
  onUpdateAmount,
  onAddItem,
}: BudgetMonthlyViewProps) {
  const month = variance.months.includes(selectedMonth)
    ? selectedMonth
    : variance.months[0] ?? '';

  const totals = useMemo(() => monthVarianceTotals(variance.lines, month), [variance.lines, month]);

  const visibleLines = useMemo(
    () =>
      variance.lines.filter(
        (line) =>
          line.hasBudget ||
          (line.budgetByMonth[month] ?? 0) !== 0 ||
          (line.actualByMonth[month] ?? 0) !== 0,
      ),
    [variance.lines, month],
  );

  const sectionOf = (line: (typeof visibleLines)[number]) =>
    line.section === 'income' ? 'income' : 'expense';

  const sections = useMemo(
    () => [
      {
        key: 'income' as const,
        label: 'Income',
        rows: visibleLines.filter((line) => sectionOf(line) === 'income'),
      },
      {
        key: 'expense' as const,
        label: 'Expenses',
        rows: visibleLines.filter((line) => sectionOf(line) === 'expense'),
      },
    ],
    [visibleLines],
  );

  const [edits, setEdits] = useState<Record<string, string>>({});
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newSection, setNewSection] = useState<'income' | 'expense'>('expense');
  const [newAmount, setNewAmount] = useState('');
  const [adding, setAdding] = useState(false);
  const [showAddRow, setShowAddRow] = useState(false);

  function editKey(line: BudgetVarianceLine) {
    return `${line.id}:${month}`;
  }

  function valueFor(line: BudgetVarianceLine) {
    return edits[editKey(line)] ?? String(line.budgetByMonth[month] ?? '');
  }

  function setEdit(line: BudgetVarianceLine, value: string) {
    setEdits((current) => ({ ...current, [editKey(line)]: value }));
  }

  function clearEdit(line: BudgetVarianceLine) {
    setEdits((current) => {
      const next = { ...current };
      delete next[editKey(line)];
      return next;
    });
  }

  function startEdit(line: BudgetVarianceLine) {
    setEdit(line, String(line.budgetByMonth[month] ?? ''));
    setEditingKey(editKey(line));
  }

  async function commitEdit(line: BudgetVarianceLine) {
    const key = editKey(line);
    if (!(key in edits)) {
      setEditingKey(null);
      return;
    }
    const raw = edits[key];
    const current = line.budgetByMonth[month] ?? 0;
    const next = raw.trim() === '' ? null : Number(raw);

    if (next != null && (!Number.isFinite(next) || next < 0)) {
      clearEdit(line);
      setEditingKey(null);
      return;
    }
    if (next == null ? current === 0 : next === current) {
      clearEdit(line);
      setEditingKey(null);
      return;
    }

    try {
      await onUpdateAmount(line, raw);
      clearEdit(line);
      setEditingKey(null);
    } catch {
      // Keep the input open so the user can correct the value.
    }
  }

  async function handleAdd() {
    if (!newName.trim()) return;
    setAdding(true);
    try {
      await onAddItem({ name: newName, section: newSection, amount: newAmount });
      setNewName('');
      setNewSection('expense');
      setNewAmount('');
      setShowAddRow(false);
    } catch {
      // Keep the draft values.
    } finally {
      setAdding(false);
    }
  }

  function cancelAdd() {
    setNewName('');
    setNewSection('expense');
    setNewAmount('');
    setShowAddRow(false);
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <BudgetTotalsCard title="Income" totals={totals.income} currency={currency} subtitle={monthLabel(month)} />
        <BudgetTotalsCard title="Expenses" totals={totals.expense} currency={currency} subtitle={monthLabel(month)} />
        <BudgetTotalsCard title="Net" totals={totals.net} currency={currency} subtitle={monthLabel(month)} />
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <th className="px-3 py-2 text-left font-medium">Category</th>
              <th className="px-3 py-2 text-right font-medium">Budget</th>
              <th className="px-3 py-2 text-right font-medium">Actual</th>
              <th className="px-3 py-2 text-right font-medium">Variance</th>
              <th className="px-3 py-2 text-right font-medium">%</th>
              <th className="px-3 py-2 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((section) => {
              if (section.rows.length === 0) return null;
              const groupBudget = section.rows.reduce(
                (total, line) => total + (line.budgetByMonth[month] ?? 0),
                0,
              );
              const groupActual = section.rows.reduce(
                (total, line) => total + (line.actualByMonth[month] ?? 0),
                0,
              );
              const groupVariance = groupActual - groupBudget;
              const groupFavourable =
                section.key === 'income' ? groupActual >= groupBudget : groupActual <= groupBudget;
              return (
                <Fragment key={section.key}>
                  <tr className="bg-slate-100/70 dark:bg-slate-800/40">
                    <td
                      colSpan={6}
                      className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                    >
                      {section.label}
                    </td>
                  </tr>
                  {section.rows.map((line) => {
                    const budget = line.budgetByMonth[month] ?? 0;
                    const actual = line.actualByMonth[month] ?? 0;
                    const variance = actual - budget;
                    const variancePct = budget === 0 ? null : variance / budget;
                    const favourable = line.kind === 'income' ? actual >= budget : actual <= budget;
                    return (
                      <tr key={line.id} className="border-t border-slate-100 dark:border-slate-700/60">
                        <td className="px-3 py-1.5">
                          <div className="font-medium text-slate-800 dark:text-slate-100">
                            {line.name}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {line.section === 'other_spend'
                              ? 'Other spend'
                              : line.kind === 'income'
                                ? 'Income'
                                : 'Expense'}
                          </div>
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          {editingKey === editKey(line) ? (
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={valueFor(line)}
                              autoFocus
                              onFocus={(event) => event.target.select()}
                              onChange={(event) => setEdit(line, event.target.value)}
                              onBlur={() => void commitEdit(line)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  (event.target as HTMLInputElement).blur();
                                }
                                if (event.key === 'Escape') {
                                  clearEdit(line);
                                  setEditingKey(null);
                                }
                              }}
                              aria-label={`${line.name} ${monthLabel(month)} budget`}
                              className="w-28 rounded border border-indigo-300 bg-white px-1.5 py-1 text-right text-xs tabular-nums text-slate-700 focus:border-indigo-400 focus:outline-none dark:border-indigo-500 dark:bg-slate-900 dark:text-slate-200"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEdit(line)}
                              title="Click to edit"
                              className="w-28 rounded px-1.5 py-1 text-right text-xs tabular-nums text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700/60"
                            >
                              {budget === 0 ? '—' : formatCurrency(budget, currency)}
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-slate-700 dark:text-slate-200">
                          {formatCurrency(actual, currency)}
                        </td>
                        <td className={`px-3 py-1.5 text-right tabular-nums ${varianceTone(favourable, variance)}`}>
                          {variance >= 0 ? '+' : ''}
                          {formatCurrency(variance, currency)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                          {formatPercent(variancePct, 1)}
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              variance === 0
                                ? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                : favourable
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                            }`}
                          >
                            {variance === 0 ? 'On plan' : favourable ? 'Favourable' : 'Off plan'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="border-t border-slate-200 bg-slate-50/60 dark:border-slate-600 dark:bg-slate-800/30">
                    <td className="px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      Subtotal {section.label}
                    </td>
                    <td className="px-3 py-1.5 text-right font-medium tabular-nums text-slate-600 dark:text-slate-300">
                      {formatCurrency(groupBudget, currency)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-medium tabular-nums text-slate-700 dark:text-slate-200">
                      {formatCurrency(groupActual, currency)}
                    </td>
                    <td className={`px-3 py-1.5 text-right font-medium tabular-nums ${varianceTone(groupFavourable, groupVariance)}`}>
                      {groupVariance >= 0 ? '+' : ''}
                      {formatCurrency(groupVariance, currency)}
                    </td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-slate-500 dark:text-slate-400">
                      {groupBudget === 0 ? '—' : formatPercent(groupVariance / groupBudget, 1)}
                    </td>
                    <td />
                  </tr>
                </Fragment>
              );
            })}
            {showAddRow ? (
              <tr className="border-t border-slate-100 bg-slate-50/60 dark:border-slate-700/60 dark:bg-slate-800/30">
                <td className="px-3 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newName}
                      onChange={(event) => setNewName(event.target.value)}
                      placeholder="Item name"
                      maxLength={150}
                      autoFocus
                      className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-900"
                    />
                    <select
                      value={newSection}
                      onChange={(event) =>
                        setNewSection(event.target.value as 'income' | 'expense')
                      }
                      className="shrink-0 rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] dark:border-slate-600 dark:bg-slate-900"
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </div>
                </td>
                <td className="px-3 py-1.5 text-right">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={newAmount}
                    onChange={(event) => setNewAmount(event.target.value)}
                    placeholder="0.00"
                    className="w-28 rounded border border-slate-200 bg-white px-1.5 py-1 text-right text-xs tabular-nums dark:border-slate-600 dark:bg-slate-900"
                  />
                </td>
                <td colSpan={3} className="px-3 py-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  New item for {monthLabel(month)}.
                </td>
                <td className="px-3 py-1.5 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={cancelAdd}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAdd()}
                      disabled={adding || !newName.trim()}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      <LuPlus className="h-3 w-3" /> {adding ? 'Adding…' : 'Add'}
                    </button>
                  </div>
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        <div className="border-t border-slate-200 px-3 py-2 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setShowAddRow(true)}
            disabled={showAddRow}
            className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700/50"
          >
            <LuPlus className="h-3 w-3" /> Add
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          Monthly spend vs budget
        </h2>
        <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">
          Expense actuals against the monthly plan across the full period.
        </p>
        <BudgetMonthlySpendBars variance={variance} currency={currency} />
      </div>

      <BudgetBalancesCard balances={balances} currency={currency} />
    </div>
  );
}

export default BudgetMonthlyView;

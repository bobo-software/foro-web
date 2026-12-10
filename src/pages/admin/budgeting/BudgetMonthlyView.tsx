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
  projectBudgetVariance,
  projectionCutoff,
  varianceTone,
} from '@/utils/budget';
import type { BudgetBalance, BudgetVariance, BudgetVarianceLine } from '@/types/budget';

interface BudgetMonthlyViewProps {
  variance: BudgetVariance;
  currency: string;
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  isMonthlyBudget: boolean;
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
  onMonthChange,
  isMonthlyBudget,
  balances,
  onUpdateAmount,
  onAddItem,
}: BudgetMonthlyViewProps) {
  const month = variance.months.includes(selectedMonth)
    ? selectedMonth
    : variance.months[0] ?? '';

  const totals = useMemo(() => monthVarianceTotals(variance.lines, month), [variance.lines, month]);

  const projection = useMemo(() => {
    return projectBudgetVariance(variance.lines, projectionCutoff(variance.months));
  }, [variance.lines, variance.months]);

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
  const [newName, setNewName] = useState('');
  const [newSection, setNewSection] = useState<'income' | 'expense'>('expense');
  const [newAmount, setNewAmount] = useState('');
  const [adding, setAdding] = useState(false);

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

  async function commitEdit(line: BudgetVarianceLine) {
    const key = editKey(line);
    if (!(key in edits)) return;
    const raw = edits[key];
    const current = line.budgetByMonth[month] ?? 0;
    const next = raw.trim() === '' ? null : Number(raw);

    if (next != null && (!Number.isFinite(next) || next < 0)) {
      clearEdit(line);
      return;
    }
    if (next == null ? current === 0 : next === current) {
      clearEdit(line);
      return;
    }

    try {
      await onUpdateAmount(line, raw);
      clearEdit(line);
    } catch {
      // Keep the typed value so the user can correct it.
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
    } catch {
      // Keep the draft values.
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-700 dark:bg-slate-800">
        <span className="text-slate-500 dark:text-slate-400">
          Monthly budget · click an amount to edit
        </span>
        <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          Month
          <select
            value={month}
            onChange={(event) => onMonthChange(event.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-600 dark:bg-slate-900"
          >
            {variance.months.map((item) => (
              <option key={item} value={item}>
                {monthLabel(item)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <BudgetTotalsCard title="Income" totals={totals.income} currency={currency} subtitle={monthLabel(month)} />
        <BudgetTotalsCard title="Expenses" totals={totals.expense} currency={currency} subtitle={monthLabel(month)} />
        <BudgetTotalsCard title="Net" totals={totals.net} currency={currency} subtitle={monthLabel(month)} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          {isMonthlyBudget ? 'Projected month' : 'Projected full year'}
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Actual year-to-date plus the budget for the remaining months.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-slate-500 dark:text-slate-400">
                <th className="px-2 py-1.5 text-left font-medium">Metric</th>
                <th className="px-2 py-1.5 text-right font-medium">Projected</th>
                <th className="px-2 py-1.5 text-right font-medium">Actual to date</th>
                <th className="px-2 py-1.5 text-right font-medium">Remaining budget</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Income', projection.income],
                  ['Expenses', projection.expense],
                  ['Net', projection.net],
                ] as const
              ).map(([label, value]) => (
                <tr key={label} className="border-t border-slate-100 dark:border-slate-700/60">
                  <td className="px-2 py-1.5 font-medium text-slate-700 dark:text-slate-200">{label}</td>
                  <td className="px-2 py-1.5 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatCurrency(value.projected, currency)}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(value.actualToDate, currency)}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrency(value.remainingBudget, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={valueFor(line)}
                            onChange={(event) => setEdit(line, event.target.value)}
                            onBlur={() => void commitEdit(line)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                (event.target as HTMLInputElement).blur();
                              }
                              if (event.key === 'Escape') {
                                clearEdit(line);
                              }
                            }}
                            aria-label={`${line.name} ${monthLabel(month)} budget`}
                            className="w-28 rounded border border-slate-200 bg-white px-1.5 py-1 text-right text-xs tabular-nums text-slate-700 focus:border-indigo-400 focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                          />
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
            <tr className="border-t-2 border-slate-200 bg-slate-50/60 dark:border-slate-600 dark:bg-slate-800/30">
              <td className="px-3 py-2">
                <div className="flex flex-col gap-1">
                  <input
                    type="text"
                    value={newName}
                    onChange={(event) => setNewName(event.target.value)}
                    placeholder="Add item name"
                    maxLength={150}
                    className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-600 dark:bg-slate-900"
                  />
                  <select
                    value={newSection}
                    onChange={(event) =>
                      setNewSection(event.target.value as 'income' | 'expense')
                    }
                    className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-[11px] dark:border-slate-600 dark:bg-slate-900"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>
              </td>
              <td className="px-3 py-2 text-right">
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
              <td colSpan={3} className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                Add a new income or expense item for {monthLabel(month)}.
              </td>
              <td className="px-3 py-2 text-right">
                <button
                  type="button"
                  onClick={() => void handleAdd()}
                  disabled={adding || !newName.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <LuPlus className="h-3 w-3" /> {adding ? 'Adding…' : 'Add'}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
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

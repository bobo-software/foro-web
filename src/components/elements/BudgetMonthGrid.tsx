import { Fragment } from 'react';
import type { BudgetCategory } from '@/types/budget';
import { categorySourceLabel, monthLabel, shortMonthLabel } from '@/utils/budget';

export type BudgetGridValues = Record<string, Record<string, string>>;

interface BudgetMonthGridProps {
  categories: BudgetCategory[];
  months: string[];
  values: BudgetGridValues;
  onChange: (categoryId: number, month: string, value: string) => void;
  disabled?: boolean;
}

function numericValue(value: string | undefined): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatTotal(value: number): string {
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function BudgetMonthGrid({
  categories,
  months,
  values,
  onChange,
  disabled = false,
}: BudgetMonthGridProps) {
  if (months.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-slate-600 dark:text-slate-400">
        Choose a financial year with at least one month.
      </div>
    );
  }

  const sectionOf = (category: BudgetCategory) =>
    category.section ?? (category.kind === 'income' ? 'income' : 'expense');

  const groups: Array<{
    key: 'income' | 'expense' | 'other_spend';
    label: string;
    rows: BudgetCategory[];
  }> = [
    {
      key: 'income',
      label: 'Income',
      rows: categories.filter((category) => sectionOf(category) === 'income'),
    },
    {
      key: 'expense',
      label: 'Expenses',
      rows: categories.filter((category) => sectionOf(category) === 'expense'),
    },
    {
      key: 'other_spend',
      label: 'Other spends',
      rows: categories.filter((category) => sectionOf(category) === 'other_spend'),
    },
  ];

  const monthlyTotals = months.map((month) =>
    categories.reduce(
      (total, category) => total + numericValue(values[String(category.id)]?.[month]),
      0,
    ),
  );

  function fillRow(category: BudgetCategory) {
    const firstMonth = months[0];
    const firstValue = values[String(category.id)]?.[firstMonth] ?? '';
    for (const month of months) {
      onChange(category.id, month, firstValue);
    }
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
      <table className="w-full min-w-[900px] text-xs">
        <thead>
          <tr className="bg-slate-50 text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            <th className="sticky left-0 z-10 min-w-[220px] bg-slate-50 px-3 py-2 text-left font-medium dark:bg-slate-800/60">
              Category
            </th>
            {months.map((month) => (
              <th key={month} className="min-w-[110px] px-2 py-2 text-right font-medium" title={monthLabel(month)}>
                <span className="block">{shortMonthLabel(month)}</span>
                <span className="block text-[10px] font-normal text-slate-400 dark:text-slate-500">
                  {month.slice(0, 4)}
                </span>
              </th>
            ))}
            <th className="min-w-[70px] px-2 py-2" />
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => {
            const groupMonthlyTotals = months.map((month) =>
              group.rows.reduce(
                (total, category) => total + numericValue(values[String(category.id)]?.[month]),
                0,
              ),
            );
            return (
              <Fragment key={group.key}>
                <tr className="bg-slate-100/70 dark:bg-slate-800/40">
                  <td
                    colSpan={months.length + 2}
                    className="sticky left-0 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300"
                  >
                    {group.label}
                  </td>
                </tr>
                {group.rows.length === 0 ? (
                  <tr key={`${group.key}-empty`}>
                    <td colSpan={months.length + 2} className="px-3 py-2 text-slate-500 dark:text-slate-400">
                      No active {group.label.toLowerCase()} categories.
                    </td>
                  </tr>
                ) : (
                  group.rows.map((category) => (
                    <tr key={category.id} className="border-t border-slate-100 dark:border-slate-700/60">
                      <td className="sticky left-0 z-10 bg-white px-3 py-1.5 dark:bg-slate-800">
                        <div className="font-medium text-slate-800 dark:text-slate-100">{category.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {categorySourceLabel(category)}
                        </div>
                      </td>
                      {months.map((month) => (
                        <td key={month} className="px-1.5 py-1">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            disabled={disabled}
                            value={values[String(category.id)]?.[month] ?? ''}
                            onChange={(event) => onChange(category.id, month, event.target.value)}
                            className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-right text-xs text-slate-800 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                            aria-label={`${category.name} ${monthLabel(month)}`}
                          />
                        </td>
                      ))}
                      <td className="px-1.5 py-1 text-right">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => fillRow(category)}
                          className="rounded border border-slate-200 px-1.5 py-1 text-[10px] text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                          title={`Copy ${shortMonthLabel(months[0])} to all months`}
                        >
                          Fill
                        </button>
                      </td>
                    </tr>
                  ))
                )}
                <tr className="border-t border-slate-200 bg-slate-50/60 dark:border-slate-600 dark:bg-slate-800/30">
                  <td className="sticky left-0 z-10 bg-slate-50/60 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800/30 dark:text-slate-300">
                    Subtotal {group.label}
                  </td>
                  {groupMonthlyTotals.map((total, index) => (
                    <td
                      key={months[index]}
                      className="px-2 py-1.5 text-right font-medium tabular-nums text-slate-600 dark:text-slate-300"
                    >
                      {formatTotal(total)}
                    </td>
                  ))}
                  <td />
                </tr>
              </Fragment>
            );
          })}
          <tr className="border-t-2 border-slate-200 bg-slate-50 dark:border-slate-600 dark:bg-slate-800/60">
            <td className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
              Monthly total
            </td>
            {monthlyTotals.map((total, index) => (
              <td key={months[index]} className="px-2 py-2 text-right font-medium tabular-nums text-slate-700 dark:text-slate-200">
                {formatTotal(total)}
              </td>
            ))}
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export default BudgetMonthGrid;

import { useMemo } from 'react';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import { TableCount } from '@/components/elements/AppTableToolbar';
import type { Expense } from '@/types/expense';
import { EXPENSE_CATEGORY_OPTIONS } from '@/types/expense';
import { formatCurrency } from '@/utils/currency';
import {
  buildMonthlyExpenseSummaries,
  summarizeExpenses,
  type MonthlyExpenseSummary,
} from '@/utils/expenseSummary';

export function ExpenseSummarySection({
  expenses,
  loading,
  error,
}: {
  expenses: readonly Expense[];
  loading: boolean;
  error: string | null;
}) {
  const stats = useMemo(() => summarizeExpenses(expenses), [expenses]);
  const monthlyRows = useMemo(() => buildMonthlyExpenseSummaries(expenses), [expenses]);
  const monthlyColumns = useMemo<AppDataTableColumn<MonthlyExpenseSummary>[]>(
    () => [
      {
        id: 'month',
        header: 'Month',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap',
        render: (row) => `${row.monthLabel}${row.currency !== 'ZAR' ? ` (${row.currency})` : ''}`,
      },
      {
        id: 'count',
        header: 'Expenses',
        align: 'right',
        cellClassName: 'text-slate-600 dark:text-slate-300 tabular-nums',
        render: (row) => row.count,
      },
      ...EXPENSE_CATEGORY_OPTIONS.map<AppDataTableColumn<MonthlyExpenseSummary>>((option) => ({
        id: option.value,
        header: option.label,
        align: 'right',
        cellClassName: 'text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap',
        render: (row) => {
          const value = row.byCategory[option.value] ?? 0;
          return value > 0 ? formatCurrency(value, row.currency) : '—';
        },
      })),
      {
        id: 'total',
        header: 'Total',
        align: 'right',
        cellClassName: 'font-semibold text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap',
        render: (row) => formatCurrency(row.total, row.currency),
      },
    ],
    [],
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ExpenseStatCard
          label="Total expenses"
          value={formatCurrency(stats.total, stats.currency)}
          caption={`${stats.count} expense${stats.count === 1 ? '' : 's'} · ${stats.withInvoiceCount} with invoice`}
          loading={loading}
        />
        <ExpenseStatCard
          label="This month"
          value={formatCurrency(stats.thisMonthTotal, stats.currency)}
          caption={`${stats.thisMonthCount} expense${stats.thisMonthCount === 1 ? '' : 's'}`}
          loading={loading}
        />
        <ExpenseStatCard
          label="Last month"
          value={formatCurrency(stats.lastMonthTotal, stats.currency)}
          caption="Previous calendar month"
          loading={loading}
        />
        <ExpenseStatCard
          label="Monthly average"
          value={formatCurrency(stats.monthlyAverage, stats.currency)}
          caption={`Across ${stats.monthCount} month${stats.monthCount === 1 ? '' : 's'} with expenses`}
          loading={loading}
        />
      </div>

      <AppDataTable<MonthlyExpenseSummary>
        title="Monthly expenses"
        toolbar={<TableCount count={monthlyRows.length} noun="month" loading={loading} />}
        columns={monthlyColumns}
        data={monthlyRows}
        getRowKey={(row) => row.key}
        loading={loading}
        error={error}
        emptyMessage="No expenses recorded yet."
        pageSize={12}
        pageSizeOptions={[12, 24, 50]}
      />
    </div>
  );
}

function ExpenseStatCard({
  label,
  value,
  caption,
  loading,
}: {
  label: string;
  value: string;
  caption: string;
  loading: boolean;
}) {
  return (
    <div className="rounded-lg border border-indigo-200/60 bg-indigo-50/60 p-3 dark:border-indigo-800/40 dark:bg-indigo-900/10">
      <p className="mb-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">{label}</p>
      {loading ? (
        <span className="text-sm text-slate-400">Loading…</span>
      ) : (
        <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-200">{value}</p>
      )}
      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">{caption}</p>
    </div>
  );
}

export default ExpenseSummarySection;

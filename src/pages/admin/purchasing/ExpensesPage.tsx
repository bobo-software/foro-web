import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import { TableCount, TableCreateButton, TableFilterSelect, TableSearchInput, TableToolbarEnd, TableToolbarStart, matchesSearch } from '@/components/elements/AppTableToolbar';
import StorageService from '@/services/storageService';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { useExpenseStore } from '@/stores/data/ExpenseStore';
import type { Expense } from '@/types/expense';
import { EXPENSE_CATEGORY_OPTIONS } from '@/types/expense';
import { PAYMENT_METHODS } from '@/types/payment';
import { formatCurrency } from '@/utils/currency';
import {
  buildMonthlyExpenseSummaries,
  summarizeExpenses,
  type MonthlyExpenseSummary,
} from '@/utils/expenseSummary';
import { formatCalendarDate } from '@/utils/recurrence';

const CATEGORY_FILTER_OPTIONS = [{ value: 'all', label: 'All categories' }, ...EXPENSE_CATEGORY_OPTIONS];

type ExpenseView = 'summary' | 'all';

function invoiceFileName(path: string): string {
  return (path.split('/').pop() ?? path).replace(/^\d+-/, '') || path;
}

export function ExpensesPage() {
  const navigate = useNavigate();
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const expenses = useExpenseStore((s) => s.expenses);
  const loading = useExpenseStore((s) => s.loading);
  const error = useExpenseStore((s) => s.error);
  const fetchExpenses = useExpenseStore((s) => s.fetchExpenses);
  const [view, setView] = useState<ExpenseView>('summary');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [viewingInvoiceId, setViewingInvoiceId] = useState<number | null>(null);

  useEffect(() => {
    void fetchExpenses(view === 'summary' ? 'all' : category);
  }, [fetchExpenses, businessId, category, view]);

  const stats = useMemo(() => summarizeExpenses(expenses), [expenses]);
  const monthlyRows = useMemo(() => buildMonthlyExpenseSummaries(expenses), [expenses]);

  const handleViewInvoice = useCallback(async (row: Expense) => {
    if (!row.invoice_path || row.id == null) return;
    setViewingInvoiceId(row.id);
    try {
      const url = await StorageService.getFileDownloadUrl(row.invoice_path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Failed to open the expense invoice');
    } finally {
      setViewingInvoiceId(null);
    }
  }, []);

  const allColumns = useMemo<AppDataTableColumn<Expense>[]>(
    () => [
      {
        id: 'date',
        header: 'Date',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) => formatCalendarDate(row.date),
      },
      {
        id: 'category',
        header: 'Category',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
        render: (row) =>
          EXPENSE_CATEGORY_OPTIONS.find((option) => option.value === row.category)?.label ?? row.category,
      },
      {
        id: 'payee',
        header: 'Payee',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) => row.payee?.trim() || '—',
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
        render: (row) => formatCurrency(row.amount, row.currency),
      },
      {
        id: 'method',
        header: 'Method',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) =>
          PAYMENT_METHODS.find((method) => method.value === row.payment_method)?.label ?? row.payment_method ?? '—',
      },
      {
        id: 'invoice',
        header: 'Invoice',
        render: (row) =>
          row.invoice_path ? (
            <button
              type="button"
              title={invoiceFileName(row.invoice_path)}
              onClick={(event) => {
                event.stopPropagation();
                void handleViewInvoice(row);
              }}
              disabled={viewingInvoiceId === row.id}
              className="cursor-pointer text-xs font-medium text-indigo-600 underline hover:text-indigo-500 disabled:opacity-50 dark:text-indigo-400"
            >
              {viewingInvoiceId === row.id ? 'Opening…' : 'View'}
            </button>
          ) : (
            <span className="text-slate-300 dark:text-slate-600">—</span>
          ),
      },
      {
        id: 'notes',
        header: 'Notes',
        cellClassName: 'text-slate-500 dark:text-slate-400 max-w-xs truncate',
        render: (row) => row.notes?.trim() || '—',
      },
    ],
    [handleViewInvoice, viewingInvoiceId],
  );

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

  const filteredExpenses = useMemo(
    () =>
      expenses.filter((row) =>
        matchesSearch(search, [
          row.payee,
          row.notes,
          row.reference,
          EXPENSE_CATEGORY_OPTIONS.find((option) => option.value === row.category)?.label,
        ]),
      ),
    [expenses, search],
  );

  const viewTabs: { value: ExpenseView; label: string }[] = [
    { value: 'summary', label: 'Summary' },
    { value: 'all', label: 'All expenses' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-1" role="tablist" aria-label="Expense views">
          {viewTabs.map((tab) => {
            const active = view === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setView(tab.value)}
                className={`-mb-px border-b-2 px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <TableCreateButton to="/app/finance/expenses/create" label="Record expense" />
      </div>

      {view === 'summary' ? (
        <>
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
        </>
      ) : (
        <AppDataTable<Expense>
          toolbar={
            <>
              <TableToolbarStart>
                <TableSearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="Search payee, notes, reference…"
                  ariaLabel="Search expenses"
                />
                <TableFilterSelect
                  value={category}
                  onChange={(value) => setCategory(value || 'all')}
                  options={CATEGORY_FILTER_OPTIONS}
                  ariaLabel="Filter by category"
                />
              </TableToolbarStart>
              <TableToolbarEnd>
                <TableCount count={filteredExpenses.length} noun="expense" loading={loading} />
              </TableToolbarEnd>
            </>
          }
          columns={allColumns}
          data={filteredExpenses}
          getRowKey={(row, index) => row.id ?? `expense-${index}`}
          loading={loading}
          error={error}
          emptyMessage={search.trim() || category !== 'all' ? 'No expenses match your filters.' : 'No cash expenses yet.'}
          onRowClick={(row) => {
            if (row.id != null) navigate(`/app/finance/expenses/${row.id}/edit`);
          }}
          pageSize={20}
          pageSizeOptions={[10, 20, 50]}
        />
      )}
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

export default ExpensesPage;

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import { TableCount, TableToolbarEnd } from '@/components/elements/AppTableToolbar';
import { useAccountStore } from '@/stores/data/AccountStore';
import type { AccountTransaction } from '@/types/account';
import { formatCurrency } from '@/utils/currency';
import { formatCalendarDate } from '@/utils/recurrence';

export function AccountPaymentsView({ accountId }: { accountId: number }) {
  const accounts = useAccountStore((s) => s.accounts);
  const loading = useAccountStore((s) => s.loading);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const getTransactions = useAccountStore((s) => s.getTransactions);
  const [rows, setRows] = useState<AccountTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  const account = accounts.find((item) => item.id === accountId) ?? null;

  useEffect(() => {
    void fetchAccounts();
  }, [fetchAccounts]);

  useEffect(() => {
    if (!Number.isFinite(accountId)) return;
    let cancelled = false;
    setHistoryLoading(true);
    void getTransactions(accountId)
      .then((transactions) => {
        if (!cancelled) setRows(transactions);
      })
      .catch((err) => {
        if (!cancelled) {
          setRows([]);
          toast.error(err instanceof Error ? err.message : 'Could not load payment history');
        }
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accountId, getTransactions]);

  const columns = useMemo<AppDataTableColumn<AccountTransaction>[]>(
    () => [
      {
        id: 'date',
        header: 'Date',
        cellClassName: 'text-slate-600 dark:text-slate-300 whitespace-nowrap',
        render: (row) => formatCalendarDate(row.date),
      },
      {
        id: 'kind',
        header: 'Type',
        render: (row) => (
          <span
            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              row.kind === 'payment'
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300'
                : 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
            }`}
          >
            {row.kind}
          </span>
        ),
      },
      {
        id: 'details',
        header: 'Details',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) => {
          const parts = [
            row.expensePayee ?? row.notes,
            row.expenseReference ?? row.reference,
          ].filter(Boolean);
          return parts.join(' · ') || '—';
        },
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        cellClassName: 'font-medium tabular-nums whitespace-nowrap',
        render: (row) => (
          <span
            className={
              row.kind === 'payment'
                ? 'text-rose-600 dark:text-rose-400'
                : row.amount >= 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
            }
          >
            {row.kind === 'payment' ? '−' : row.amount >= 0 ? '+' : '−'}
            {formatCurrency(Math.abs(row.amount), account?.currency ?? 'ZAR')}
          </span>
        ),
      },
    ],
    [account?.currency],
  );

  return (
    <AppDataTable<AccountTransaction>
      title="Payment history"
      toolbar={
        <TableToolbarEnd>
          <TableCount count={rows.length} noun="entry" loading={historyLoading || loading} />
        </TableToolbarEnd>
      }
      columns={columns}
      data={rows}
      getRowKey={(row) => row.id}
      loading={historyLoading}
      emptyMessage={
        account ? 'No payments or adjustments recorded yet.' : 'Account not found.'
      }
      pageSize={20}
      pageSizeOptions={[10, 20, 50]}
    />
  );
}

export default AccountPaymentsView;

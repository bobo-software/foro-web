import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import {
  TableCount,
  TableCreateButton,
  TableToolbarEnd,
  TableToolbarStart,
} from '@/components/elements/AppTableToolbar';
import { useAccountStore } from '@/stores/data/AccountStore';
import type { Account } from '@/types/account';
import { ACCOUNT_TYPE_OPTIONS } from '@/types/account';
import { formatCurrency } from '@/utils/currency';
import { formatCalendarDate } from '@/utils/recurrence';
import type { SupplierTabProps } from './types';

function typeLabel(type: string) {
  return ACCOUNT_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

export function SupplierAccountsTab({ supplier }: SupplierTabProps) {
  const accounts = useAccountStore((s) => s.accounts);
  const loading = useAccountStore((s) => s.loading);
  const payPlan = useAccountStore((s) => s.payPlan);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const fetchPayPlan = useAccountStore((s) => s.fetchPayPlan);

  useEffect(() => {
    void fetchAccounts();
    void fetchPayPlan();
  }, [fetchAccounts, fetchPayPlan]);

  const linkedAccounts = useMemo(
    () =>
      accounts
        .filter((account) => account.supplierId === supplier.id)
        .sort((a, b) => Number(a.isArchived) - Number(b.isArchived) || a.name.localeCompare(b.name)),
    [accounts, supplier.id],
  );

  const planById = useMemo(
    () => new Map(payPlan.map((plan) => [plan.id, plan])),
    [payPlan],
  );

  const columns = useMemo<AppDataTableColumn<Account>[]>(
    () => [
      {
        id: 'name',
        header: 'Account',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
        render: (row) => (
          <div className="flex items-center gap-1.5">
            <span>{row.name}</span>
            {row.isArchived ? (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                Archived
              </span>
            ) : null}
          </div>
        ),
      },
      {
        id: 'type',
        header: 'Type',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) => typeLabel(row.type),
      },
      {
        id: 'plan',
        header: 'Monthly plan',
        cellClassName: 'text-slate-600 dark:text-slate-300 whitespace-nowrap',
        render: (row) => {
          const parts: string[] = [];
          if (row.monthlyPayment != null) parts.push(formatCurrency(row.monthlyPayment, row.currency));
          if (row.paymentDay != null) parts.push(`day ${row.paymentDay}`);
          return parts.join(' · ') || '—';
        },
      },
      {
        id: 'due',
        header: 'This month',
        cellClassName: 'text-slate-600 dark:text-slate-300 whitespace-nowrap',
        render: (row) => {
          const plan = planById.get(row.id);
          if (!plan) return '—';
          if (plan.dueDate) return formatCalendarDate(plan.dueDate);
          return plan.remainingThisMonth > 0
            ? formatCurrency(plan.remainingThisMonth, plan.currency)
            : 'Paid';
        },
      },
      {
        id: 'balance',
        header: 'Balance',
        align: 'right',
        cellClassName: 'font-semibold tabular-nums text-slate-800 dark:text-slate-100 whitespace-nowrap',
        render: (row) => formatCurrency(row.balance, row.currency),
      },
      {
        id: 'action',
        header: '',
        render: (row) => {
          if (row.isArchived || row.balance <= 0) return null;
          const plan = planById.get(row.id);
          const amount =
            plan && plan.remainingThisMonth > 0.004
              ? `&amount=${plan.remainingThisMonth.toFixed(2)}`
              : '';
          return (
            <Link
              to={`/app/finance/expenses/create?account_id=${row.id}${amount}`}
              className="whitespace-nowrap text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
            >
              Record payment
            </Link>
          );
        },
      },
    ],
    [planById],
  );

  return (
    <AppDataTable<Account>
      title={`Accounts for ${supplier.name}`}
      toolbar={
        <>
          <TableToolbarStart>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Accounts payable to this supplier and their monthly payment plan.
            </span>
          </TableToolbarStart>
          <TableToolbarEnd>
            <TableCount count={linkedAccounts.length} noun="account" loading={loading} />
            <TableCreateButton
              to={`/app/finance/expenses/accounts?supplier_id=${supplier.id}&add=1`}
              label="Add account"
            />
          </TableToolbarEnd>
        </>
      }
      columns={columns}
      data={linkedAccounts}
      getRowKey={(row) => row.id}
      loading={loading}
      emptyMessage="No accounts linked to this supplier yet. Add one to track what you owe and monthly payments."
      pageSize={10}
      pageSizeOptions={[10, 25, 50]}
    />
  );
}

export default SupplierAccountsTab;

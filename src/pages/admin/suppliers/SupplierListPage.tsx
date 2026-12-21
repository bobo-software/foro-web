import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import {
  TableCount,
  TableSearchInput,
  TableCreateButton,
  TableFilterSelect,
  TableToolbarEnd,
  TableToolbarStart,
  matchesSearch,
} from '@/components/elements/AppTableToolbar';
import { useSupplierStore } from '@/stores/data/SupplierStore';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { useBillStore } from '@/stores/data/BillStore';
import { useExpenseStore } from '@/stores/data/ExpenseStore';
import { useAccountStore } from '@/stores/data/AccountStore';
import useAuthStore from '@/stores/data/AuthStore';
import type { Supplier } from '@/types/supplier';
import { SUPPLIER_COST_TYPE_OPTIONS } from '@/types/supplier';
import { formatCurrency } from '@/utils/currency';
import { formatCalendarDate, toCalendarDate } from '@/utils/recurrence';
import { localDateISO } from '@/utils/localDateISO';

type ExpenseRange = 'this_month' | 'last_3_months' | 'last_6_months' | 'last_12_months' | 'all_time';

const PERIOD_OPTIONS: { value: ExpenseRange; label: string }[] = [
  { value: 'this_month', label: 'This month' },
  { value: 'last_3_months', label: 'Last 3 months' },
  { value: 'last_6_months', label: 'Last 6 months' },
  { value: 'last_12_months', label: 'Last 12 months' },
  { value: 'all_time', label: 'All time' },
];

function rangeStart(range: ExpenseRange, today: string): string | null {
  if (range === 'all_time') return null;
  const monthsBack =
    range === 'this_month' ? 0 : range === 'last_3_months' ? 2 : range === 'last_6_months' ? 5 : 11;
  const [year, month] = today.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1 - monthsBack, 1));
  return start.toISOString().slice(0, 10);
}

const supplierColumns: AppDataTableColumn<Supplier>[] = [
  {
    id: 'name',
    header: 'Name',
    cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
    render: (s) => s.name,
  },
  {
    id: 'cost_type',
    header: 'Cost type',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (s) =>
      SUPPLIER_COST_TYPE_OPTIONS.find((o) => o.value === s.cost_type)?.label ?? '—',
  },
  {
    id: 'contact_person',
    header: 'Contact',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (s) => s.contact_person ?? '—',
  },
  {
    id: 'email',
    header: 'Email',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (s) => s.email ?? '—',
  },
  {
    id: 'phone',
    header: 'Phone',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (s) => s.phone ?? '—',
  },
  {
    id: 'next_expected_payment_date',
    header: 'Next payment',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (s) => {
      if (!s.next_expected_payment_date) return '—';
      const overdue = s.next_expected_payment_date < localDateISO();
      return (
        <span className={overdue ? 'font-medium text-red-700 dark:text-red-300' : undefined}>
          {formatCalendarDate(s.next_expected_payment_date)}
        </span>
      );
    },
  },
  {
    id: 'vat_number',
    header: 'VAT number',
    cellClassName: 'text-slate-600 dark:text-slate-300',
    render: (s) => s.vat_number ?? '—',
  },
];

export function SupplierListPage() {
  const navigate = useNavigate();
  const { suppliers, loading, error, fetchSuppliers } = useSupplierStore();
  const bills = useBillStore((s) => s.bills);
  const fetchBills = useBillStore((s) => s.fetchBills);
  const expenses = useExpenseStore((s) => s.expenses);
  const fetchExpenses = useExpenseStore((s) => s.fetchExpenses);
  const accounts = useAccountStore((s) => s.accounts);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const isSuperAdmin = useAuthStore((s) => s.sessionUser?.isSuperAdmin);
  const [search, setSearch] = useState('');
  const [range, setRange] = useState<ExpenseRange>('this_month');
  const today = localDateISO();

  useEffect(() => {
    void fetchSuppliers();
    void fetchBills();
    void fetchExpenses('all');
    void fetchAccounts();
  }, [fetchSuppliers, fetchBills, fetchExpenses, fetchAccounts, businessId]);

  const periodLabel = PERIOD_OPTIONS.find((option) => option.value === range)?.label ?? 'This month';

  const supplierExpenses = useMemo(() => {
    const start = rangeStart(range, today);
    const inRange = (value: unknown) => {
      const date = toCalendarDate(value);
      if (!date) return false;
      if (start && date < start) return false;
      return date <= today;
    };
    const add = (supplierId: number, currency: string | undefined, amount: number) => {
      if (!Number.isFinite(amount)) return;
      const key = currency || 'ZAR';
      let totals = map.get(supplierId);
      if (!totals) {
        totals = new Map<string, number>();
        map.set(supplierId, totals);
      }
      totals.set(key, (totals.get(key) ?? 0) + amount);
    };
    const map = new Map<number, Map<string, number>>();
    const accountSupplierId = new Map<number, number>();
    for (const account of accounts) {
      if (account.supplierId != null) accountSupplierId.set(account.id, account.supplierId);
    }
    for (const bill of bills) {
      if (bill.supplier_id == null || bill.status === 'cancelled') continue;
      if (!inRange(bill.issue_date)) continue;
      add(bill.supplier_id, bill.currency, Number(bill.total) || 0);
    }
    for (const expense of expenses) {
      if (expense.account_id == null || !inRange(expense.date)) continue;
      const supplierId = accountSupplierId.get(expense.account_id);
      if (supplierId == null) continue;
      add(supplierId, expense.currency, Number(expense.amount) || 0);
    }
    return map;
  }, [accounts, bills, expenses, range, today]);

  const filteredSuppliers = useMemo(
    () =>
      suppliers.filter((s) => matchesSearch(search, [s.name, s.contact_person, s.email, s.phone, s.vat_number])),
    [suppliers, search],
  );

  const emptyMessage = search.trim() ? 'No suppliers match your search.' : 'No suppliers yet.';

  const columns = useMemo<AppDataTableColumn<Supplier>[]>(
    () => [
      ...supplierColumns,
      {
        id: 'expenses',
        header: `Expenses · ${periodLabel}`,
        align: 'right',
        cellClassName: 'tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap',
        render: (supplier) => {
          if (supplier.id == null) return '—';
          const totals = supplierExpenses.get(supplier.id);
          if (!totals || totals.size === 0) return <span className="text-slate-300 dark:text-slate-600">—</span>;
          return (
            <div className="space-y-0.5">
              {Array.from(totals.entries()).map(([currency, total]) => (
                <div key={currency}>{formatCurrency(total, currency)}</div>
              ))}
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        render: (supplier) =>
          supplier.id != null ? (
            <Link
              to={`/app/finance/expenses/create?supplier_id=${supplier.id}`}
              onClick={(e) => e.stopPropagation()}
              className="whitespace-nowrap text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
            >
              Add expense
            </Link>
          ) : null,
      },
    ],
    [periodLabel, supplierExpenses],
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Suppliers</h1>
        <p className="text-slate-500 dark:text-slate-400">
          Manage your suppliers, purchase orders and bills.
        </p>
      </div>
      {!isSuperAdmin && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Suppliers don't count toward your client limit on your plan.
        </p>
      )}
      <AppDataTable<Supplier>
        toolbar={
        <>
          <TableToolbarStart>
            <TableSearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search name, contact, email…"
              ariaLabel="Search suppliers"
            />
            <TableFilterSelect
              value={range}
              onChange={(value) => setRange(value as ExpenseRange)}
              options={PERIOD_OPTIONS}
              ariaLabel="Expense period"
            />
          </TableToolbarStart>
          <TableToolbarEnd>
            <TableCount count={filteredSuppliers.length} noun="supplier" loading={loading} />
            <TableCreateButton to="/app/companies/suppliers/create" label="New supplier" />
          </TableToolbarEnd>
        </>
      }
      columns={columns}
      data={filteredSuppliers}
      getRowKey={(row, index) => row.id ?? `supplier-${index}`}
      onRowClick={(s) => {
        if (s.id != null) navigate(`/app/companies/suppliers/${s.id}`);
      }}
      loading={loading}
      error={error}
        emptyMessage={emptyMessage}
        pageSize={20}
        pageSizeOptions={[10, 20, 50]}
      />
    </div>
  );
}

export default SupplierListPage;

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuHistory, LuPencil, LuPlus, LuRotateCcw, LuArchive, LuX } from 'react-icons/lu';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import {
  TableCount,
  TableFilterSelect,
  TableSearchInput,
  TableToolbarEnd,
  TableToolbarStart,
  matchesSearch,
} from '@/components/elements/AppTableToolbar';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import AppLabeledAreaInput from '@/components/forms/AppLabledAreaInput';
import { useAccountStore } from '@/stores/data/AccountStore';
import { useSupplierStore } from '@/stores/data/SupplierStore';
import type {
  Account,
  AccountPayPlan,
  AccountPayStatus,
  AccountTransaction,
  AccountType,
} from '@/types/account';
import { ACCOUNT_TYPE_OPTIONS } from '@/types/account';
import { formatCurrency } from '@/utils/currency';
import { formatCalendarDate } from '@/utils/recurrence';

const TYPE_FILTER_OPTIONS = [
  { value: 'all', label: 'All account types' },
  ...ACCOUNT_TYPE_OPTIONS.map((option) => ({ value: option.value, label: option.label })),
];

const STATUS_FILTER_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'archived', label: 'Archived' },
  { value: 'all', label: 'All statuses' },
];

const PAY_STATUS_META: Record<AccountPayStatus, { label: string; className: string }> = {
  overdue: {
    label: 'Overdue',
    className: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  },
  due_today: {
    label: 'Due today',
    className: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  },
  due_this_month: {
    label: 'Due this month',
    className: 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
  },
  unscheduled: {
    label: 'No due day',
    className: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  },
  paid: {
    label: 'Paid',
    className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  },
  no_balance: {
    label: 'Cleared',
    className: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400',
  },
};

function typeLabel(type: string) {
  return ACCOUNT_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

function monthLabel(month: string) {
  if (!month) return 'this month';
  const date = new Date(`${month}-01T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return month;
  return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function addCurrencyTotals(target: Map<string, number>, currency: string, amount: number) {
  if (!Number.isFinite(amount) || amount === 0) return;
  target.set(currency, (target.get(currency) ?? 0) + amount);
}

interface AccountFormState {
  name: string;
  type: AccountType;
  currency: string;
  supplierId: string;
  balance: string;
  monthlyPayment: string;
  paymentDay: string;
  notes: string;
}

const EMPTY_FORM: AccountFormState = {
  name: '',
  type: 'loan',
  currency: 'ZAR',
  supplierId: '',
  balance: '',
  monthlyPayment: '',
  paymentDay: '',
  notes: '',
};

export function AccountsTab() {
  const [searchParams] = useSearchParams();
  const prefillHandled = useRef(false);
  const accounts = useAccountStore((s) => s.accounts);
  const loading = useAccountStore((s) => s.loading);
  const error = useAccountStore((s) => s.error);
  const payPlan = useAccountStore((s) => s.payPlan);
  const payPlanMonth = useAccountStore((s) => s.payPlanMonth);
  const payPlanLoading = useAccountStore((s) => s.payPlanLoading);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const fetchPayPlan = useAccountStore((s) => s.fetchPayPlan);
  const createAccount = useAccountStore((s) => s.createAccount);
  const updateAccount = useAccountStore((s) => s.updateAccount);
  const getTransactions = useAccountStore((s) => s.getTransactions);
  const suppliers = useSupplierStore((s) => s.suppliers);
  const fetchSuppliers = useSupplierStore((s) => s.fetchSuppliers);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('active');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [form, setForm] = useState<AccountFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [historyAccount, setHistoryAccount] = useState<Account | null>(null);
  const [historyRows, setHistoryRows] = useState<AccountTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    void fetchAccounts();
    void fetchPayPlan();
    void fetchSuppliers();
  }, [fetchAccounts, fetchPayPlan, fetchSuppliers]);

  useEffect(() => {
    if (prefillHandled.current) return;
    if (searchParams.get('add') !== '1') return;
    const supplierIdParam = Number(searchParams.get('supplier_id'));
    if (!Number.isInteger(supplierIdParam) || supplierIdParam <= 0) return;
    const supplier = suppliers.find((item) => item.id === supplierIdParam);
    if (!supplier) return;
    prefillHandled.current = true;
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      name: supplier.name,
      type: 'supplier_account',
      currency: supplier.currency || 'ZAR',
      supplierId: String(supplierIdParam),
      paymentDay: '',
    });
    setFormOpen(true);
  }, [searchParams, suppliers]);

  const supplierNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const supplier of suppliers) {
      if (supplier.id != null) map.set(supplier.id, supplier.name);
    }
    return map;
  }, [suppliers]);

  const supplierOptions = useMemo(
    () => [
      { value: '', label: 'No supplier' },
      ...suppliers
        .filter((supplier) => supplier.id != null)
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((supplier) => ({ value: String(supplier.id), label: supplier.name })),
    ],
    [suppliers],
  );

  const totalsByCurrency = useMemo(() => {
    const totals = new Map<string, number>();
    for (const account of accounts) {
      if (account.isArchived) continue;
      addCurrencyTotals(totals, account.currency, account.balance);
    }
    return totals;
  }, [accounts]);

  const remainingByCurrency = useMemo(() => {
    const totals = new Map<string, number>();
    for (const plan of payPlan) {
      addCurrencyTotals(totals, plan.currency, plan.remainingThisMonth);
    }
    return totals;
  }, [payPlan]);

  const overdueByCurrency = useMemo(() => {
    const totals = new Map<string, number>();
    for (const plan of payPlan) {
      if (plan.status === 'overdue') {
        addCurrencyTotals(totals, plan.currency, plan.remainingThisMonth);
      }
    }
    return totals;
  }, [payPlan]);

  const paidThisMonthByCurrency = useMemo(() => {
    const totals = new Map<string, number>();
    for (const plan of payPlan) {
      addCurrencyTotals(totals, plan.currency, plan.paidThisMonth);
    }
    return totals;
  }, [payPlan]);

  const dueCount = useMemo(
    () => payPlan.filter((plan) => plan.remainingThisMonth > 0.004).length,
    [payPlan],
  );
  const overdueCount = useMemo(
    () => payPlan.filter((plan) => plan.status === 'overdue').length,
    [payPlan],
  );

  const filteredAccounts = useMemo(
    () =>
      accounts
        .filter((account) => {
          if (typeFilter !== 'all' && account.type !== typeFilter) return false;
          if (statusFilter === 'active' && account.isArchived) return false;
          if (statusFilter === 'archived' && !account.isArchived) return false;
          return matchesSearch(search, [
            account.name,
            typeLabel(account.type),
            account.supplierId != null ? supplierNameById.get(account.supplierId) ?? '' : '',
            account.notes ?? '',
            account.currency,
          ]);
        })
        .sort((a, b) => {
          if (a.isArchived !== b.isArchived) return a.isArchived ? 1 : -1;
          return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
        }),
    [accounts, search, statusFilter, supplierNameById, typeFilter],
  );

  const payPlanRows = useMemo(
    () => payPlan.filter((plan) => plan.balance > 0 || plan.paidThisMonth > 0),
    [payPlan],
  );

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEdit(account: Account) {
    setEditing(account);
    setForm({
      name: account.name,
      type: (ACCOUNT_TYPE_OPTIONS.some((o) => o.value === account.type)
        ? account.type
        : 'other') as AccountType,
      currency: account.currency || 'ZAR',
      supplierId: account.supplierId != null ? String(account.supplierId) : '',
      balance: String(account.balance),
      monthlyPayment: account.monthlyPayment != null ? String(account.monthlyPayment) : '',
      paymentDay: account.paymentDay != null ? String(account.paymentDay) : '',
      notes: account.notes ?? '',
    });
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
  }

  function handleSupplierChange(value: string) {
    const supplier = suppliers.find((item) => String(item.id) === value);
    setForm((current) => ({
      ...current,
      supplierId: value,
      name: current.name.trim() || !supplier ? current.name : supplier.name,
      type:
        !editing && supplier && (current.type === 'loan' || current.type === 'other')
          ? 'supplier_account'
          : current.type,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Enter an account name');
      return;
    }
    const balance = Number(form.balance.trim() === '' ? 0 : form.balance);
    if (!Number.isFinite(balance) || balance < 0) {
      toast.error('Enter a valid balance');
      return;
    }
    let monthlyPayment: number | null = null;
    if (form.monthlyPayment.trim() !== '') {
      monthlyPayment = Number(form.monthlyPayment);
      if (!Number.isFinite(monthlyPayment) || monthlyPayment <= 0) {
        toast.error('Monthly payment must be greater than 0');
        return;
      }
    }
    let paymentDay: number | null = null;
    if (form.paymentDay.trim() !== '') {
      paymentDay = Number(form.paymentDay);
      if (!Number.isInteger(paymentDay) || paymentDay < 1 || paymentDay > 31) {
        toast.error('Payment day must be a whole number from 1 to 31');
        return;
      }
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        currency: form.currency.trim().toUpperCase() || 'ZAR',
        supplierId: form.supplierId ? Number(form.supplierId) : null,
        balance,
        monthlyPayment,
        paymentDay,
        notes: form.notes.trim() || null,
      };
      if (editing) {
        await updateAccount(editing.id, payload);
        toast.success('Account updated');
      } else {
        await createAccount(payload);
        toast.success('Account added');
      }
      await fetchPayPlan();
      closeForm();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the account');
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(account: Account) {
    try {
      await updateAccount(account.id, { isArchived: !account.isArchived });
      await fetchPayPlan();
      toast.success(account.isArchived ? 'Account restored' : 'Account archived');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the account');
    }
  }

  async function openHistory(account: Account) {
    setHistoryAccount(account);
    setHistoryLoading(true);
    try {
      setHistoryRows(await getTransactions(account.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load account history');
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  }

  const payPlanColumns = useMemo<AppDataTableColumn<AccountPayPlan>[]>(
    () => [
      {
        id: 'account',
        header: 'Account',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
        render: (row) => (
          <div className="min-w-0">
            <div className="truncate">{row.name}</div>
            {row.supplierId != null ? (
              <div className="truncate text-[11px] font-normal text-slate-400 dark:text-slate-500">
                {supplierNameById.get(row.supplierId) ?? 'Supplier'}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        id: 'due',
        header: 'Due',
        cellClassName: 'text-slate-600 dark:text-slate-300 whitespace-nowrap',
        render: (row) => (row.dueDate ? formatCalendarDate(row.dueDate) : '—'),
      },
      {
        id: 'suggested',
        header: 'This month',
        align: 'right',
        cellClassName: 'tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap',
        render: (row) => formatCurrency(row.suggestedPayment, row.currency),
      },
      {
        id: 'paid',
        header: 'Paid',
        align: 'right',
        cellClassName: 'tabular-nums text-emerald-700 dark:text-emerald-300 whitespace-nowrap',
        render: (row) => formatCurrency(row.paidThisMonth, row.currency),
      },
      {
        id: 'remaining',
        header: 'Still to pay',
        align: 'right',
        cellClassName: 'font-semibold tabular-nums text-slate-800 dark:text-slate-100 whitespace-nowrap',
        render: (row) => formatCurrency(row.remainingThisMonth, row.currency),
      },
      {
        id: 'status',
        header: 'Status',
        render: (row) => {
          const meta = PAY_STATUS_META[row.status];
          return (
            <span
              className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${meta.className}`}
            >
              {meta.label}
            </span>
          );
        },
      },
      {
        id: 'action',
        header: '',
        render: (row) => {
          if (row.balance <= 0 || row.status === 'no_balance') return null;
          const amount =
            row.remainingThisMonth > 0.004
              ? `&amount=${row.remainingThisMonth.toFixed(2)}`
              : '';
          return (
            <Link
              to={`/app/finance/expenses/create?account_id=${row.id}${amount}`}
              className="whitespace-nowrap text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
            >
              {row.remainingThisMonth > 0.004 ? 'Record payment' : 'Add payment'}
            </Link>
          );
        },
      },
    ],
    [supplierNameById],
  );

  const columns = useMemo<AppDataTableColumn<Account>[]>(
    () => [
      {
        id: 'name',
        header: 'Account',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
        render: (row) => (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate">{row.name}</span>
              {row.isArchived ? (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                  Archived
                </span>
              ) : null}
            </div>
            {row.supplierId != null ? (
              <div className="truncate text-[11px] font-normal text-slate-400 dark:text-slate-500">
                Supplier: {supplierNameById.get(row.supplierId) ?? '—'}
              </div>
            ) : row.notes ? (
              <div className="max-w-[18rem] truncate text-[11px] font-normal text-slate-400 dark:text-slate-500">
                {row.notes}
              </div>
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
          if (row.monthlyPayment == null && row.paymentDay == null) return '—';
          const parts: string[] = [];
          if (row.monthlyPayment != null) parts.push(formatCurrency(row.monthlyPayment, row.currency));
          if (row.paymentDay != null) parts.push(`day ${row.paymentDay}`);
          return parts.join(' · ');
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
        id: 'actions',
        header: 'Actions',
        render: (row) => (
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {!row.isArchived ? (
              <Link
                to={`/app/finance/expenses/create?account_id=${row.id}`}
                className="text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
              >
                Record payment
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => void openHistory(row)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-slate-100"
            >
              <LuHistory className="h-3 w-3" /> History
            </button>
            <button
              type="button"
              onClick={() => openEdit(row)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-800 dark:text-slate-300 dark:hover:text-slate-100"
            >
              <LuPencil className="h-3 w-3" /> Edit
            </button>
            <button
              type="button"
              onClick={() => void toggleArchive(row)}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              {row.isArchived ? (
                <>
                  <LuRotateCcw className="h-3 w-3" /> Restore
                </>
              ) : (
                <>
                  <LuArchive className="h-3 w-3" /> Archive
                </>
              )}
            </button>
          </div>
        ),
      },
    ],
    [getTransactions, supplierNameById],
  );

  const historyColumns = useMemo<AppDataTableColumn<AccountTransaction>[]>(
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
            {formatCurrency(Math.abs(row.amount), historyAccount?.currency ?? 'ZAR')}
          </span>
        ),
      },
    ],
    [historyAccount?.currency],
  );

  function renderTotals(totals: Map<string, number>, loadingState = false) {
    if (loadingState) {
      return <p className="text-sm font-semibold text-slate-400">Loading…</p>;
    }
    if (totals.size === 0) {
      return <p className="text-sm font-semibold text-slate-400">—</p>;
    }
    return Array.from(totals.entries()).map(([currency, total]) => (
      <p key={currency} className="text-sm font-semibold">
        {formatCurrency(total, currency)}
      </p>
    ));
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-indigo-200/60 bg-indigo-50/60 p-3 dark:border-indigo-800/40 dark:bg-indigo-900/10">
          <p className="mb-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
            Total outstanding
          </p>
          <div className="text-indigo-800 dark:text-indigo-200">
            {renderTotals(totalsByCurrency)}
          </div>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            Across {accounts.filter((account) => !account.isArchived).length} active account
            {accounts.filter((account) => !account.isArchived).length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="rounded-lg border border-sky-200/60 bg-sky-50/60 p-3 dark:border-sky-800/40 dark:bg-sky-900/10">
          <p className="mb-1 text-xs font-medium text-sky-700 dark:text-sky-400">
            Still to pay this month
          </p>
          <div className="text-sky-800 dark:text-sky-200">
            {renderTotals(remainingByCurrency, payPlanLoading)}
          </div>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            {dueCount} account{dueCount === 1 ? '' : 's'} with a payment due
          </p>
        </div>
        <div className="rounded-lg border border-red-200/60 bg-red-50/60 p-3 dark:border-red-800/40 dark:bg-red-900/10">
          <p className="mb-1 text-xs font-medium text-red-600 dark:text-red-400">Overdue</p>
          <div className="text-red-800 dark:text-red-200">
            {renderTotals(overdueByCurrency, payPlanLoading)}
          </div>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            {overdueCount} overdue account{overdueCount === 1 ? '' : 's'}
          </p>
        </div>
        <div className="rounded-lg border border-emerald-200/60 bg-emerald-50/60 p-3 dark:border-emerald-800/40 dark:bg-emerald-900/10">
          <p className="mb-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            Paid this month
          </p>
          <div className="text-emerald-800 dark:text-emerald-200">
            {renderTotals(paidThisMonthByCurrency, payPlanLoading)}
          </div>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            Payments toward accounts
          </p>
        </div>
      </div>

      <AppDataTable<AccountPayPlan>
        title={`Payments to make — ${monthLabel(payPlanMonth)}`}
        toolbar={
          <TableToolbarEnd>
            <TableCount count={payPlanRows.length} noun="account" loading={payPlanLoading} />
          </TableToolbarEnd>
        }
        columns={payPlanColumns}
        data={payPlanRows}
        getRowKey={(row) => row.id}
        loading={payPlanLoading}
        emptyMessage={
          accounts.length === 0
            ? 'Add an account to build your monthly payment plan.'
            : 'No active accounts with a balance to pay this month.'
        }
        pageSize={10}
        pageSizeOptions={[10, 25, 50]}
      />

      {formOpen ? (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              {editing ? `Edit ${editing.name}` : 'Add account'}
            </h2>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close account form"
              className="cursor-pointer rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <LuX className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <AppInputLabeled
              label="Account name *"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Vehicle finance"
              required
            />
            <AppLabeledSelectInput
              label="Supplier (optional)"
              value={form.supplierId}
              options={supplierOptions}
              onChange={(e) => handleSupplierChange(e.target.value)}
            />
            <AppLabeledSelectInput
              label="Type"
              value={form.type}
              options={ACCOUNT_TYPE_OPTIONS}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as AccountType }))}
            />
            <AppInputLabeled
              label="Currency"
              value={form.currency}
              onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
              placeholder="ZAR"
            />
            <AppInputLabeled
              label={editing ? 'Current balance *' : 'Starting balance *'}
              type="number"
              min={0}
              step={0.01}
              value={form.balance}
              onChange={(e) => setForm((f) => ({ ...f, balance: e.target.value }))}
              required
            />
            <AppInputLabeled
              label="Monthly payment (optional)"
              type="number"
              min={0.01}
              step={0.01}
              value={form.monthlyPayment}
              onChange={(e) => setForm((f) => ({ ...f, monthlyPayment: e.target.value }))}
              placeholder="e.g. 2500"
            />
            <AppInputLabeled
              label="Payment day (optional)"
              type="number"
              min={1}
              max={31}
              step={1}
              value={form.paymentDay}
              onChange={(e) => setForm((f) => ({ ...f, paymentDay: e.target.value }))}
              placeholder="Day of month, e.g. 25"
            />
          </div>
          {editing ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Changing the balance records a manual adjustment in the account history.
            </p>
          ) : null}
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Monthly payment and payment day power the “Payments to make this month” guide above.
          </p>
          <AppLabeledAreaInput
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            rows={2}
            placeholder="Optional details"
          />
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add account'}
            </button>
            <button type="button" onClick={closeForm} className="text-sm text-slate-500 dark:text-slate-400">
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {historyAccount ? (
        <AppDataTable<AccountTransaction>
          title={`Account history — ${historyAccount.name}`}
          toolbar={
            <TableToolbarEnd>
              <TableCount count={historyRows.length} noun="entry" loading={historyLoading} />
              <button
                type="button"
                onClick={() => setHistoryAccount(null)}
                className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Close
              </button>
            </TableToolbarEnd>
          }
          columns={historyColumns}
          data={historyRows}
          getRowKey={(row) => row.id}
          loading={historyLoading}
          emptyMessage="No payments or adjustments recorded yet."
          pageSize={10}
          pageSizeOptions={[10, 25, 50]}
        />
      ) : null}

      <AppDataTable<Account>
        title="All accounts"
        toolbar={
          <>
            <TableToolbarStart>
              <TableSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search accounts or suppliers…"
                ariaLabel="Search accounts"
              />
              <TableFilterSelect
                value={typeFilter}
                onChange={setTypeFilter}
                options={TYPE_FILTER_OPTIONS}
                ariaLabel="Filter by account type"
              />
              <TableFilterSelect
                value={statusFilter}
                onChange={setStatusFilter}
                options={STATUS_FILTER_OPTIONS}
                ariaLabel="Filter by account status"
              />
            </TableToolbarStart>
            <TableToolbarEnd>
              <TableCount count={filteredAccounts.length} noun="account" loading={loading} />
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1 shrink-0 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <LuPlus className="h-3 w-3" /> Add account
              </button>
            </TableToolbarEnd>
          </>
        }
        columns={columns}
        data={filteredAccounts}
        getRowKey={(row) => row.id}
        loading={loading}
        error={error}
        emptyMessage={
          accounts.length > 0 && (search.trim() || typeFilter !== 'all' || statusFilter !== 'all')
            ? 'No accounts match your filters.'
            : 'No accounts yet. Add a loan, credit card or supplier account to start tracking payments.'
        }
        pageSize={20}
        pageSizeOptions={[10, 20, 50]}
      />
    </div>
  );
}

export default AccountsTab;

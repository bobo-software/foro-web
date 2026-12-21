import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useMatch, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import { PageTabs } from '@/components/elements/PageTabs';
import { TableCount, TableCreateButton, TableFilterSelect, TableSearchInput, TableToolbarEnd, TableToolbarStart, matchesSearch } from '@/components/elements/AppTableToolbar';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import { useBillStore } from '@/stores/data/BillStore';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { useCompanyStore } from '@/stores/data/CompanyStore';
import { useExpenseStore } from '@/stores/data/ExpenseStore';
import { useAccountStore } from '@/stores/data/AccountStore';
import { useSupplierStore } from '@/stores/data/SupplierStore';
import StorageService from '@/services/storageService';
import { BillPaymentService } from '@/services/billService';
import type { Expense } from '@/types/expense';
import { EXPENSE_CATEGORY_OPTIONS } from '@/types/expense';
import { PAYMENT_METHODS } from '@/types/payment';
import type { Bill } from '@/types/purchase';
import type { Supplier } from '@/types/supplier';
import { formatCurrency } from '@/utils/currency';
import { localDateISO } from '@/utils/localDateISO';
import { formatCalendarDate, RECURRENCE_INTERVAL_OPTIONS } from '@/utils/recurrence';
import { ExpensesSummaryPage } from './PaymentsSummaryPage';
import { AccountsTab } from './AccountsTab';
import { AccountDetailView } from './AccountDetailView';

const BILL_STATUS_CLASSES: Record<string, string> = {
  unpaid: 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200',
  partially_paid: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  paid: 'bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  cancelled: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
};

const TYPE_FILTER_OPTIONS = [
  { value: 'all', label: 'All types' },
  { value: 'expense', label: 'Expenses' },
  { value: 'bill', label: 'Supplier bills' },
];

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'recorded', label: 'Recorded' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partially_paid', label: 'Partially paid' },
  { value: 'paid', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
];

interface UnifiedExpenseRow {
  kind: 'expense' | 'bill';
  key: string;
  date: string;
  name: string;
  typeLabel: string;
  reference: string;
  notes: string;
  status: string;
  invoicePath: string | null;
  accountName?: string;
  amount: number;
  currency?: string;
  expense?: Expense;
  bill?: Bill;
}

function invoiceFileName(path: string): string {
  return (path.split('/').pop() ?? path).replace(/^\d+-/, '') || path;
}

function ExpensesListContent() {
  const navigate = useNavigate();
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const companies = useCompanyStore((s) => s.companies);
  const fetchCompanies = useCompanyStore((s) => s.fetchCompanies);
  const suppliers = useSupplierStore((s) => s.suppliers);
  const fetchSuppliers = useSupplierStore((s) => s.fetchSuppliers);
  const bills = useBillStore((s) => s.bills);
  const billsLoading = useBillStore((s) => s.loading);
  const billsError = useBillStore((s) => s.error);
  const fetchBills = useBillStore((s) => s.fetchBills);
  const recordPayment = useBillStore((s) => s.recordPayment);
  const expenses = useExpenseStore((s) => s.expenses);
  const expensesLoading = useExpenseStore((s) => s.loading);
  const expensesError = useExpenseStore((s) => s.error);
  const fetchExpenses = useExpenseStore((s) => s.fetchExpenses);
  const accounts = useAccountStore((s) => s.accounts);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);

  const [paying, setPaying] = useState<Bill | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [method, setMethod] = useState('eft');
  const [saving, setSaving] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [referencesByBill, setReferencesByBill] = useState<Map<number, string[]>>(new Map());
  const [viewingInvoiceId, setViewingInvoiceId] = useState<number | null>(null);

  useEffect(() => {
    void fetchCompanies();
    void fetchSuppliers();
    void fetchAccounts();
  }, [fetchAccounts, fetchCompanies, fetchSuppliers]);

  useEffect(() => {
    void fetchBills();
    void fetchExpenses('all');
  }, [fetchBills, fetchExpenses, businessId]);

  useEffect(() => {
    if (businessId == null) return;
    let cancelled = false;
    BillPaymentService.findAll({ where: { business_id: businessId } })
      .then((payments) => {
        if (cancelled) return;
        const map = new Map<number, string[]>();
        for (const p of payments) {
          const ref = p.reference?.trim();
          if (!ref) continue;
          const refs = map.get(p.bill_id) ?? [];
          if (!refs.includes(ref)) refs.push(ref);
          map.set(p.bill_id, refs);
        }
        setReferencesByBill(map);
      })
      .catch(() => {
        if (!cancelled) setReferencesByBill(new Map());
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, bills]);

  const companyNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of companies) {
      if (c.id != null) map.set(c.id, c.name);
    }
    return map;
  }, [companies]);

  const accountNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const account of accounts) map.set(account.id, account.name);
    return map;
  }, [accounts]);

  const accountFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'All accounts' },
      ...accounts
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((account) => ({
          value: String(account.id),
          label: account.isArchived ? `${account.name} (archived)` : account.name,
        })),
    ],
    [accounts],
  );

  const supplierNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const s of suppliers) {
      if (s.id != null) map.set(s.id, s.name);
    }
    return map;
  }, [suppliers]);

  const billName = useCallback(
    (bill: Bill) =>
      (bill.supplier_id != null ? supplierNameById.get(bill.supplier_id) : undefined) ??
      (bill.company_id != null ? companyNameById.get(bill.company_id) : undefined) ??
      '—',
    [companyNameById, supplierNameById],
  );

  const openPay = (bill: Bill) => {
    setPaying(bill);
    setAmount(String(bill.total));
    setDate(new Date().toISOString().slice(0, 10));
    setReference('');
    setMethod('eft');
  };

  const submitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paying?.id || businessId == null) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error('Enter a payment amount');
      return;
    }
    setSaving(true);
    try {
      await recordPayment({
        bill_id: paying.id,
        business_id: businessId,
        amount: value,
        currency: paying.currency ?? 'ZAR',
        date,
        reference: reference.trim() || undefined,
        payment_method: method,
      });
      toast.success('Payment recorded');
      setPaying(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const handleViewInvoice = useCallback(async (row: UnifiedExpenseRow) => {
    if (!row.invoicePath || row.expense?.id == null) return;
    setViewingInvoiceId(row.expense.id);
    try {
      const url = await StorageService.getFileDownloadUrl(row.invoicePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      toast.error('Failed to open the expense invoice');
    } finally {
      setViewingInvoiceId(null);
    }
  }, []);

  const unifiedRows = useMemo<UnifiedExpenseRow[]>(() => {
    const expenseRows: UnifiedExpenseRow[] = expenses.map((expense) => ({
      kind: 'expense',
      key: `expense-${expense.id}`,
      date: expense.date,
      name: expense.payee?.trim() || '—',
      typeLabel: 'Expense',
      reference: expense.reference?.trim() || '',
      notes: expense.notes?.trim() || '',
      status: 'recorded',
      invoicePath: expense.invoice_path ?? null,
      accountName:
        expense.account_id != null
          ? accountNameById.get(expense.account_id) ?? 'Account'
          : undefined,
      amount: Number(expense.amount) || 0,
      currency: expense.currency,
      expense,
    }));
    const billRows: UnifiedExpenseRow[] = bills.map((bill) => ({
      kind: 'bill',
      key: `bill-${bill.id}`,
      date: bill.issue_date ?? '',
      name: billName(bill),
      typeLabel: 'Supplier bill',
      reference: [bill.bill_number, ...(bill.id != null ? referencesByBill.get(bill.id) ?? [] : [])]
        .filter(Boolean)
        .join(' · '),
      notes: bill.notes?.trim() || '',
      status: bill.status,
      invoicePath: null,
      amount: Number(bill.total) || 0,
      currency: bill.currency,
      bill,
    }));
    return [...expenseRows, ...billRows].sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.expense?.id ?? b.bill?.id ?? 0) - (a.expense?.id ?? a.bill?.id ?? 0),
    );
  }, [accountNameById, bills, billName, expenses, referencesByBill]);

  const filteredRows = useMemo(
    () =>
      unifiedRows.filter((row) => {
        if (typeFilter !== 'all' && row.kind !== typeFilter) return false;
        if (statusFilter !== 'all' && row.status !== statusFilter) return false;
        if (
          accountFilter !== 'all' &&
          (row.kind !== 'expense' || String(row.expense?.account_id ?? '') !== accountFilter)
        ) {
          return false;
        }
        const category =
          row.kind === 'expense' && row.expense
            ? EXPENSE_CATEGORY_OPTIONS.find((option) => option.value === row.expense?.category)?.label
            : 'Supplier bill';
        const method =
          row.kind === 'expense' && row.expense
            ? PAYMENT_METHODS.find((m) => m.value === row.expense?.payment_method)?.label
            : undefined;
        return matchesSearch(search, [
          row.name,
          row.reference,
          row.notes,
          category,
          method,
          row.typeLabel,
          row.accountName ?? '',
          row.kind === 'bill' && row.bill?.purchase_order_id != null ? 'purchase order' : '',
        ]);
      }),
    [accountFilter, typeFilter, statusFilter, search, unifiedRows],
  );

  const columns = useMemo<AppDataTableColumn<UnifiedExpenseRow>[]>(
    () => [
      {
        id: 'date',
        header: 'Date',
        cellClassName: 'text-slate-600 dark:text-slate-300 whitespace-nowrap',
        render: (row) => (row.date ? formatCalendarDate(row.date) : '—'),
      },
      {
        id: 'type',
        header: 'Type',
        render: (row) => (
          <span
            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              row.kind === 'bill'
                ? 'bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300'
                : 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300'
            }`}
          >
            {row.typeLabel}
          </span>
        ),
      },
      {
        id: 'name',
        header: 'Payee / Supplier',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
        render: (row) => row.name,
      },
      {
        id: 'details',
        header: 'Category / Reference',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) => (
          <div className="min-w-0">
            <div>
              {row.kind === 'expense' && row.expense
                ? (EXPENSE_CATEGORY_OPTIONS.find((option) => option.value === row.expense?.category)
                    ?.label ?? row.expense.category)
                : 'Supplier bill'}
            </div>
            {row.reference ? (
              <div className="max-w-[16rem] truncate text-[11px] text-slate-400 dark:text-slate-500">
                {row.reference}
              </div>
            ) : null}
          </div>
        ),
      },
      {
        id: 'account',
        header: 'Account',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) =>
          row.accountName ? (
            <span className="inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
              {row.accountName}
            </span>
          ) : (
            <span className="text-slate-300 dark:text-slate-600">—</span>
          ),
      },
      {
        id: 'status',
        header: 'Status',
        render: (row) =>
          row.kind === 'expense' ? (
            <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              Recorded
            </span>
          ) : (
            <span
              className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                BILL_STATUS_CLASSES[row.status] ?? ''
              }`}
            >
              {row.status.replace('_', ' ')}
            </span>
          ),
      },
      {
        id: 'invoice',
        header: 'Invoice',
        render: (row) =>
          row.invoicePath && row.expense?.id != null ? (
            <button
              type="button"
              title={invoiceFileName(row.invoicePath)}
              onClick={() => void handleViewInvoice(row)}
              disabled={viewingInvoiceId === row.expense.id}
              className="cursor-pointer text-xs font-medium text-indigo-600 underline hover:text-indigo-500 disabled:opacity-50 dark:text-indigo-400"
            >
              {viewingInvoiceId === row.expense.id ? 'Opening…' : 'View'}
            </button>
          ) : (
            <span className="text-slate-300 dark:text-slate-600">—</span>
          ),
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap',
        render: (row) => formatCurrency(row.amount, row.currency),
      },
      {
        id: 'action',
        header: '',
        render: (row) =>
          row.kind === 'expense' ? (
            <button
              type="button"
              onClick={() => {
                if (row.expense.id != null) navigate(`/app/finance/expenses/${row.expense.id}/edit`);
              }}
              className="cursor-pointer text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Edit
            </button>
          ) : row.bill && row.status !== 'paid' && row.status !== 'cancelled' ? (
            <button
              type="button"
              className="cursor-pointer text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
              onClick={() => openPay(row.bill!)}
            >
              Record payment
            </button>
          ) : null,
      },
    ],
    [handleViewInvoice, navigate, viewingInvoiceId],
  );

  const today = localDateISO();
  const upcoming = useMemo(
    () =>
      suppliers
        .filter((s) => Boolean(s.next_expected_payment_date))
        .sort((a, b) =>
          (a.next_expected_payment_date ?? '').localeCompare(b.next_expected_payment_date ?? ''),
        ),
    [suppliers],
  );

  const upcomingColumns = useMemo<AppDataTableColumn<Supplier>[]>(
    () => [
      {
        id: 'name',
        header: 'Supplier',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
        render: (row) => row.name,
      },
      {
        id: 'next',
        header: 'Next expected payment',
        render: (row) => {
          const value = row.next_expected_payment_date;
          if (!value) return '—';
          const overdue = value < today;
          const dueToday = value === today;
          return (
            <span className={overdue ? 'font-medium text-red-700 dark:text-red-300' : dueToday ? 'font-medium text-amber-700 dark:text-amber-300' : ''}>
              {formatCalendarDate(value)}
              {overdue ? ' · overdue' : dueToday ? ' · due today' : ''}
            </span>
          );
        },
      },
      {
        id: 'amount',
        header: 'Expected amount',
        align: 'right',
        render: (row) =>
          row.expected_amount != null ? formatCurrency(row.expected_amount, row.currency) : '—',
      },
      {
        id: 'repeats',
        header: 'Repeats',
        render: (row) =>
          RECURRENCE_INTERVAL_OPTIONS.find((o) => o.value === row.recurrence_interval)?.label ?? '—',
      },
      {
        id: 'record',
        header: '',
        render: (row) =>
          row.id != null ? (
            <button
              type="button"
              onClick={() =>
                navigate(`/app/finance/expenses/create?type=supplier_bill&supplier_id=${row.id}`)
              }
              className="cursor-pointer text-xs font-medium text-indigo-600 dark:text-indigo-400"
            >
              Add expense
            </button>
          ) : null,
      },
    ],
    [navigate, today],
  );

  const loading = billsLoading || expensesLoading;
  const error = billsError ?? expensesError;

  return (
    <div className="space-y-4">
      {upcoming.length > 0 && (
        <AppDataTable
          title="Upcoming expected payments"
          columns={upcomingColumns}
          data={upcoming}
          getRowKey={(row, index) => row.id ?? `upcoming-${index}`}
          getRowClassName={(row) =>
            row.next_expected_payment_date && row.next_expected_payment_date < today
              ? 'bg-red-50/50 dark:bg-red-900/10'
              : row.next_expected_payment_date === today
                ? 'bg-amber-50/50 dark:bg-amber-900/10'
                : ''
          }
          emptyMessage="No upcoming expected payments."
        />
      )}

      <AppDataTable<UnifiedExpenseRow>
        toolbar={
          <>
            <TableToolbarStart>
              <TableSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search payee, supplier, reference…"
                ariaLabel="Search expenses"
              />
              <TableFilterSelect
                value={typeFilter}
                onChange={setTypeFilter}
                options={TYPE_FILTER_OPTIONS}
                ariaLabel="Filter by type"
              />
              <TableFilterSelect
                value={statusFilter}
                onChange={setStatusFilter}
                options={STATUS_FILTER_OPTIONS}
                ariaLabel="Filter by status"
              />
              <TableFilterSelect
                value={accountFilter}
                onChange={setAccountFilter}
                options={accountFilterOptions}
                ariaLabel="Filter by account"
              />
            </TableToolbarStart>
            <TableToolbarEnd>
              <TableCount count={filteredRows.length} noun="expense" loading={loading} />
              <TableCreateButton to="/app/finance/expenses/create" label="Add expense" />
            </TableToolbarEnd>
          </>
        }
        columns={columns}
        data={filteredRows}
        getRowKey={(row) => row.key}
        loading={loading}
        error={error}
        emptyMessage={
          search.trim() || typeFilter !== 'all' || statusFilter !== 'all' || accountFilter !== 'all'
            ? 'No expenses match your filters.'
            : 'No expenses yet. Record an expense or supplier bill.'
        }
        pageSize={20}
        pageSizeOptions={[10, 20, 50]}
      />

      {paying && (
        <form
          onSubmit={(e) => void submitPayment(e)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 space-y-3 max-w-lg"
        >
          <h2 className="text-sm font-semibold">
            Record payment — {paying.bill_number} ({formatCurrency(paying.total, paying.currency)})
          </h2>
          <AppInputLabeled label="Amount *" type="number" min={0.01} step={0.01} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          <AppInputLabeled label="Date *" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          <AppLabeledSelectInput
            label="Method"
            value={method}
            options={PAYMENT_METHODS.map((m) => ({ value: m.value, label: m.label }))}
            onChange={(e) => setMethod(e.target.value)}
          />
          <AppInputLabeled label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save payment'}
            </button>
            <button type="button" className="text-sm text-slate-500" onClick={() => setPaying(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

const EXPENSES_TABS = [
  { label: 'Summary', path: '/app/finance/expenses/summary' },
  { label: 'Expenses', path: '/app/finance/expenses' },
  { label: 'Accounts', path: '/app/finance/expenses/accounts' },
] as const;

export function ExpensesPage() {
  const location = useLocation();
  const accountDetailMatch = useMatch('/app/finance/expenses/accounts/:id');
  const normalizedPath = location.pathname.replace(/\/+$/, '');
  const isSummary = normalizedPath === '/app/finance/expenses/summary';
  const isAccounts =
    normalizedPath === '/app/finance/expenses/accounts' || Boolean(accountDetailMatch);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-none">
          Expenses
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Supplier bills and business expenses.
        </p>
      </div>

      <PageTabs
        ariaLabel="Expenses sections"
        tabs={EXPENSES_TABS.map((tab) => ({
          ...tab,
          isActive:
            tab.path === '/app/finance/expenses/accounts'
              ? normalizedPath === tab.path ||
                normalizedPath.startsWith('/app/finance/expenses/accounts/')
              : normalizedPath === tab.path,
        }))}
      />

      {isSummary ? (
        <ExpensesSummaryPage />
      ) : accountDetailMatch ? (
        <AccountDetailView accountId={Number(accountDetailMatch.params.id)} />
      ) : isAccounts ? (
        <AccountsTab />
      ) : (
        <ExpensesListContent />
      )}
    </div>
  );
}

export default ExpensesPage;

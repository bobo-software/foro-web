import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowLeft, LuPencil, LuRotateCcw, LuArchive } from 'react-icons/lu';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import { TableCount, TableToolbarEnd } from '@/components/elements/AppTableToolbar';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import AppLabeledAreaInput from '@/components/forms/AppLabledAreaInput';
import { useAccountStore } from '@/stores/data/AccountStore';
import { useSupplierStore } from '@/stores/data/SupplierStore';
import type { Account, AccountPayStatus, AccountTransaction, AccountType } from '@/types/account';
import { ACCOUNT_TYPE_OPTIONS } from '@/types/account';
import { formatCurrency } from '@/utils/currency';
import { formatCalendarDate } from '@/utils/recurrence';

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

interface EditFormState {
  name: string;
  type: AccountType;
  currency: string;
  supplierId: string;
  balance: string;
  monthlyPayment: string;
  paymentDay: string;
  notes: string;
}

function formFromAccount(account: Account): EditFormState {
  return {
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
  };
}

export function AccountDetailView({ accountId }: { accountId: number }) {
  const accounts = useAccountStore((s) => s.accounts);
  const loading = useAccountStore((s) => s.loading);
  const payPlan = useAccountStore((s) => s.payPlan);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const fetchPayPlan = useAccountStore((s) => s.fetchPayPlan);
  const updateAccount = useAccountStore((s) => s.updateAccount);
  const getTransactions = useAccountStore((s) => s.getTransactions);
  const suppliers = useSupplierStore((s) => s.suppliers);
  const fetchSuppliers = useSupplierStore((s) => s.fetchSuppliers);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [historyRows, setHistoryRows] = useState<AccountTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);

  const account = accounts.find((item) => item.id === accountId) ?? null;
  const plan = payPlan.find((item) => item.id === accountId) ?? null;

  useEffect(() => {
    void fetchAccounts();
    void fetchPayPlan();
    void fetchSuppliers();
  }, [fetchAccounts, fetchPayPlan, fetchSuppliers]);

  useEffect(() => {
    if (!Number.isFinite(accountId)) return;
    let cancelled = false;
    setHistoryLoading(true);
    void getTransactions(accountId)
      .then((rows) => {
        if (!cancelled) setHistoryRows(rows);
      })
      .catch((err) => {
        if (!cancelled) {
          setHistoryRows([]);
          toast.error(err instanceof Error ? err.message : 'Could not load account history');
        }
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accountId, getTransactions, historyTick]);

  const supplier = useMemo(
    () => suppliers.find((item) => item.id === account?.supplierId) ?? null,
    [account?.supplierId, suppliers],
  );

  const supplierOptions = useMemo(
    () => [
      { value: '', label: 'No supplier' },
      ...suppliers
        .filter((item) => item.id != null)
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((item) => ({ value: String(item.id), label: item.name })),
    ],
    [suppliers],
  );

  function startEdit() {
    if (!account) return;
    setForm(formFromAccount(account));
    setEditing(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!account || !form) return;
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
      await updateAccount(account.id, {
        name: form.name.trim(),
        type: form.type,
        currency: form.currency.trim().toUpperCase() || 'ZAR',
        supplierId: form.supplierId ? Number(form.supplierId) : null,
        balance,
        monthlyPayment,
        paymentDay,
        notes: form.notes.trim() || null,
      });
      await fetchPayPlan();
      setHistoryTick((tick) => tick + 1);
      setEditing(false);
      setForm(null);
      toast.success('Account updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the account');
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive() {
    if (!account) return;
    try {
      await updateAccount(account.id, { isArchived: !account.isArchived });
      await fetchPayPlan();
      toast.success(account.isArchived ? 'Account restored' : 'Account archived');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the account');
    }
  }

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
            {formatCurrency(Math.abs(row.amount), account?.currency ?? 'ZAR')}
          </span>
        ),
      },
    ],
    [account?.currency],
  );

  if (!account) {
    return (
      <div className="space-y-3">
        <Link
          to="/app/finance/expenses/accounts"
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
        >
          <LuArrowLeft className="h-3.5 w-3.5" /> Back to accounts
        </Link>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {loading ? 'Loading account…' : 'Account not found.'}
        </p>
      </div>
    );
  }

  const statusMeta = plan ? PAY_STATUS_META[plan.status] : null;
  const suggested = plan?.suggestedPayment ?? account.monthlyPayment ?? account.balance;
  const paidThisMonth = plan?.paidThisMonth ?? 0;
  const remaining = plan?.remainingThisMonth ?? Math.max(0, Math.min(account.balance, suggested));
  const paymentHref =
    account.balance > 0 && !account.isArchived
      ? `/app/finance/expenses/create?account_id=${account.id}${
          remaining > 0.004 ? `&amount=${remaining.toFixed(2)}` : ''
        }`
      : null;

  return (
    <div className="space-y-4">
      <Link
        to="/app/finance/expenses/accounts"
        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
      >
        <LuArrowLeft className="h-3.5 w-3.5" /> Back to accounts
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
              {account.name}
            </h2>
            {account.isArchived ? (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                Archived
              </span>
            ) : null}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {typeLabel(account.type)}
            {supplier ? ` · ${supplier.name}` : ''} · {account.currency}
          </p>
          {account.notes ? (
            <p className="max-w-xl text-xs text-slate-500 dark:text-slate-400">{account.notes}</p>
          ) : null}
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="sm:text-right">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Outstanding balance
            </p>
            <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatCurrency(account.balance, account.currency)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {paymentHref ? (
              <Link
                to={paymentHref}
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white no-underline hover:bg-indigo-500"
              >
                Record payment
              </Link>
            ) : null}
            <button
              type="button"
              onClick={startEdit}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <LuPencil className="h-3 w-3" /> Edit
            </button>
            <button
              type="button"
              onClick={() => void toggleArchive()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {account.isArchived ? (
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
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
          <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            This month&apos;s payment
          </p>
          <p className="text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
            {formatCurrency(suggested, account.currency)}
          </p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            {plan?.dueDate ? `Due ${formatCalendarDate(plan.dueDate)}` : 'No due day set'}
          </p>
        </div>
        <div className="rounded-lg border border-emerald-200/60 bg-emerald-50/60 p-3 dark:border-emerald-800/40 dark:bg-emerald-900/10">
          <p className="mb-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            Paid this month
          </p>
          <p className="text-sm font-semibold tabular-nums text-emerald-800 dark:text-emerald-200">
            {formatCurrency(paidThisMonth, account.currency)}
          </p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            Payments toward this account
          </p>
        </div>
        <div className="rounded-lg border border-sky-200/60 bg-sky-50/60 p-3 dark:border-sky-800/40 dark:bg-sky-900/10">
          <p className="mb-1 text-xs font-medium text-sky-700 dark:text-sky-400">Still to pay</p>
          <p className="text-sm font-semibold tabular-nums text-sky-800 dark:text-sky-200">
            {formatCurrency(remaining, account.currency)}
          </p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            {statusMeta ? statusMeta.label : 'No schedule'}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
          <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">Schedule</p>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {account.monthlyPayment != null
              ? formatCurrency(account.monthlyPayment, account.currency)
              : 'Balance payoff'}
          </p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            {account.paymentDay != null ? `Day ${account.paymentDay} of each month` : 'No payment day set'}
          </p>
        </div>
      </div>

      {editing && form ? (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Edit account</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <AppInputLabeled
              label="Account name *"
              value={form.name}
              onChange={(e) => setForm((f) => (f ? { ...f, name: e.target.value } : f))}
              required
            />
            <AppLabeledSelectInput
              label="Supplier (optional)"
              value={form.supplierId}
              options={supplierOptions}
              onChange={(e) => setForm((f) => (f ? { ...f, supplierId: e.target.value } : f))}
            />
            <AppLabeledSelectInput
              label="Type"
              value={form.type}
              options={ACCOUNT_TYPE_OPTIONS}
              onChange={(e) =>
                setForm((f) => (f ? { ...f, type: e.target.value as AccountType } : f))
              }
            />
            <AppInputLabeled
              label="Currency"
              value={form.currency}
              onChange={(e) => setForm((f) => (f ? { ...f, currency: e.target.value } : f))}
            />
            <AppInputLabeled
              label="Current balance *"
              type="number"
              min={0}
              step={0.01}
              value={form.balance}
              onChange={(e) => setForm((f) => (f ? { ...f, balance: e.target.value } : f))}
              required
            />
            <AppInputLabeled
              label="Monthly payment (optional)"
              type="number"
              min={0.01}
              step={0.01}
              value={form.monthlyPayment}
              onChange={(e) =>
                setForm((f) => (f ? { ...f, monthlyPayment: e.target.value } : f))
              }
            />
            <AppInputLabeled
              label="Payment day (optional)"
              type="number"
              min={1}
              max={31}
              step={1}
              value={form.paymentDay}
              onChange={(e) => setForm((f) => (f ? { ...f, paymentDay: e.target.value } : f))}
            />
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Changing the balance records a manual adjustment in the payment history.
          </p>
          <AppLabeledAreaInput
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm((f) => (f ? { ...f, notes: e.target.value } : f))}
            rows={2}
          />
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setForm(null);
              }}
              className="text-sm text-slate-500 dark:text-slate-400"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Account details
        </h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-slate-400 dark:text-slate-500">Type</dt>
            <dd className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">
              {typeLabel(account.type)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400 dark:text-slate-500">Supplier</dt>
            <dd className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">
              {supplier ? (
                <Link
                  to={`/app/companies/suppliers/${supplier.id}?tab=accounts`}
                  className="text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
                >
                  {supplier.name}
                </Link>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400 dark:text-slate-500">Currency</dt>
            <dd className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">{account.currency}</dd>
          </div>
          <div>
            <dt className="text-slate-400 dark:text-slate-500">Opening balance</dt>
            <dd className="mt-0.5 text-sm tabular-nums text-slate-800 dark:text-slate-200">
              {formatCurrency(account.openingBalance, account.currency)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400 dark:text-slate-500">Monthly payment</dt>
            <dd className="mt-0.5 text-sm tabular-nums text-slate-800 dark:text-slate-200">
              {account.monthlyPayment != null
                ? formatCurrency(account.monthlyPayment, account.currency)
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400 dark:text-slate-500">Payment day</dt>
            <dd className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">
              {account.paymentDay != null ? `Day ${account.paymentDay}` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400 dark:text-slate-500">Status</dt>
            <dd className="mt-0.5">
              {statusMeta ? (
                <span
                  className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusMeta.className}`}
                >
                  {statusMeta.label}
                </span>
              ) : (
                <span className="text-sm text-slate-800 dark:text-slate-200">
                  {account.isArchived ? 'Archived' : 'Active'}
                </span>
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-400 dark:text-slate-500">Notes</dt>
            <dd className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">
              {account.notes || '—'}
            </dd>
          </div>
        </dl>
      </div>

      <AppDataTable<AccountTransaction>
        title="Payment history"
        toolbar={
          <TableToolbarEnd>
            <TableCount count={historyRows.length} noun="entry" loading={historyLoading} />
          </TableToolbarEnd>
        }
        columns={historyColumns}
        data={historyRows}
        getRowKey={(row) => row.id}
        loading={historyLoading}
        emptyMessage="No payments or adjustments recorded yet."
        pageSize={20}
        pageSizeOptions={[10, 20, 50]}
      />
    </div>
  );
}

export default AccountDetailView;

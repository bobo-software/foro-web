import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArchive, LuPencil, LuRotateCcw } from 'react-icons/lu';
import { useAccountStore } from '@/stores/data/AccountStore';
import { useSupplierStore } from '@/stores/data/SupplierStore';
import type { Account, AccountPayStatus } from '@/types/account';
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

export function AccountDetailView({ accountId }: { accountId: number }) {
  const accounts = useAccountStore((s) => s.accounts);
  const loading = useAccountStore((s) => s.loading);
  const payPlan = useAccountStore((s) => s.payPlan);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const fetchPayPlan = useAccountStore((s) => s.fetchPayPlan);
  const updateAccount = useAccountStore((s) => s.updateAccount);
  const suppliers = useSupplierStore((s) => s.suppliers);
  const fetchSuppliers = useSupplierStore((s) => s.fetchSuppliers);
  const [updating, setUpdating] = useState(false);

  const account: Account | null = accounts.find((item) => item.id === accountId) ?? null;
  const plan = payPlan.find((item) => item.id === accountId) ?? null;

  useEffect(() => {
    void fetchAccounts();
    void fetchPayPlan();
    void fetchSuppliers();
  }, [fetchAccounts, fetchPayPlan, fetchSuppliers]);

  const supplier = useMemo(
    () => suppliers.find((item) => item.id === account?.supplierId) ?? null,
    [account?.supplierId, suppliers],
  );

  async function toggleArchive() {
    if (!account) return;
    setUpdating(true);
    try {
      await updateAccount(account.id, { isArchived: !account.isArchived });
      await fetchPayPlan();
      toast.success(account.isArchived ? 'Account restored' : 'Account archived');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the account');
    } finally {
      setUpdating(false);
    }
  }

  if (!account) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {loading ? 'Loading account…' : 'Account not found.'}
      </p>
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
            <Link
              to={`/app/finance/accounts/${account.id}/edit`}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 no-underline hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <LuPencil className="h-3 w-3" /> Edit
            </Link>
            <button
              type="button"
              onClick={() => void toggleArchive()}
              disabled={updating}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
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
    </div>
  );
}

export default AccountDetailView;

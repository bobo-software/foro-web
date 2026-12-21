import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import type { Account, AccountTransaction, AccountType } from '@/types/account';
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

function typeLabel(type: string) {
  return ACCOUNT_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

interface AccountFormState {
  name: string;
  type: AccountType;
  currency: string;
  balance: string;
  notes: string;
}

const EMPTY_FORM: AccountFormState = {
  name: '',
  type: 'loan',
  currency: 'ZAR',
  balance: '',
  notes: '',
};

export function AccountsTab() {
  const accounts = useAccountStore((s) => s.accounts);
  const loading = useAccountStore((s) => s.loading);
  const error = useAccountStore((s) => s.error);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const createAccount = useAccountStore((s) => s.createAccount);
  const updateAccount = useAccountStore((s) => s.updateAccount);
  const getTransactions = useAccountStore((s) => s.getTransactions);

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
  }, [fetchAccounts]);

  const totalsByCurrency = useMemo(() => {
    const totals = new Map<string, number>();
    for (const account of accounts) {
      if (account.isArchived) continue;
      totals.set(account.currency, (totals.get(account.currency) ?? 0) + account.balance);
    }
    return totals;
  }, [accounts]);

  const activeCount = useMemo(() => accounts.filter((a) => !a.isArchived).length, [accounts]);
  const archivedCount = useMemo(() => accounts.filter((a) => a.isArchived).length, [accounts]);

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
            account.notes ?? '',
            account.currency,
          ]);
        })
        .sort((a, b) => {
          if (a.isArchived !== b.isArchived) return a.isArchived ? 1 : -1;
          return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
        }),
    [accounts, search, statusFilter, typeFilter],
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
      balance: String(account.balance),
      notes: account.notes ?? '',
    });
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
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
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        currency: form.currency.trim().toUpperCase() || 'ZAR',
        balance,
        notes: form.notes.trim() || null,
      };
      if (editing) {
        await updateAccount(editing.id, payload);
        toast.success('Account updated');
      } else {
        await createAccount(payload);
        toast.success('Account added');
      }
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
            {row.notes ? (
              <div className="max-w-[18rem] truncate text-[11px] text-slate-400 dark:text-slate-500">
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
    [getTransactions],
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

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-indigo-200/60 bg-indigo-50/60 p-3 dark:border-indigo-800/40 dark:bg-indigo-900/10">
          <p className="mb-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
            Total outstanding
          </p>
          {totalsByCurrency.size === 0 ? (
            <p className="text-sm font-semibold text-slate-400">—</p>
          ) : (
            Array.from(totalsByCurrency.entries()).map(([currency, total]) => (
              <p key={currency} className="text-sm font-semibold text-indigo-800 dark:text-indigo-200">
                {formatCurrency(total, currency)}
              </p>
            ))
          )}
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">Across active accounts</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
          <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">Active accounts</p>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{activeCount}</p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            Receiving payments
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
          <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            Archived accounts
          </p>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{archivedCount}</p>
          <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
            History kept intact
          </p>
        </div>
      </div>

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
          </div>
          {editing ? (
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Changing the balance records a manual adjustment in the account history.
            </p>
          ) : null}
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
        toolbar={
          <>
            <TableToolbarStart>
              <TableSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search accounts…"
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

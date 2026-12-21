import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArchive, LuRotateCcw } from 'react-icons/lu';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import AppLabeledAreaInput from '@/components/forms/AppLabledAreaInput';
import { useAccountStore } from '@/stores/data/AccountStore';
import { useSupplierStore } from '@/stores/data/SupplierStore';
import type { Account, AccountType } from '@/types/account';
import { ACCOUNT_TYPE_OPTIONS } from '@/types/account';

interface AccountFormState {
  name: string;
  type: AccountType;
  currency: string;
  supplierId: string;
  balance: string;
  creditLimit: string;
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
  creditLimit: '',
  monthlyPayment: '',
  paymentDay: '',
  notes: '',
};

function formFromAccount(account: Account): AccountFormState {
  return {
    name: account.name,
    type: (ACCOUNT_TYPE_OPTIONS.some((o) => o.value === account.type)
      ? account.type
      : 'other') as AccountType,
    currency: account.currency || 'ZAR',
    supplierId: account.supplierId != null ? String(account.supplierId) : '',
    balance: String(account.balance),
    creditLimit: account.creditLimit != null ? String(account.creditLimit) : '',
    monthlyPayment: account.monthlyPayment != null ? String(account.monthlyPayment) : '',
    paymentDay: account.paymentDay != null ? String(account.paymentDay) : '',
    notes: account.notes ?? '',
  };
}

export function AccountForm({
  account,
  initialSupplierId,
}: {
  account?: Account | null;
  initialSupplierId?: number | null;
}) {
  const navigate = useNavigate();
  const createAccount = useAccountStore((s) => s.createAccount);
  const updateAccount = useAccountStore((s) => s.updateAccount);
  const fetchPayPlan = useAccountStore((s) => s.fetchPayPlan);
  const suppliers = useSupplierStore((s) => s.suppliers);
  const fetchSuppliers = useSupplierStore((s) => s.fetchSuppliers);
  const seeded = useRef(false);
  const [form, setForm] = useState<AccountFormState>(() =>
    account
      ? formFromAccount(account)
      : {
          ...EMPTY_FORM,
          supplierId: initialSupplierId != null ? String(initialSupplierId) : '',
        },
  );
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    void fetchSuppliers();
  }, [fetchSuppliers]);

  useEffect(() => {
    if (account || seeded.current || initialSupplierId == null) return;
    const supplier = suppliers.find((item) => item.id === initialSupplierId);
    if (!supplier) return;
    seeded.current = true;
    setForm((current) => ({
      ...current,
      name: current.name.trim() || supplier.name,
      type: current.type === 'loan' || current.type === 'other' ? 'supplier_account' : current.type,
      currency: supplier.currency || current.currency || 'ZAR',
      supplierId: String(initialSupplierId),
    }));
  }, [account, initialSupplierId, suppliers]);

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

  function handleSupplierChange(value: string) {
    const supplier = suppliers.find((item) => String(item.id) === value);
    setForm((current) => ({
      ...current,
      supplierId: value,
      name: current.name.trim() || !supplier ? current.name : supplier.name,
      type:
        supplier && (current.type === 'loan' || current.type === 'other')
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
    let creditLimit: number | null = null;
    if (form.creditLimit.trim() !== '') {
      creditLimit = Number(form.creditLimit);
      if (!Number.isFinite(creditLimit) || creditLimit < 0) {
        toast.error('Credit limit must be zero or greater');
        return;
      }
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
        creditLimit,
        monthlyPayment,
        paymentDay,
        notes: form.notes.trim() || null,
      };
      const saved = account
        ? await updateAccount(account.id, payload)
        : await createAccount(payload);
      await fetchPayPlan();
      toast.success(account ? 'Account updated' : 'Account added');
      navigate(`/app/finance/expenses/accounts/${saved.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the account');
    } finally {
      setSaving(false);
    }
  }


  async function toggleArchive() {
    if (!account) return;
    setArchiving(true);
    try {
      await updateAccount(account.id, { isArchived: !account.isArchived });
      await fetchPayPlan();
      toast.success(account.isArchived ? 'Account restored' : 'Account archived');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the account');
    } finally {
      setArchiving(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
    >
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
          label={account ? 'Current balance *' : 'Starting balance *'}
          type="number"
          min={0}
          step={0.01}
          value={form.balance}
          onChange={(e) => setForm((f) => ({ ...f, balance: e.target.value }))}
          required
        />
        <AppInputLabeled
          label="Credit limit (optional)"
          type="number"
          min={0}
          step={0.01}
          value={form.creditLimit}
          onChange={(e) => setForm((f) => ({ ...f, creditLimit: e.target.value }))}
          placeholder="e.g. 20000"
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
        <div className="sm:col-span-2">
          <AppLabeledAreaInput
            label="Notes"
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            rows={2}
            placeholder="Optional details"
          />
        </div>
      </div>
      {account ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Changing the balance records a manual adjustment in the payment history.
        </p>
      ) : null}
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Monthly payment and payment day power the “Payments to make this month” guide.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving || archiving}
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
        >
          {saving ? 'Saving…' : account ? 'Save changes' : 'Add account'}
        </button>
        <Link
          to={account ? `/app/finance/expenses/accounts/${account.id}` : '/app/finance/expenses/accounts'}
          className="text-sm text-slate-500 no-underline hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
        >
          Cancel
        </Link>
        {account ? (
          <button
            type="button"
            onClick={() => void toggleArchive()}
            disabled={saving || archiving}
            className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {account.isArchived ? (
              <>
                <LuRotateCcw className="h-3.5 w-3.5" /> Restore account
              </>
            ) : (
              <>
                <LuArchive className="h-3.5 w-3.5" /> Archive account
              </>
            )}
          </button>
        ) : null}
      </div>
    </form>
  );
}

export default AccountForm;

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AppPageHeader } from '@/components/ComponentsIndex';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import AppLabeledAreaInput from '@/components/forms/AppLabledAreaInput';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { useExpenseStore } from '@/stores/data/ExpenseStore';
import { useAccountStore } from '@/stores/data/AccountStore';
import StorageService from '@/services/storageService';
import LedgerService from '@/services/ledgerService';
import type { LedgerAccount } from '@/types/ledger';
import type { ExpenseCategory } from '@/types/expense';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_OPTIONS } from '@/types/expense';
import { TAX_CODE_OPTIONS, type TaxCode } from '@/types/taxCodes';
import { PAYMENT_METHODS } from '@/types/payment';
import { localDateISO } from '@/utils/localDateISO';
import { formatCurrency } from '@/utils/currency';
import { expenseSchema } from '@/validation/schemas';

const MAX_INVOICE_BYTES = 25 * 1024 * 1024;

function isCategory(value: string): value is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(value);
}

function fileNameFromPath(path: string): string {
  const name = path.split('/').pop() ?? path;
  return name.replace(/^\d+-/, '') || name;
}

export function ExpenseFormPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const expenseId = id ? Number(id) : null;
  const isEdit = expenseId != null && Number.isFinite(expenseId);
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const getExpense = useExpenseStore((s) => s.getExpense);
  const createExpense = useExpenseStore((s) => s.createExpense);
  const updateExpense = useExpenseStore((s) => s.updateExpense);
  const accounts = useAccountStore((s) => s.accounts);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);

  const [category, setCategory] = useState<ExpenseCategory | ''>('');
  const [taxCode, setTaxCode] = useState<TaxCode>('out_of_scope');
  const [amount, setAmount] = useState(() => (!isEdit ? searchParams.get('amount') ?? '' : ''));
  const [date, setDate] = useState(localDateISO);
  const [payee, setPayee] = useState('');
  const [method, setMethod] = useState('card');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [accountId, setAccountId] = useState(() => searchParams.get('account_id') ?? '');
  const [ledgerAccounts, setLedgerAccounts] = useState<LedgerAccount[]>([]);
  const [ledgerAccountId, setLedgerAccountId] = useState('');
  const [invoicePath, setInvoicePath] = useState<string | null>(null);
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const [removeInvoice, setRemoveInvoice] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [viewingInvoice, setViewingInvoice] = useState(false);
  const [uploadingInvoice, setUploadingInvoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEdit);

  useEffect(() => {
    void fetchAccounts();
  }, [fetchAccounts, businessId]);

  useEffect(() => {
    if (businessId == null) {
      setLedgerAccounts([]);
      return;
    }
    let cancelled = false;
    LedgerService.listAccounts(businessId)
      .then((rows) => {
        if (!cancelled) setLedgerAccounts(rows);
      })
      .catch(() => {
        if (!cancelled) setLedgerAccounts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [businessId]);

  useEffect(() => {
    if (isEdit) return;
    const preselect = searchParams.get('account_id');
    if (preselect) setAccountId(preselect);
  }, [isEdit, searchParams]);

  useEffect(() => {
    if (!isEdit || expenseId == null) return;
    let cancelled = false;
    setLoading(true);
    void getExpense(expenseId)
      .then((row) => {
        if (cancelled) return;
        if (!row) {
          toast.error('Expense not found');
          navigate('/app/finance/expenses');
          return;
        }
        setCategory(row.category);
        setTaxCode(row.tax_code ?? 'out_of_scope');
        setAmount(String(row.amount));
        setDate(row.date);
        setPayee(row.payee ?? '');
        setMethod(row.payment_method ?? 'card');
        setReference(row.reference ?? '');
        setNotes(row.notes ?? '');
        setAccountId(row.account_id != null ? String(row.account_id) : '');
        setLedgerAccountId(row.ledger_account_id != null ? String(row.ledger_account_id) : '');
        setInvoicePath(row.invoice_path ?? null);
        setInvoiceFile(null);
        setRemoveInvoice(false);
        setInvoiceError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : 'Failed to load expense');
          navigate('/app/finance/expenses');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [expenseId, getExpense, isEdit, navigate]);

  function handleInvoiceFileChange(file: File | null) {
    setInvoiceError(null);
    if (file && file.size > MAX_INVOICE_BYTES) {
      setInvoiceError('Invoice file must be 25 MB or smaller.');
      setInvoiceFile(null);
      return;
    }
    setInvoiceFile(file);
    if (file) setRemoveInvoice(false);
  }

  async function handleViewInvoice() {
    if (!invoicePath || viewingInvoice) return;
    setViewingInvoice(true);
    setInvoiceError(null);
    try {
      const url = await StorageService.getFileDownloadUrl(invoicePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      setInvoiceError('Failed to open the attached invoice.');
    } finally {
      setViewingInvoice(false);
    }
  }

  const selectedAccount = accountId
    ? accounts.find((account) => String(account.id) === accountId) ?? null
    : null;
  const parsedAmountPreview = Number(amount);
  const accountOptions = [
    { value: '', label: 'None — not paying towards an account' },
    ...accounts
      .filter((account) => !account.isArchived || String(account.id) === accountId)
      .map((account) => ({
        value: String(account.id),
        label: `${account.name}${account.isArchived ? ' (archived)' : ''} — ${formatCurrency(account.balance, account.currency)}`,
      })),
  ];
  const expenseLedgerAccounts = ledgerAccounts
    .filter(
      (account) =>
        account.type === 'expense' &&
        (account.isActive || String(account.id) === ledgerAccountId),
    )
    .slice()
    .sort((a, b) => a.code.localeCompare(b.code));
  const ledgerAccountOptions = [
    { value: '', label: 'Operating expenses (default)' },
    ...expenseLedgerAccounts.map((account) => ({
      value: String(account.id),
      label: `${account.code} — ${account.name}${account.isActive ? '' : ' (inactive)'}`,
    })),
  ];
  const accountBalanceAfter =
    selectedAccount && Number.isFinite(parsedAmountPreview) && parsedAmountPreview > 0
      ? selectedAccount.balance - parsedAmountPreview
      : null;
  const accountOverpayment =
    selectedAccount && Number.isFinite(parsedAmountPreview) && parsedAmountPreview > 0
      ? parsedAmountPreview - selectedAccount.balance
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null) {
      toast.error('Select a business first');
      return;
    }
    const parsedAmount = Number(amount);
    if (selectedAccount && parsedAmount > selectedAccount.balance) {
      toast.error(
        `Payment exceeds ${selectedAccount.name} balance of ${formatCurrency(selectedAccount.balance, selectedAccount.currency)}`,
      );
      return;
    }
    const validation = expenseSchema.safeParse({
      business_id: businessId,
      date,
      amount: parsedAmount,
      category,
      tax_code: taxCode,
      payee: payee.trim() || undefined,
      payment_method: method,
      reference: reference.trim() || undefined,
      notes: notes.trim() || undefined,
      invoice_path: removeInvoice ? null : invoicePath,
      account_id: accountId ? Number(accountId) : null,
      ledger_account_id: ledgerAccountId ? Number(ledgerAccountId) : null,
    });
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message ?? 'Check the expense details');
      return;
    }

    setSaving(true);
    let nextInvoicePath: string | null = removeInvoice ? null : invoicePath;
    let uploadedInvoicePath: string | null = null;
    try {
      if (invoiceFile) {
        setUploadingInvoice(true);
        setInvoiceError(null);
        const uploaded = await StorageService.uploadExpenseInvoice(businessId, invoiceFile);
        uploadedInvoicePath = uploaded.filePath;
        nextInvoicePath = uploaded.filePath;
      }

      const payload = {
        business_id: businessId,
        date: validation.data.date,
        amount: validation.data.amount,
        currency: 'ZAR',
        category: validation.data.category,
        tax_code: validation.data.tax_code ?? taxCode,
        payee: validation.data.payee ?? null,
        payment_method: validation.data.payment_method,
        reference: validation.data.reference ?? null,
        notes: validation.data.notes ?? null,
        invoice_path: nextInvoicePath,
        account_id: validation.data.account_id ?? null,
        ledger_account_id: validation.data.ledger_account_id ?? null,
      };
      if (isEdit && expenseId != null) {
        await updateExpense(expenseId, payload);
        toast.success('Expense updated');
      } else {
        await createExpense(payload);
        toast.success('Expense recorded');
      }
      navigate('/app/finance/expenses');
    } catch (err) {
      if (uploadedInvoicePath) {
        void StorageService.delete(uploadedInvoicePath).catch(() => undefined);
      }
      const message = err instanceof Error ? err.message : 'Failed to save expense';
      if (invoiceFile && !uploadedInvoicePath) setInvoiceError(message);
      toast.error(message);
    } finally {
      setUploadingInvoice(false);
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500 dark:text-slate-400 py-6">Loading expense…</p>;
  }

  const attachedName = invoicePath ? fileNameFromPath(invoicePath) : null;

  return (
    <div className="space-y-3">
      <AppPageHeader
        title={isEdit ? 'Edit expense' : 'Record expense'}
        subtitle="Cash or card spend that already left the bank (petrol, parking, meals). No supplier."
        showBackButton
        onBackClick={() => navigate(-1)}
      />
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6 max-w-lg">
        <div className="grid gap-4">
          <AppLabeledSelectInput
            label="Category *"
            value={category}
            options={EXPENSE_CATEGORY_OPTIONS}
            onChange={(e) => {
              if (isCategory(e.target.value)) setCategory(e.target.value);
            }}
            required
          />
          <AppLabeledSelectInput
            label="VAT code"
            value={taxCode}
            options={TAX_CODE_OPTIONS}
            onChange={(e) => setTaxCode(e.target.value as TaxCode)}
          />
          <div className="space-y-1">
            <AppLabeledSelectInput
              label="Expense account (GL)"
              value={ledgerAccountId}
              options={ledgerAccountOptions}
              onChange={(e) => setLedgerAccountId(e.target.value)}
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Which expense account this posts to in the ledger and P&L. Leave as default unless
              you want it split out from Operating expenses.
            </p>
          </div>
          <div className="space-y-2">
            <AppLabeledSelectInput
              label="Pay towards account (optional)"
              value={accountId}
              options={accountOptions}
              onChange={(e) => setAccountId(e.target.value)}
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Selecting an account records this expense as a payment toward its outstanding balance.
              {accounts.length === 0 ? (
                <>
                  {' '}
                  <Link
                    to="/app/finance/expenses/accounts/new"
                    className="font-medium text-indigo-600 no-underline hover:text-indigo-500 dark:text-indigo-400"
                  >
                    Add an account
                  </Link>
                </>
              ) : null}
            </p>
            {selectedAccount && accountBalanceAfter != null ? (
              accountOverpayment > 0.004 ? (
                <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  Exceeds the account balance of{' '}
                  {formatCurrency(selectedAccount.balance, selectedAccount.currency)} by{' '}
                  {formatCurrency(accountOverpayment, selectedAccount.currency)}.
                </p>
              ) : (
                <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Balance after payment:{' '}
                  {formatCurrency(Math.max(0, accountBalanceAfter), selectedAccount.currency)}
                </p>
              )
            ) : null}
          </div>
          <AppInputLabeled
            label="Amount *"
            type="number"
            min={0.01}
            step={0.01}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
          <AppInputLabeled
            label="Date *"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
          <AppInputLabeled
            label="Payee"
            value={payee}
            onChange={(e) => setPayee(e.target.value)}
            placeholder="e.g. Engen N1"
          />
          <AppLabeledSelectInput
            label="Method"
            value={method}
            options={PAYMENT_METHODS}
            onChange={(e) => setMethod(e.target.value)}
          />
          <AppInputLabeled label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
          <AppLabeledAreaInput
            label="Notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Job site trip — full tank"
            rows={3}
          />
        </div>

        <section
          className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/50"
          aria-labelledby="expense-invoice-heading"
        >
          <div>
            <h2
              id="expense-invoice-heading"
              className="text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              Invoice for payment
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Upload the invoice or supporting document for this expense so it is ready when the
              payment is processed. PDF or image, max 25 MB.
            </p>
          </div>

          <input
            id="expense-invoice-upload"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.heif"
            disabled={saving || uploadingInvoice}
            onChange={(e) => handleInvoiceFileChange(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-slate-600 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-sm file:text-white hover:file:bg-indigo-500 disabled:opacity-50"
          />

          {invoiceFile ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>Selected: {invoiceFile.name} — uploads when you save.</span>
              <button
                type="button"
                onClick={() => handleInvoiceFileChange(null)}
                disabled={saving || uploadingInvoice}
                className="font-medium text-slate-500 underline hover:text-slate-700 disabled:opacity-50 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Clear selection
              </button>
            </div>
          ) : invoicePath && !removeInvoice ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>Attached: {attachedName}</span>
              <button
                type="button"
                onClick={() => void handleViewInvoice()}
                disabled={viewingInvoice || saving}
                className="font-medium text-indigo-600 underline hover:text-indigo-500 disabled:opacity-50 dark:text-indigo-400"
              >
                {viewingInvoice ? 'Opening…' : 'View invoice'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRemoveInvoice(true);
                  setInvoiceFile(null);
                }}
                disabled={saving || uploadingInvoice}
                className="font-medium text-red-600 underline hover:text-red-500 disabled:opacity-50 dark:text-red-400"
              >
                Remove
              </button>
            </div>
          ) : removeInvoice ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>The attached invoice will be removed when you save.</span>
              <button
                type="button"
                onClick={() => setRemoveInvoice(false)}
                disabled={saving || uploadingInvoice}
                className="font-medium text-indigo-600 underline hover:text-indigo-500 disabled:opacity-50 dark:text-indigo-400"
              >
                Undo remove
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-400 dark:text-slate-500">No invoice uploaded yet.</p>
          )}

          {invoiceError && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {invoiceError}
            </p>
          )}
        </section>

        <button
          type="submit"
          disabled={saving || uploadingInvoice}
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
        >
          {uploadingInvoice
            ? 'Uploading invoice…'
            : saving
              ? 'Saving…'
              : isEdit
                ? 'Save changes'
                : 'Save expense'}
        </button>
      </form>
    </div>
  );
}

export default ExpenseFormPage;

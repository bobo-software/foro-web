import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AppPageHeader } from '@/components/ComponentsIndex';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import AppLabeledAreaInput from '@/components/forms/AppLabledAreaInput';
import AppLabledAutocomplete from '@/components/forms/AppLabledAutocomplete';
import AppLabeledCheckbox from '@/components/forms/AppLabeledCheckbox';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { useSupplierStore } from '@/stores/data/SupplierStore';
import { useBillStore } from '@/stores/data/BillStore';
import { BillPaymentService, BillService } from '@/services/billService';
import LedgerService from '@/services/ledgerService';
import SupplierItemService from '@/services/supplierItemService';
import type { LedgerAccount } from '@/types/ledger';
import type { BillAccountLine } from '@/types/purchase';
import type { Supplier, SupplierItem, SupplierRecurrenceInterval } from '@/types/supplier';
import { formatCurrency } from '@/utils/currency';
import { PAYMENT_METHODS } from '@/types/payment';
import { TAX_CODE_OPTIONS, type TaxCode } from '@/types/taxCodes';
import { localDateISO } from '@/utils/localDateISO';
import {
  formatCalendarDate,
  isRecurrenceInterval,
  RECURRENCE_INTERVAL_OPTIONS,
  suggestNextExpectedPaymentDate,
} from '@/utils/recurrence';

const RECENT_PAYMENTS_LIMIT = 10;

interface RecentPayment {
  id: number;
  date: string;
  amount: number;
  currency?: string;
  method?: string;
  reference?: string;
  notes?: string;
  billNumber: string;
}

function methodLabel(value?: string): string | undefined {
  if (!value) return undefined;
  return PAYMENT_METHODS.find((m) => m.value === value)?.label ?? value;
}

export function RecordExpensePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const suppliers = useSupplierStore((s) => s.suppliers);
  const fetchSuppliers = useSupplierStore((s) => s.fetchSuppliers);
  const recordExpense = useBillStore((s) => s.recordExpense);

  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(localDateISO);
  const [taxCode, setTaxCode] = useState<TaxCode>('out_of_scope');
  const [method, setMethod] = useState('eft');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [repeats, setRepeats] = useState(false);
  const [interval, setInterval] = useState<SupplierRecurrenceInterval>('monthly');
  const [nextExpectedPaymentDate, setNextExpectedPaymentDate] = useState('');
  const [subscriptionItems, setSubscriptionItems] = useState<SupplierItem[]>([]);
  const [subscriptionItemsLoading, setSubscriptionItemsLoading] = useState(false);
  const [subscriptionItemId, setSubscriptionItemId] = useState('');
  const [nextItemDate, setNextItemDate] = useState('');
  const [ledgerAccounts, setLedgerAccounts] = useState<LedgerAccount[]>([]);
  const [ledgerAccountId, setLedgerAccountId] = useState('');
  const [splitMode, setSplitMode] = useState(false);
  const [splitLines, setSplitLines] = useState<
    Array<{ ledgerAccountId: string; amount: string; description: string }>
  >([]);
  const [saving, setSaving] = useState(false);
  const addAnotherRef = useRef(false);
  const [recentPayments, setRecentPayments] = useState<RecentPayment[]>([]);
  const [recentLoading, setRecentLoading] = useState(false);
  const [recentTick, setRecentTick] = useState(0);

  useEffect(() => {
    void fetchSuppliers();
  }, [fetchSuppliers]);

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

  const applySupplier = (supplier: Supplier | null, paymentDate = date) => {
    setSelectedSupplier(supplier);
    setLedgerAccountId('');
    setSplitMode(false);
    setSplitLines([]);
    setSubscriptionItemId('');
    setNextItemDate('');
    if (!supplier) {
      setRepeats(false);
      setInterval('monthly');
      setNextExpectedPaymentDate('');
      return;
    }
    const supplierInterval = isRecurrenceInterval(supplier.recurrence_interval)
      ? supplier.recurrence_interval
      : null;
    setRepeats(Boolean(supplierInterval));
    const nextInterval = supplierInterval ?? 'monthly';
    setInterval(nextInterval);
    if (supplier.expected_amount != null) {
      setAmount(String(supplier.expected_amount));
    }
    if (supplierInterval) {
      const from = supplier.next_expected_payment_date || paymentDate;
      setNextExpectedPaymentDate(suggestNextExpectedPaymentDate(from, nextInterval));
    } else {
      setNextExpectedPaymentDate('');
    }
  };

  useEffect(() => {
    const raw = searchParams.get('supplierId') ?? searchParams.get('supplier_id');
    const supplierId = Number(raw);
    if (!supplierId || selectedSupplier) return;
    const match = suppliers.find((s) => s.id === supplierId);
    if (match) applySupplier(match);
    // applySupplier is stateful; only react to the prefill query + loaded rows.
  }, [searchParams, suppliers, selectedSupplier]);

  // Payments hang off bills, so join this supplier's bills with the business's payments.
  const selectedSupplierId = selectedSupplier?.id;

  useEffect(() => {
    setSubscriptionItemId('');
    setNextItemDate('');
    if (selectedSupplierId == null) {
      setSubscriptionItems([]);
      return;
    }
    let cancelled = false;
    setSubscriptionItemsLoading(true);
    SupplierItemService.findAll({ where: { supplier_id: selectedSupplierId } })
      .then((rows) => {
        if (!cancelled) {
          setSubscriptionItems(rows.filter((item) => item.is_subscription));
        }
      })
      .catch(() => {
        if (!cancelled) setSubscriptionItems([]);
      })
      .finally(() => {
        if (!cancelled) setSubscriptionItemsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSupplierId]);

  const selectedSubscriptionItem =
    subscriptionItems.find((item) => String(item.id) === subscriptionItemId) ?? null;
  const subscriptionItemInterval: SupplierRecurrenceInterval = selectedSubscriptionItem
    ? isRecurrenceInterval(selectedSubscriptionItem.recurrence_interval)
      ? selectedSubscriptionItem.recurrence_interval
      : 'monthly'
    : 'monthly';

  const applySubscriptionItem = (value: string) => {
    setSubscriptionItemId(value);
    const item = subscriptionItems.find((row) => String(row.id) === value) ?? null;
    if (!item) {
      setNextItemDate('');
      return;
    }
    setAmount(String(item.cost_price));
    const itemInterval = isRecurrenceInterval(item.recurrence_interval)
      ? item.recurrence_interval
      : 'monthly';
    setNextItemDate(suggestNextExpectedPaymentDate(date, itemInterval));
  };

  useEffect(() => {
    const raw = searchParams.get('itemId') ?? searchParams.get('item_id');
    const itemId = Number(raw);
    if (!itemId || subscriptionItemId) return;
    const match = subscriptionItems.find((item) => item.id === itemId);
    if (match) applySubscriptionItem(String(match.id));
    // applySubscriptionItem is stateful; react only when items finish loading.
  }, [searchParams, subscriptionItems, subscriptionItemId]);

  useEffect(() => {
    if (selectedSupplierId == null || businessId == null) {
      setRecentPayments([]);
      return;
    }
    let cancelled = false;
    setRecentLoading(true);
    Promise.all([
      BillService.findAll({ where: { supplier_id: selectedSupplierId, business_id: businessId } }),
      BillPaymentService.findAll({ where: { business_id: businessId } }),
    ])
      .then(([supplierBills, payments]) => {
        if (cancelled) return;
        const billsById = new Map(supplierBills.map((b) => [b.id, b]));
        const rows: RecentPayment[] = [];
        for (const p of payments) {
          const bill = billsById.get(p.bill_id);
          if (!bill || p.id == null) continue;
          rows.push({
            id: p.id,
            date: p.date,
            amount: p.amount,
            currency: p.currency ?? bill.currency,
            method: p.payment_method,
            reference: p.reference,
            notes: bill.notes,
            billNumber: bill.bill_number,
          });
        }
        rows.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
        setRecentPayments(rows.slice(0, RECENT_PAYMENTS_LIMIT));
        const latestWithLedgerAccount = supplierBills
          .filter((bill) => bill.ledger_account_id != null)
          .slice()
          .sort(
            (a, b) =>
              (b.issue_date ?? '').localeCompare(a.issue_date ?? '') ||
              (b.id ?? 0) - (a.id ?? 0),
          )[0];
        if (latestWithLedgerAccount?.ledger_account_id != null) {
          setLedgerAccountId(String(latestWithLedgerAccount.ledger_account_id));
        }
      })
      .catch(() => {
        if (!cancelled) setRecentPayments([]);
      })
      .finally(() => {
        if (!cancelled) setRecentLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSupplierId, businessId, recentTick]);

  const importPayment = (payment: RecentPayment) => {
    setAmount(String(payment.amount));
    if (payment.method) setMethod(payment.method);
    setReference(payment.reference ?? '');
    setNotes(payment.notes ?? '');
    toast.success('Details copied from previous payment');
  };

  const handleIntervalChange = (value: string) => {
    if (!isRecurrenceInterval(value)) return;
    setInterval(value);
    const from = selectedSupplier?.next_expected_payment_date || date;
    setNextExpectedPaymentDate(suggestNextExpectedPaymentDate(from, value));
  };

  const handleRepeatsChange = (checked: boolean) => {
    setRepeats(checked);
    if (!checked) {
      setNextExpectedPaymentDate('');
      return;
    }
    const from = selectedSupplier?.next_expected_payment_date || date;
    setNextExpectedPaymentDate(suggestNextExpectedPaymentDate(from, interval));
  };

  const expenseLedgerAccounts = ledgerAccounts
    .filter(
      (account) =>
        account.type === 'expense' &&
        (account.isActive ||
          String(account.id) === ledgerAccountId ||
          splitLines.some((line) => line.ledgerAccountId === String(account.id))),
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
  const splitLedgerAccountOptions = expenseLedgerAccounts.map((account) => ({
    value: String(account.id),
    label: `${account.code} — ${account.name}${account.isActive ? '' : ' (inactive)'}`,
  }));
  const selectedItemPriceChanged =
    selectedSubscriptionItem != null &&
    Math.round((Number(amount) || 0) * 100) !==
      Math.round(selectedSubscriptionItem.cost_price * 100);
  const subscriptionItemOptions = [
    {
      value: '',
      label: subscriptionItemsLoading ? 'Loading items…' : 'One-off / not a subscription',
    },
    ...subscriptionItems.map((item) => ({
      value: String(item.id),
      label: `${item.name} — ${formatCurrency(item.cost_price, item.currency)}${
        item.next_expected_payment_date
          ? ` · next ${formatCalendarDate(item.next_expected_payment_date)}`
          : ''
      }`,
    })),
  ];
  const handlePaymentDateChange = (value: string) => {
    const previousSuggested = selectedSubscriptionItem
      ? suggestNextExpectedPaymentDate(date, subscriptionItemInterval)
      : '';
    setDate(value);
    if (selectedSubscriptionItem && (!nextItemDate || nextItemDate === previousSuggested)) {
      setNextItemDate(suggestNextExpectedPaymentDate(value, subscriptionItemInterval));
    }
  };
  const grossCents = Math.round((Number(amount) || 0) * 100);
  const netSubtotalCents =
    taxCode === 'standard' ? Math.round(grossCents / 1.15) : grossCents;
  const netSubtotal = netSubtotalCents / 100;
  const splitTotalCents = splitLines.reduce(
    (sum, line) => sum + Math.round((Number(line.amount) || 0) * 100),
    0,
  );
  const splitRemainingCents = netSubtotalCents - splitTotalCents;

  const startSplit = () => {
    setSplitMode(true);
    const firstAccount = ledgerAccountId || splitLedgerAccountOptions[0]?.value || '';
    const secondAccount =
      splitLedgerAccountOptions.find((option) => option.value !== firstAccount)?.value ?? '';
    setSplitLines([
      {
        ledgerAccountId: firstAccount,
        amount: netSubtotal > 0 ? netSubtotal.toFixed(2) : '',
        description: '',
      },
      { ledgerAccountId: secondAccount, amount: '', description: '' },
    ]);
  };

  const cancelSplit = () => {
    setSplitMode(false);
    setSplitLines([]);
  };

  const updateSplitLine = (
    index: number,
    patch: Partial<{ ledgerAccountId: string; amount: string; description: string }>,
  ) => {
    setSplitLines((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null) {
      toast.error('Select a business first');
      return;
    }
    if (selectedSupplier?.id == null) {
      toast.error('Choose a supplier');
      return;
    }
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error('Enter a payment amount');
      return;
    }
    if (selectedSubscriptionItem) {
      if (!nextItemDate) {
        toast.error('Set the next expected payment date');
        return;
      }
    } else if (subscriptionItems.length === 0 && repeats && !nextExpectedPaymentDate) {
      toast.error('Set the next expected payment date');
      return;
    }
    let billLines: BillAccountLine[] | undefined;
    if (splitMode) {
      if (splitLines.length < 2) {
        toast.error('Add at least two split lines');
        return;
      }
      for (const line of splitLines) {
        if (!line.ledgerAccountId) {
          toast.error('Choose an expense account on every split line');
          return;
        }
        if (!(Number(line.amount) > 0)) {
          toast.error('Enter an amount greater than 0 on every split line');
          return;
        }
      }
      if (splitTotalCents !== netSubtotalCents) {
        toast.error(
          `Split lines must add up to R${netSubtotal.toFixed(2)} excluding VAT (currently R${(splitTotalCents / 100).toFixed(2)})`,
        );
        return;
      }
      billLines = splitLines.map((line) => ({
        ledger_account_id: Number(line.ledgerAccountId),
        amount: Number(line.amount),
        ...(line.description.trim() ? { description: line.description.trim() } : {}),
      }));
    }
    setSaving(true);
    try {
      await recordExpense({
        business_id: businessId,
        supplier_id: selectedSupplier.id,
        ...(selectedSubscriptionItem?.id != null
          ? {
              supplier_item_id: selectedSubscriptionItem.id,
              next_expected_payment_date: nextItemDate,
              recurrence_interval: null,
            }
          : subscriptionItems.length > 0
            ? {
                recurrence_interval: null,
                next_expected_payment_date: null,
              }
            : {
                recurrence_interval: repeats ? interval : null,
                next_expected_payment_date: repeats ? nextExpectedPaymentDate : null,
              }),
        amount: value,
        date,
        currency: selectedSupplier.currency ?? 'ZAR',
        tax_code: taxCode,
        payment_method: method,
        reference: reference.trim() || undefined,
        notes: notes.trim() || undefined,
        ...(splitMode
          ? { lines: billLines }
          : { ledger_account_id: ledgerAccountId ? Number(ledgerAccountId) : null }),
      });
      toast.success('Supplier bill recorded');
      if (!addAnotherRef.current) {
        navigate('/app/finance/expenses');
        return;
      }
      // Keep supplier, date, method and reference; reset the rest from the (now updated) supplier.
      const updated = useSupplierStore.getState().suppliers.find((s) => s.id === selectedSupplier.id) ?? selectedSupplier;
      setAmount('');
      setNotes('');
      applySupplier(updated);
      setRecentTick((t) => t + 1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record supplier bill');
    } finally {
      setSaving(false);
      addAnotherRef.current = false;
    }
  };

  return (
    <div className="space-y-3">
      <AppPageHeader
        title="Record supplier bill"
        subtitle="Records a paid supplier bill for money that already left the bank (hosting, SaaS, fees). No purchase order."
        showBackButton
        onBackClick={() => navigate(-1)}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,32rem)_minmax(0,24rem)] lg:justify-between lg:gap-12">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6">
          <div className="grid gap-4">
            <AppLabledAutocomplete
              label="Supplier *"
              options={suppliers}
              value={selectedSupplier?.id != null ? String(selectedSupplier.id) : ''}
              displayValue={selectedSupplier?.name ?? ''}
              accessor="name"
              valueAccessor="id"
              onSelect={(supplier) => applySupplier(supplier as Supplier)}
              onClear={() => applySupplier(null)}
              required
              placeholder="Search supplier…"
            />
            {selectedSupplier && subscriptionItems.length > 0 && (
              <div className="space-y-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <AppLabeledSelectInput
                  label="Subscription item"
                  value={subscriptionItemId}
                  options={subscriptionItemOptions}
                  onChange={(e) => applySubscriptionItem(e.target.value)}
                />
                {selectedSubscriptionItem && (
                  <>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Repeats{' '}
                      {RECURRENCE_INTERVAL_OPTIONS.find(
                        (option) => option.value === subscriptionItemInterval,
                      )?.label?.toLowerCase() ?? subscriptionItemInterval}
                      . Selecting an item ties this bill to the item and advances its next date.
                    </p>
                    <AppInputLabeled
                      label="Next expected payment *"
                      type="date"
                      value={nextItemDate}
                      onChange={(e) => setNextItemDate(e.target.value)}
                      required
                    />
                  </>
                )}
              </div>
            )}
            <AppInputLabeled
              label="Amount *"
              type="number"
              min={0.01}
              step={0.01}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
            {selectedItemPriceChanged && selectedSubscriptionItem && (
              <p className="-mt-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                Price change: {formatCurrency(selectedSubscriptionItem.cost_price, selectedSubscriptionItem.currency)}{' '}
                → {formatCurrency(Number(amount) || 0, selectedSubscriptionItem.currency)} — saving
                updates this item&apos;s cost.
              </p>
            )}
            <AppInputLabeled
              label="Payment date *"
              type="date"
              value={date}
              onChange={(e) => handlePaymentDateChange(e.target.value)}
              required
            />
            <p className="-mt-2 text-xs text-slate-500 dark:text-slate-400">
              When the money left the bank. Next expected payment is the following due date.
            </p>
            <AppLabeledSelectInput
              label="VAT code"
              value={taxCode}
              options={TAX_CODE_OPTIONS}
              onChange={(e) => setTaxCode(e.target.value as TaxCode)}
            />
            {taxCode === 'standard' && (
              <p className="-mt-2 text-xs text-slate-500 dark:text-slate-400">
                Standard treats the amount as VAT-inclusive and splits out 15% input VAT on the bill.
              </p>
            )}
            {!splitMode ? (
              <div className="space-y-1">
                <AppLabeledSelectInput
                  label="Expense account (GL)"
                  value={ledgerAccountId}
                  options={ledgerAccountOptions}
                  onChange={(e) => setLedgerAccountId(e.target.value)}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Which account this posts to in the ledger and P&L. Defaults to Operating
                    expenses.
                  </p>
                  <button
                    type="button"
                    onClick={startSplit}
                    disabled={expenseLedgerAccounts.length < 2}
                    className="text-xs font-medium text-indigo-600 underline disabled:opacity-50 dark:text-indigo-400"
                  >
                    Split across accounts
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Split across expense accounts
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Amounts exclude VAT. Subtotal excluding VAT:{' '}
                      {formatCurrency(netSubtotal, selectedSupplier?.currency ?? 'ZAR')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={cancelSplit}
                    className="text-xs font-medium text-slate-500 underline hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    Use one account
                  </button>
                </div>
                {splitLines.map((line, index) => (
                  <div key={index} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_auto]">
                    <select
                      aria-label={`Split line ${index + 1} expense account`}
                      value={line.ledgerAccountId}
                      onChange={(e) =>
                        updateSplitLine(index, { ledgerAccountId: e.target.value })
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="">Choose account…</option>
                      {splitLedgerAccountOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <input
                      aria-label={`Split line ${index + 1} amount excluding VAT`}
                      type="number"
                      min={0.01}
                      step={0.01}
                      placeholder="Amount (excl VAT)"
                      value={line.amount}
                      onChange={(e) => updateSplitLine(index, { amount: e.target.value })}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 tabular-nums dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={splitLines.length <= 2}
                      onClick={() => setSplitLines((rows) => rows.filter((_, i) => i !== index))}
                      className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 disabled:opacity-40 dark:border-slate-600 dark:text-slate-300"
                    >
                      Remove
                    </button>
                    <input
                      aria-label={`Split line ${index + 1} description`}
                      type="text"
                      placeholder="Description (optional)"
                      value={line.description}
                      onChange={(e) => updateSplitLine(index, { description: e.target.value })}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 sm:col-span-3 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                ))}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p
                    className={`text-xs font-medium ${
                      splitRemainingCents === 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {splitRemainingCents === 0
                      ? 'Fully allocated'
                      : splitRemainingCents > 0
                        ? `Remaining: ${formatCurrency(splitRemainingCents / 100, selectedSupplier?.currency ?? 'ZAR')}`
                        : `Over by ${formatCurrency(-splitRemainingCents / 100, selectedSupplier?.currency ?? 'ZAR')}`}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSplitLines((rows) => [
                        ...rows,
                        { ledgerAccountId: '', amount: '', description: '' },
                      ])
                    }
                    className="text-xs font-medium text-indigo-600 underline dark:text-indigo-400"
                  >
                    Add line
                  </button>
                </div>
              </div>
            )}
            <AppLabeledSelectInput
              label="Method"
              value={method}
              options={PAYMENT_METHODS.map((m) => ({ value: m.value, label: m.label }))}
              onChange={(e) => setMethod(e.target.value)}
            />
            <AppInputLabeled label="Reference" value={reference} onChange={(e) => setReference(e.target.value)} />
            <AppLabeledAreaInput
              label="Notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. September VPS — VAT inclusive"
              rows={3}
            />
            {subscriptionItems.length === 0 && (
              <>
                <AppLabeledCheckbox
                  label="This bill repeats"
                  checked={repeats}
                  onChange={handleRepeatsChange}
                  helperText="Show this supplier as due on the next expected payment date. Record the supplier bill when the money actually leaves the bank."
                />
                {repeats && (
                  <>
                    <AppLabeledSelectInput
                      label="Repeats *"
                      value={interval}
                      options={RECURRENCE_INTERVAL_OPTIONS}
                      onChange={(e) => handleIntervalChange(e.target.value)}
                      required
                    />
                    <AppInputLabeled
                      label="Next expected payment *"
                      type="date"
                      value={nextExpectedPaymentDate}
                      onChange={(e) => setNextExpectedPaymentDate(e.target.value)}
                      required
                    />
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              onClick={() => {
                addAnotherRef.current = false;
              }}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save supplier bill'}
            </button>
            <button
              type="submit"
              disabled={saving}
              onClick={() => {
                addAnotherRef.current = true;
              }}
              className="rounded-md border border-indigo-600 px-3 py-1.5 text-sm text-indigo-600 dark:border-indigo-400 dark:text-indigo-400 disabled:opacity-50"
            >
              Save and add another
            </button>
          </div>
        </form>

        {/* On lg the grid cell stretches to the form's height; the card fills it and the list scrolls. */}
        <div className="relative">
          <section className="flex max-h-96 flex-col rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm lg:absolute lg:inset-0 lg:max-h-none">
            <header className="shrink-0 border-b border-slate-200 dark:border-slate-700 px-4 py-2.5">
              <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {selectedSupplier ? `Recent payments to ${selectedSupplier.name}` : 'Recent payments'}
              </h2>
            </header>
            {!selectedSupplier ? (
              <p className="px-4 py-6 text-xs text-slate-500 dark:text-slate-400">Choose a supplier to see their recent payments.</p>
            ) : recentLoading ? (
              <p className="px-4 py-6 text-xs text-slate-500 dark:text-slate-400">Loading…</p>
            ) : recentPayments.length === 0 ? (
              <p className="px-4 py-6 text-xs text-slate-500 dark:text-slate-400">No payments recorded for this supplier yet.</p>
            ) : (
              <ul className="min-h-0 flex-1 divide-y divide-slate-200 overflow-y-auto dark:divide-slate-700">
                {recentPayments.map((payment) => (
                  <li key={payment.id} className="flex items-start justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-baseline gap-2 text-sm">
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {formatCurrency(payment.amount, payment.currency)}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">{formatCalendarDate(payment.date)}</span>
                      </div>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {[methodLabel(payment.method), payment.reference, payment.billNumber].filter(Boolean).join(' · ')}
                      </p>
                      {payment.notes && (
                        <p className="truncate text-xs text-slate-400 dark:text-slate-500">{payment.notes}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => importPayment(payment)}
                      className="shrink-0 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Import details
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default RecordExpensePage;

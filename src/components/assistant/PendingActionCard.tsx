import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import {
  LuCheck,
  LuCircleAlert,
  LuFileText,
  LuPlus,
  LuTrash2,
  LuX,
} from 'react-icons/lu';
import AssistantService from '../../services/assistantService';
import { useAssistantStore } from '../../stores/data/AssistantStore';
import type {
  AssistantAction,
  AssistantAttachmentMeta,
} from '../../types/assistant';
import { EXPENSE_CATEGORY_OPTIONS, type ExpenseCategory } from '../../types/expense';
import { PAYMENT_METHODS } from '../../types/payment';
import {
  actionKindLabel,
  actionLinkLabel,
  asIsoDateInput,
  asNumber,
  asString,
  computePreviewLineTotal,
  computePreviewTotals,
  deriveActionLink,
  errorMessageFrom,
  extractionConfidenceInfo,
  formatMoney,
  round2,
} from './assistantFormatters';

const inputCls =
  'w-full rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400 disabled:opacity-60';
const labelTextCls = 'text-[11px] font-medium text-slate-500 dark:text-slate-400';

function attachmentIdFor(action: AssistantAction): number | null {
  const raw = action.kind === 'expense' ? action.payload.receiptAttachmentId : action.payload.attachmentId;
  const value = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function carriedDocFields(payload: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (payload.projectId != null) out.projectId = payload.projectId;
  for (const key of [
    'currency',
    'orderNumber',
    'terms',
    'deliveryAddress',
    'deliveryConditions',
  ]) {
    if (asString(payload[key])) out[key] = asString(payload[key]);
  }
  if (payload.attachmentId != null) out.attachmentId = payload.attachmentId;
  return out;
}

function FormActions({
  confirmLabel,
  busy,
  cancelling,
  onConfirm,
  onCancel,
}: {
  confirmLabel: string;
  busy: boolean;
  cancelling: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        disabled={busy || cancelling}
        className="rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
      >
        {cancelling ? 'Cancelling…' : 'Cancel'}
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={busy || cancelling}
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        <LuCheck className="h-3.5 w-3.5" />
        {busy ? 'Saving…' : confirmLabel}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Invoice / quotation draft form
// ---------------------------------------------------------------------------

interface EditableLine {
  key: string;
  itemId?: number;
  description: string;
  quantity: string;
  unitPrice: string;
  discountPercent: string;
  unitType?: 'qty' | 'hrs';
}

interface DocFormState {
  issueDate: string;
  secondDate: string;
  taxRate: string;
  discountPercent: string;
  notes: string;
  lines: EditableLine[];
}

function initDocState(payload: Record<string, unknown>, isQuotation: boolean): DocFormState {
  const rawLines = Array.isArray(payload.lines) ? payload.lines : [];
  const lines: EditableLine[] = rawLines.map((raw, index) => {
    const line = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    return {
      key: `line-${index}-${Date.now()}`,
      itemId: line.itemId == null ? undefined : Number(line.itemId),
      description: asString(line.description),
      quantity: asString(line.quantity, '1'),
      unitPrice: asString(line.unitPrice, '0'),
      discountPercent: asString(line.discountPercent, '0'),
      unitType: line.unitType === 'hrs' ? 'hrs' : 'qty',
    };
  });
  if (lines.length === 0) {
    lines.push({
      key: `line-0-${Date.now()}`,
      description: '',
      quantity: '1',
      unitPrice: '0',
      discountPercent: '0',
      unitType: 'qty',
    });
  }
  return {
    issueDate: asIsoDateInput(payload.issueDate),
    secondDate: asIsoDateInput(isQuotation ? payload.validUntil : payload.dueDate),
    taxRate: asString(payload.taxRate, '0'),
    discountPercent: asString(payload.discountPercent, '0'),
    notes: asString(payload.notes),
    lines,
  };
}

function DocDraftForm({
  action,
  busy,
  cancelling,
  onSubmit,
  onCancel,
}: {
  action: AssistantAction;
  busy: boolean;
  cancelling: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const isQuotation = action.kind === 'quotation_draft' || action.kind === 'quotation_update';
  const isUpdate = action.kind === 'invoice_update' || action.kind === 'quotation_update';
  const payload = action.payload;
  const [state, setState] = useState<DocFormState>(() => initDocState(payload, isQuotation));

  const numericLines = state.lines.map((line) => ({
    quantity: Math.max(1, Math.round(asNumber(line.quantity, 1))),
    unitPrice: Math.max(0, asNumber(line.unitPrice, 0)),
    discountPercent: Math.min(100, Math.max(0, asNumber(line.discountPercent, 0))),
  }));
  const taxRateNum = Math.min(100, Math.max(0, asNumber(state.taxRate, 0)));
  const discountNum = Math.min(100, Math.max(0, asNumber(state.discountPercent, 0)));
  const totals = computePreviewTotals(numericLines, taxRateNum, discountNum);
  const currency = asString(payload.currency, 'ZAR');
  const numberPreview = isQuotation
    ? asString(payload.quotationNumberPreview)
    : asString(payload.invoiceNumberPreview);

  const updateLine = (index: number, field: keyof EditableLine, value: string) => {
    setState((prev) => ({
      ...prev,
      lines: prev.lines.map((line, i) => (i === index ? { ...line, [field]: value } : line)),
    }));
  };

  const addLine = () => {
    setState((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        {
          key: `line-${prev.lines.length}-${Date.now()}`,
          description: '',
          quantity: '1',
          unitPrice: '0',
          discountPercent: '0',
          unitType: 'qty',
        },
      ],
    }));
  };

  const removeLine = (index: number) => {
    setState((prev) => ({
      ...prev,
      lines: prev.lines.filter((_, i) => i !== index),
    }));
  };

  const handleConfirm = () => {
    const confirmLines = state.lines.map((line, index) => ({
      ...(line.itemId != null ? { itemId: line.itemId } : {}),
      description: line.description.trim() || 'Item',
      quantity: numericLines[index].quantity,
      unitPrice: numericLines[index].unitPrice,
      ...(numericLines[index].discountPercent > 0
        ? { discountPercent: numericLines[index].discountPercent }
        : {}),
      ...(line.unitType ? { unitType: line.unitType } : {}),
    }));
    const body: Record<string, unknown> = {
      ...carriedDocFields(payload),
      ...(action.kind === 'invoice_update' ? { invoiceId: payload.invoiceId } : {}),
      ...(action.kind === 'quotation_update' ? { quotationId: payload.quotationId } : {}),
      ...(action.kind === 'credit_note' && payload.creditedInvoiceId != null
        ? { creditedInvoiceId: payload.creditedInvoiceId }
        : {}),
      companyId: payload.companyId,
      issueDate: state.issueDate,
      ...(isQuotation ? { validUntil: state.secondDate } : { dueDate: state.secondDate }),
      lines: confirmLines,
      taxRate: taxRateNum,
      discountPercent: discountNum,
      notes: state.notes,
    };
    onSubmit(body);
  };

  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
          {asString(payload.companyName, 'Client')}
        </p>
        {numberPreview && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            No. {numberPreview}
            {isUpdate ? ' (unchanged)' : ' (assigned on confirm)'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Issue date</span>
          <input
            type="date"
            className={inputCls}
            value={state.issueDate}
            onChange={(e) => setState((prev) => ({ ...prev, issueDate: e.target.value }))}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>{isQuotation ? 'Valid until' : 'Due date'}</span>
          <input
            type="date"
            className={inputCls}
            value={state.secondDate}
            onChange={(e) => setState((prev) => ({ ...prev, secondDate: e.target.value }))}
            disabled={busy}
          />
        </label>
      </div>

      <div className="space-y-2">
        <span className={labelTextCls}>Line items</span>
        {state.lines.map((line, index) => {
          const lineTotal = computePreviewLineTotal({
            quantity: numericLines[index].quantity,
            unitPrice: numericLines[index].unitPrice,
            discountPercent: numericLines[index].discountPercent,
          });
          return (
            <div
              key={line.key}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40 p-2 space-y-1.5"
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  className={inputCls}
                  value={line.description}
                  onChange={(e) => updateLine(index, 'description', e.target.value)}
                  placeholder="Description"
                  disabled={busy}
                />
                <button
                  type="button"
                  onClick={() => removeLine(index)}
                  disabled={busy || state.lines.length <= 1}
                  title="Remove line"
                  className="shrink-0 rounded-md p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <LuTrash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-[1fr_1.3fr_1fr_auto] items-end gap-1.5">
                <label className="flex flex-col gap-0.5">
                  <span className={labelTextCls}>Qty</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    className={inputCls}
                    value={line.quantity}
                    onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                    disabled={busy}
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className={labelTextCls}>Unit price</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={inputCls}
                    value={line.unitPrice}
                    onChange={(e) => updateLine(index, 'unitPrice', e.target.value)}
                    disabled={busy}
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className={labelTextCls}>Disc %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.01"
                    className={inputCls}
                    value={line.discountPercent}
                    onChange={(e) => updateLine(index, 'discountPercent', e.target.value)}
                    disabled={busy}
                  />
                </label>
                <span className="pb-1.5 text-right text-[11px] font-medium tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {formatMoney(lineTotal, currency)}
                </span>
              </div>
            </div>
          );
        })}
        <button
          type="button"
          onClick={addLine}
          disabled={busy}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 disabled:opacity-50"
        >
          <LuPlus className="h-3.5 w-3.5" /> Add line
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>VAT %</span>
          <input
            type="number"
            min={0}
            max={100}
            step="0.01"
            className={inputCls}
            value={state.taxRate}
            onChange={(e) => setState((prev) => ({ ...prev, taxRate: e.target.value }))}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Discount %</span>
          <input
            type="number"
            min={0}
            max={100}
            step="0.01"
            className={inputCls}
            value={state.discountPercent}
            onChange={(e) => setState((prev) => ({ ...prev, discountPercent: e.target.value }))}
            disabled={busy}
          />
        </label>
      </div>

      <label className="flex flex-col gap-1">
        <span className={labelTextCls}>Notes (optional)</span>
        <textarea
          rows={2}
          className={inputCls}
          value={state.notes}
          onChange={(e) => setState((prev) => ({ ...prev, notes: e.target.value }))}
          disabled={busy}
        />
      </label>

      <div className="rounded-lg bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 p-2 space-y-1 text-[11px]">
        <div className="flex justify-between text-slate-500 dark:text-slate-400">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatMoney(totals.subtotal, currency)}</span>
        </div>
        {totals.discountAmount > 0 && (
          <div className="flex justify-between text-slate-500 dark:text-slate-400">
            <span>Discount ({discountNum}%)</span>
            <span className="tabular-nums">-{formatMoney(totals.discountAmount, currency)}</span>
          </div>
        )}
        <div className="flex justify-between text-slate-500 dark:text-slate-400">
          <span>VAT ({taxRateNum}%)</span>
          <span className="tabular-nums">{formatMoney(totals.taxAmount, currency)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1 text-slate-900 dark:text-slate-100 font-semibold text-xs">
          <span>Total</span>
          <span className="tabular-nums">{formatMoney(totals.total, currency)}</span>
        </div>
      </div>

      <FormActions
        confirmLabel={
          action.kind === 'quotation_update'
            ? 'Confirm & update quotation'
            : action.kind === 'invoice_update'
              ? 'Confirm & update invoice'
              : action.kind === 'credit_note'
                ? 'Confirm & create credit note'
                : isQuotation
                  ? 'Confirm & create quotation'
                  : 'Confirm & create invoice'
        }
        busy={busy}
        cancelling={cancelling}
        onConfirm={handleConfirm}
        onCancel={onCancel}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Expense form
// ---------------------------------------------------------------------------

function ExpenseForm({
  action,
  busy,
  cancelling,
  onSubmit,
  onCancel,
}: {
  action: AssistantAction;
  busy: boolean;
  cancelling: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const payload = action.payload;
  const [state, setState] = useState(() => ({
    date: asIsoDateInput(payload.date),
    amount: asString(payload.amount, '0'),
    category: (asString(payload.category, 'other') as ExpenseCategory) || 'other',
    payee: asString(payload.payee),
    paymentMethod: asString(payload.paymentMethod, 'card'),
    reference: asString(payload.reference),
    notes: asString(payload.notes),
  }));
  const currency = asString(payload.currency, 'ZAR');

  const handleConfirm = () => {
    onSubmit({
      date: state.date,
      amount: Math.max(0, asNumber(state.amount, 0)),
      category: state.category,
      payee: state.payee,
      paymentMethod: state.paymentMethod,
      reference: state.reference,
      notes: state.notes,
      currency,
      ...(payload.accountId != null ? { accountId: payload.accountId } : {}),
      ...(payload.receiptAttachmentId != null
        ? { receiptAttachmentId: payload.receiptAttachmentId }
        : {}),
    });
  };

  return (
    <div className="mt-3 space-y-2.5">
      {asString(payload.accountName) ? (
        <p className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-900/20 px-2.5 py-1.5 text-[11px] text-indigo-700 dark:text-indigo-300">
          Pays towards account: <strong>{asString(payload.accountName)}</strong> — its balance and
          payment history will update.
        </p>
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Date</span>
          <input
            type="date"
            className={inputCls}
            value={state.date}
            onChange={(e) => setState((prev) => ({ ...prev, date: e.target.value }))}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Amount ({currency})</span>
          <input
            type="number"
            min={0}
            step="0.01"
            className={inputCls}
            value={state.amount}
            onChange={(e) => setState((prev) => ({ ...prev, amount: e.target.value }))}
            disabled={busy}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Category</span>
          <select
            className={inputCls}
            value={state.category}
            onChange={(e) =>
              setState((prev) => ({ ...prev, category: e.target.value as ExpenseCategory }))
            }
            disabled={busy}
          >
            {EXPENSE_CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Payment method</span>
          <select
            className={inputCls}
            value={state.paymentMethod}
            onChange={(e) => setState((prev) => ({ ...prev, paymentMethod: e.target.value }))}
            disabled={busy}
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method.value} value={method.value}>
                {method.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Payee</span>
          <input
            type="text"
            className={inputCls}
            value={state.payee}
            onChange={(e) => setState((prev) => ({ ...prev, payee: e.target.value }))}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Reference</span>
          <input
            type="text"
            className={inputCls}
            value={state.reference}
            onChange={(e) => setState((prev) => ({ ...prev, reference: e.target.value }))}
            disabled={busy}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={labelTextCls}>Notes (optional)</span>
        <textarea
          rows={2}
          className={inputCls}
          value={state.notes}
          onChange={(e) => setState((prev) => ({ ...prev, notes: e.target.value }))}
          disabled={busy}
        />
      </label>
      <div className="flex justify-between rounded-lg bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
        <span>Total expense</span>
        <span className="tabular-nums">{formatMoney(Math.max(0, asNumber(state.amount, 0)), currency)}</span>
      </div>
      <FormActions
        confirmLabel="Confirm & record expense"
        busy={busy}
        cancelling={cancelling}
        onConfirm={handleConfirm}
        onCancel={onCancel}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Supplier bill form
// ---------------------------------------------------------------------------

function BillForm({
  action,
  busy,
  cancelling,
  onSubmit,
  onCancel,
}: {
  action: AssistantAction;
  busy: boolean;
  cancelling: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const payload = action.payload;
  const [state, setState] = useState(() => ({
    billNumber: asString(payload.billNumber),
    issueDate: asIsoDateInput(payload.issueDate),
    dueDate: payload.dueDate ? asIsoDateInput(payload.dueDate) : '',
    subtotal: asString(payload.subtotal, '0'),
    taxRate: asString(payload.taxRate, '0'),
    notes: asString(payload.notes),
  }));
  const currency = asString(payload.currency, 'ZAR');
  const subtotalNum = Math.max(0, asNumber(state.subtotal, 0));
  const taxRateNum = Math.min(100, Math.max(0, asNumber(state.taxRate, 0)));
  const taxAmount = round2(subtotalNum * (taxRateNum / 100));
  const total = round2(subtotalNum + taxAmount);

  const handleConfirm = () => {
    onSubmit({
      supplierId: payload.supplierId,
      ...(state.billNumber.trim() ? { billNumber: state.billNumber.trim() } : {}),
      issueDate: state.issueDate,
      ...(state.dueDate ? { dueDate: state.dueDate } : {}),
      subtotal: subtotalNum,
      taxRate: taxRateNum,
      notes: state.notes,
      currency,
      ...(payload.attachmentId != null ? { attachmentId: payload.attachmentId } : {}),
    });
  };

  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
          {asString(payload.supplierName, 'Supplier')}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Bill number</span>
          <input
            type="text"
            className={inputCls}
            value={state.billNumber}
            placeholder={`Auto (${asString(payload.billNumberPreview, 'next')})`}
            onChange={(e) => setState((prev) => ({ ...prev, billNumber: e.target.value }))}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Issue date</span>
          <input
            type="date"
            className={inputCls}
            value={state.issueDate}
            onChange={(e) => setState((prev) => ({ ...prev, issueDate: e.target.value }))}
            disabled={busy}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Due date (optional)</span>
          <input
            type="date"
            className={inputCls}
            value={state.dueDate}
            onChange={(e) => setState((prev) => ({ ...prev, dueDate: e.target.value }))}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Subtotal excl. VAT ({currency})</span>
          <input
            type="number"
            min={0}
            step="0.01"
            className={inputCls}
            value={state.subtotal}
            onChange={(e) => setState((prev) => ({ ...prev, subtotal: e.target.value }))}
            disabled={busy}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={labelTextCls}>VAT %</span>
        <input
          type="number"
          min={0}
          max={100}
          step="0.01"
          className={inputCls}
          value={state.taxRate}
          onChange={(e) => setState((prev) => ({ ...prev, taxRate: e.target.value }))}
          disabled={busy}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={labelTextCls}>Notes (optional)</span>
        <textarea
          rows={2}
          className={inputCls}
          value={state.notes}
          onChange={(e) => setState((prev) => ({ ...prev, notes: e.target.value }))}
          disabled={busy}
        />
      </label>
      <div className="rounded-lg bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 p-2 space-y-1 text-[11px]">
        <div className="flex justify-between text-slate-500 dark:text-slate-400">
          <span>VAT ({taxRateNum}%)</span>
          <span className="tabular-nums">{formatMoney(taxAmount, currency)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1 text-slate-900 dark:text-slate-100 font-semibold text-xs">
          <span>Total</span>
          <span className="tabular-nums">{formatMoney(total, currency)}</span>
        </div>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Supplier bills are created as unpaid (open) bills.
      </p>
      <FormActions
        confirmLabel="Confirm & record bill"
        busy={busy}
        cancelling={cancelling}
        onConfirm={handleConfirm}
        onCancel={onCancel}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Purchase order form
// ---------------------------------------------------------------------------

interface EditablePoLine {
  key: string;
  itemId?: number;
  description: string;
  quantity: string;
  unitCost: string;
  discountPercent: string;
  unitType?: 'qty' | 'hrs';
}

function PurchaseOrderForm({
  action,
  busy,
  cancelling,
  onSubmit,
  onCancel,
}: {
  action: AssistantAction;
  busy: boolean;
  cancelling: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const payload = action.payload;
  const currency = asString(payload.currency, 'ZAR');
  const rawLines = Array.isArray(payload.lines) ? payload.lines : [];
  const [issueDate, setIssueDate] = useState(() => asIsoDateInput(payload.issueDate));
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(() =>
    payload.expectedDeliveryDate ? asIsoDateInput(payload.expectedDeliveryDate) : '',
  );
  const [quoteReference, setQuoteReference] = useState(() => asString(payload.quoteReference));
  const [taxRate, setTaxRate] = useState(() => asString(payload.taxRate, '0'));
  const [discountPercent, setDiscountPercent] = useState(() => asString(payload.discountPercent, '0'));
  const [notes, setNotes] = useState(() => asString(payload.notes));
  const [lines, setLines] = useState<EditablePoLine[]>(() =>
    rawLines.map((raw, index) => {
      const line = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      return {
        key: `po-line-${index}-${Date.now()}`,
        itemId: line.itemId == null ? undefined : Number(line.itemId),
        description: asString(line.description),
        quantity: asString(line.quantity, '1'),
        unitCost: asString(line.unitCost, '0'),
        discountPercent: asString(line.discountPercent, '0'),
        unitType: line.unitType === 'hrs' ? 'hrs' : 'qty',
      };
    }),
  );

  const numericLines = lines.map((line) => ({
    quantity: Math.max(1, Math.round(asNumber(line.quantity, 1))),
    unitPrice: Math.max(0, asNumber(line.unitCost, 0)),
    discountPercent: Math.min(100, Math.max(0, asNumber(line.discountPercent, 0))),
  }));
  const taxRateNum = Math.min(100, Math.max(0, asNumber(taxRate, 0)));
  const discountNum = Math.min(100, Math.max(0, asNumber(discountPercent, 0)));
  const totals = computePreviewTotals(numericLines, taxRateNum, discountNum);

  const updateLine = (index: number, field: keyof EditablePoLine, value: string) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, [field]: value } : line)));
  };

  const handleConfirm = () => {
    onSubmit({
      supplierId: payload.supplierId,
      ...(payload.projectId != null ? { projectId: payload.projectId } : {}),
      issueDate,
      ...(expectedDeliveryDate ? { expectedDeliveryDate } : {}),
      ...(quoteReference.trim() ? { quoteReference: quoteReference.trim() } : {}),
      lines: lines.map((line, index) => ({
        ...(line.itemId != null ? { itemId: line.itemId } : {}),
        description: line.description.trim() || 'Item',
        quantity: numericLines[index].quantity,
        unitCost: numericLines[index].unitPrice,
        ...(numericLines[index].discountPercent > 0
          ? { discountPercent: numericLines[index].discountPercent }
          : {}),
        ...(line.unitType ? { unitType: line.unitType } : {}),
      })),
      taxRate: taxRateNum,
      discountPercent: discountNum,
      notes,
      currency,
    });
  };

  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
          {asString(payload.supplierName, 'Supplier')}
        </p>
        {asString(payload.poNumberPreview) && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            No. {asString(payload.poNumberPreview)} (assigned on confirm)
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Issue date</span>
          <input
            type="date"
            className={inputCls}
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Expected delivery (optional)</span>
          <input
            type="date"
            className={inputCls}
            value={expectedDeliveryDate}
            onChange={(e) => setExpectedDeliveryDate(e.target.value)}
            disabled={busy}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={labelTextCls}>Quote reference (optional)</span>
        <input
          type="text"
          className={inputCls}
          value={quoteReference}
          onChange={(e) => setQuoteReference(e.target.value)}
          disabled={busy}
        />
      </label>
      <div className="space-y-2">
        <span className={labelTextCls}>Line items</span>
        {lines.map((line, index) => (
          <div
            key={line.key}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40 p-2 space-y-1.5"
          >
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                className={inputCls}
                value={line.description}
                onChange={(e) => updateLine(index, 'description', e.target.value)}
                placeholder="Description"
                disabled={busy}
              />
              <button
                type="button"
                onClick={() => setLines((prev) => prev.filter((_, i) => i !== index))}
                disabled={busy || lines.length <= 1}
                title="Remove line"
                className="shrink-0 rounded-md p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <LuTrash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-[1fr_1.3fr_1fr_auto] items-end gap-1.5">
              <label className="flex flex-col gap-0.5">
                <span className={labelTextCls}>Qty</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  className={inputCls}
                  value={line.quantity}
                  onChange={(e) => updateLine(index, 'quantity', e.target.value)}
                  disabled={busy}
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className={labelTextCls}>Unit cost</span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={inputCls}
                  value={line.unitCost}
                  onChange={(e) => updateLine(index, 'unitCost', e.target.value)}
                  disabled={busy}
                />
              </label>
              <label className="flex flex-col gap-0.5">
                <span className={labelTextCls}>Disc %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  className={inputCls}
                  value={line.discountPercent}
                  onChange={(e) => updateLine(index, 'discountPercent', e.target.value)}
                  disabled={busy}
                />
              </label>
              <span className="pb-1.5 text-right text-[11px] font-medium tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                {formatMoney(
                  computePreviewLineTotal({
                    quantity: numericLines[index].quantity,
                    unitPrice: numericLines[index].unitPrice,
                    discountPercent: numericLines[index].discountPercent,
                  }),
                  currency,
                )}
              </span>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setLines((prev) => [
              ...prev,
              {
                key: `po-line-${prev.length}-${Date.now()}`,
                description: '',
                quantity: '1',
                unitCost: '0',
                discountPercent: '0',
                unitType: 'qty',
              },
            ])
          }
          disabled={busy}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 disabled:opacity-50"
        >
          <LuPlus className="h-3.5 w-3.5" /> Add line
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>VAT %</span>
          <input
            type="number"
            min={0}
            max={100}
            step="0.01"
            className={inputCls}
            value={taxRate}
            onChange={(e) => setTaxRate(e.target.value)}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Discount %</span>
          <input
            type="number"
            min={0}
            max={100}
            step="0.01"
            className={inputCls}
            value={discountPercent}
            onChange={(e) => setDiscountPercent(e.target.value)}
            disabled={busy}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={labelTextCls}>Notes (optional)</span>
        <textarea
          rows={2}
          className={inputCls}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          disabled={busy}
        />
      </label>
      <div className="rounded-lg bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 p-2 space-y-1 text-[11px]">
        <div className="flex justify-between text-slate-500 dark:text-slate-400">
          <span>Subtotal</span>
          <span className="tabular-nums">{formatMoney(totals.subtotal, currency)}</span>
        </div>
        <div className="flex justify-between text-slate-500 dark:text-slate-400">
          <span>VAT ({taxRateNum}%)</span>
          <span className="tabular-nums">{formatMoney(totals.taxAmount, currency)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1 text-slate-900 dark:text-slate-100 font-semibold text-xs">
          <span>Total</span>
          <span className="tabular-nums">{formatMoney(totals.total, currency)}</span>
        </div>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Purchase orders are created as drafts. Approval status is set by your approval threshold.
      </p>
      <FormActions
        confirmLabel="Confirm & create purchase order"
        busy={busy}
        cancelling={cancelling}
        onConfirm={handleConfirm}
        onCancel={onCancel}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mark invoice paid form
// ---------------------------------------------------------------------------

function MarkInvoicePaidForm({
  action,
  busy,
  cancelling,
  onSubmit,
  onCancel,
}: {
  action: AssistantAction;
  busy: boolean;
  cancelling: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const payload = action.payload;
  const currency = asString(payload.currency, 'ZAR');
  const [state, setState] = useState(() => ({
    amount: asString(payload.amount, '0'),
    date: asIsoDateInput(payload.date),
    paymentMethod: asString(payload.paymentMethod, 'eft'),
    reference: asString(payload.reference),
  }));
  const amountNum = Math.max(0, asNumber(state.amount, 0));

  const handleConfirm = () => {
    onSubmit({
      invoiceId: payload.invoiceId,
      amount: amountNum,
      date: state.date,
      paymentMethod: state.paymentMethod,
      ...(state.reference.trim() ? { reference: state.reference.trim() } : {}),
    });
  };

  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
          {asString(payload.invoiceNumber, 'Invoice')} · {asString(payload.customerName, 'Customer')}
        </p>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Invoice total {formatMoney(payload.invoiceTotal, currency)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Amount paid ({currency})</span>
          <input
            type="number"
            min={0}
            step="0.01"
            className={inputCls}
            value={state.amount}
            onChange={(e) => setState((prev) => ({ ...prev, amount: e.target.value }))}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Payment date</span>
          <input
            type="date"
            className={inputCls}
            value={state.date}
            onChange={(e) => setState((prev) => ({ ...prev, date: e.target.value }))}
            disabled={busy}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Payment method</span>
          <select
            className={inputCls}
            value={state.paymentMethod}
            onChange={(e) => setState((prev) => ({ ...prev, paymentMethod: e.target.value }))}
            disabled={busy}
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method.value} value={method.value}>
                {method.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Reference (optional)</span>
          <input
            type="text"
            className={inputCls}
            value={state.reference}
            onChange={(e) => setState((prev) => ({ ...prev, reference: e.target.value }))}
            disabled={busy}
          />
        </label>
      </div>
      <div className="flex justify-between rounded-lg bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
        <span>Payment recorded</span>
        <span className="tabular-nums">{formatMoney(amountNum, currency)}</span>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Confirming records the payment against this invoice and marks it as paid.
      </p>
      <FormActions
        confirmLabel="Confirm & mark paid"
        busy={busy}
        cancelling={cancelling}
        onConfirm={handleConfirm}
        onCancel={onCancel}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Account update form
// ---------------------------------------------------------------------------

function AccountUpdateForm({
  action,
  busy,
  cancelling,
  onSubmit,
  onCancel,
}: {
  action: AssistantAction;
  busy: boolean;
  cancelling: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const payload = action.payload;
  const currency = asString(payload.currency, 'ZAR');
  const [state, setState] = useState(() => ({
    name: asString(payload.name, asString(payload.accountName)),
    balance: asString(payload.balance, '0'),
    creditLimit: payload.creditLimit != null ? asString(payload.creditLimit) : '',
    monthlyPayment: payload.monthlyPayment != null ? asString(payload.monthlyPayment) : '',
    paymentDay: payload.paymentDay != null ? asString(payload.paymentDay) : '',
    notes: asString(payload.notes),
  }));

  const balance = Math.max(0, asNumber(state.balance, 0));
  const creditLimit =
    state.creditLimit.trim() === '' ? null : Math.max(0, asNumber(state.creditLimit, 0));
  const availableCredit = creditLimit != null ? round2(creditLimit - balance) : null;

  const handleConfirm = () => {
    const body: Record<string, unknown> = {
      accountId: payload.accountId,
      name: state.name.trim(),
      type: payload.type,
      currency,
      balance,
      ...(payload.supplierId != null ? { supplierId: payload.supplierId } : {}),
      notes: state.notes.trim(),
    };
    if (creditLimit != null) body.creditLimit = creditLimit;
    if (state.monthlyPayment.trim() !== '') {
      body.monthlyPayment = Math.max(0.01, asNumber(state.monthlyPayment, 0));
    }
    if (state.paymentDay.trim() !== '') {
      body.paymentDay = Math.max(1, Math.min(31, Math.round(asNumber(state.paymentDay, 1))));
    }
    onSubmit(body);
  };

  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-xs font-medium text-slate-800 dark:text-slate-100">
          {asString(payload.accountName, 'Account')}
        </p>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Previous balance {formatMoney(payload.previousBalance, currency)}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Account name</span>
          <input
            type="text"
            className={inputCls}
            value={state.name}
            onChange={(e) => setState((prev) => ({ ...prev, name: e.target.value }))}
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Balance owed ({currency})</span>
          <input
            type="number"
            min={0}
            step="0.01"
            className={inputCls}
            value={state.balance}
            onChange={(e) => setState((prev) => ({ ...prev, balance: e.target.value }))}
            disabled={busy}
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Credit limit ({currency})</span>
          <input
            type="number"
            min={0}
            step="0.01"
            className={inputCls}
            value={state.creditLimit}
            onChange={(e) => setState((prev) => ({ ...prev, creditLimit: e.target.value }))}
            placeholder="Optional"
            disabled={busy}
          />
        </label>
        <div className="flex flex-col gap-1">
          <span className={labelTextCls}>Available credit</span>
          <div
            className={`rounded-md border border-slate-200 dark:border-slate-600 bg-slate-100/70 dark:bg-slate-900/50 px-2 py-1.5 text-xs font-medium tabular-nums ${
              availableCredit != null && availableCredit < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-800 dark:text-slate-100'
            }`}
          >
            {availableCredit != null ? formatMoney(availableCredit, currency) : 'Not set'}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Monthly payment ({currency})</span>
          <input
            type="number"
            min={0.01}
            step="0.01"
            className={inputCls}
            value={state.monthlyPayment}
            onChange={(e) => setState((prev) => ({ ...prev, monthlyPayment: e.target.value }))}
            placeholder="Optional"
            disabled={busy}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className={labelTextCls}>Payment day (1–31)</span>
          <input
            type="number"
            min={1}
            max={31}
            step={1}
            className={inputCls}
            value={state.paymentDay}
            onChange={(e) => setState((prev) => ({ ...prev, paymentDay: e.target.value }))}
            placeholder="Optional"
            disabled={busy}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className={labelTextCls}>Notes</span>
        <textarea
          rows={2}
          className={inputCls}
          value={state.notes}
          onChange={(e) => setState((prev) => ({ ...prev, notes: e.target.value }))}
          disabled={busy}
        />
      </label>
      <p className="text-[10px] text-slate-400 dark:text-slate-500">
        Confirming updates the account. A balance change is recorded as an adjustment in the account history.
      </p>
      <FormActions
        confirmLabel="Confirm & update account"
        busy={busy}
        cancelling={cancelling}
        onConfirm={handleConfirm}
        onCancel={onCancel}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Read-only summary + wrapper
// ---------------------------------------------------------------------------

function BankActionForm({
  action,
  busy,
  cancelling,
  onSubmit,
  onCancel,
}: {
  action: AssistantAction;
  busy: boolean;
  cancelling: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
  onCancel: () => void;
}) {
  const payload = action.payload;
  const currency = asString(payload.currency, 'ZAR');
  const actionType = asString(payload.action);
  const lines = Array.isArray(payload.journalLines)
    ? payload.journalLines.filter((line): line is Record<string, unknown> =>
        Boolean(line && typeof line === 'object'),
      )
    : [];
  const confirmLabel =
    actionType === 'create_journal'
      ? 'Post journal & match'
      : actionType === 'categorise'
        ? 'Apply rule & match'
        : actionType === 'match'
          ? 'Match line'
          : 'Remove match';
  return (
    <div className="mt-3 space-y-2 text-[11px] text-slate-600 dark:text-slate-300">
      <div className="flex flex-wrap justify-between gap-x-3">
        <span className="font-medium text-slate-800 dark:text-slate-100">
          {asString(payload.description, 'Bank statement line')}
        </span>
        <span className="tabular-nums">
          {formatMoney(payload.transactionAmount, currency)} · {asString(payload.date)}
        </span>
      </div>
      {asString(payload.reference) ? <p>Ref: {asString(payload.reference)}</p> : null}
      {(actionType === 'create_journal' || actionType === 'categorise') && (
        <>
          {asString(payload.ruleName) ? <p>Rule: {asString(payload.ruleName)}</p> : null}
          <p>
            Counter account:{' '}
            {asString(payload.counterAccountLabel, asString(payload.counterAccountName, '—'))}
          </p>
          <p>
            VAT:{' '}
            {payload.vatTreatment === 'standard'
              ? `Standard 15% inclusive (VAT ${formatMoney(payload.vatAmount, currency)}, net ${formatMoney(payload.netAmount, currency)})`
              : 'No VAT split'}
          </p>
          {asString(payload.memo) ? <p>Memo: {asString(payload.memo)}</p> : null}
          {lines.length > 0 && (
            <ul className="space-y-0.5 rounded-md border border-slate-200 bg-white/70 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-900/40">
              {lines.map((line, index) => (
                <li key={index} className="flex justify-between gap-2">
                  <span>{asString(line.accountLabel, 'Account')}</span>
                  <span className="tabular-nums">
                    Dr {formatMoney(line.debit, currency)} · Cr {formatMoney(line.credit, currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {actionType === 'match' && (
        <p>
          Match to journal #{asString(payload.journalEntryId)}
          {asString(payload.journalEntryMemo) ? ` (${asString(payload.journalEntryMemo)})` : ''}
          {payload.amount != null
            ? ` · ${formatMoney(payload.amount, currency)}`
            : ' · full residual'}
        </p>
      )}
      {actionType === 'unmatch' && (
        <p>
          {payload.matchId != null
            ? `Remove match allocation #${asString(payload.matchId)} from this line.`
            : `Remove all ${asString(payload.matchCount, '')} match allocation(s) from this line.`}
        </p>
      )}
      <FormActions
        confirmLabel={confirmLabel}
        busy={busy}
        cancelling={cancelling}
        onConfirm={() => onSubmit(payload)}
        onCancel={onCancel}
      />
    </div>
  );
}

function ReadOnlySummary({ action }: { action: AssistantAction }) {
  const payload = action.payload;
  const currency = asString(payload.currency, 'ZAR');

  if (
    action.kind === 'invoice_draft' ||
    action.kind === 'quotation_draft' ||
    action.kind === 'credit_note' ||
    action.kind === 'invoice_update' ||
    action.kind === 'quotation_update'
  ) {
    const isQuotation = action.kind === 'quotation_draft' || action.kind === 'quotation_update';
    const lines = Array.isArray(payload.lines) ? payload.lines : [];
    return (
      <div className="mt-2 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap justify-between gap-x-3">
          <span className="font-medium text-slate-800 dark:text-slate-100">
            {asString(payload.companyName, 'Client')}
          </span>
          <span>
            Issued {asString(payload.issueDate)}
            {isQuotation
              ? ` · valid until ${asString(payload.validUntil)}`
              : ` · due ${asString(payload.dueDate)}`}
          </span>
        </div>
        {lines.length > 0 && (
          <ul className="list-disc pl-4 space-y-0.5">
            {lines.slice(0, 6).map((raw, index) => {
              const line = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
              return (
                <li key={index}>
                  {asString(line.description, 'Item')} × {asString(line.quantity, '1')} @{' '}
                  {formatMoney(line.unitPrice, currency)}
                </li>
              );
            })}
            {lines.length > 6 && <li>…and {lines.length - 6} more</li>}
          </ul>
        )}
        <div className="flex justify-between font-semibold text-slate-900 dark:text-slate-100 text-xs">
          <span>Total</span>
          <span className="tabular-nums">{formatMoney(payload.total, currency)}</span>
        </div>
      </div>
    );
  }

  if (action.kind === 'expense') {
    return (
      <div className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-3">
          <span>
            {asString(payload.payee, 'Expense')} · {asString(payload.category, 'other')} ·{' '}
            {asString(payload.date)}
          </span>
          <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatMoney(payload.amount, currency)}
          </span>
        </div>
        {asString(payload.notes) && <p>{asString(payload.notes)}</p>}
        {asString(payload.accountName) && (
          <p>Account payment: {asString(payload.accountName)}</p>
        )}
      </div>
    );
  }

  if (action.kind === 'purchase_order') {
    const lines = Array.isArray(payload.lines) ? payload.lines : [];
    return (
      <div className="mt-2 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap justify-between gap-x-3">
          <span className="font-medium text-slate-800 dark:text-slate-100">
            {asString(payload.supplierName, 'Supplier')}
          </span>
          <span>
            PO {asString(payload.poNumberPreview)} · {asString(payload.issueDate)}
          </span>
        </div>
        {lines.length > 0 && (
          <ul className="list-disc pl-4 space-y-0.5">
            {lines.slice(0, 6).map((raw, index) => {
              const line = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
              return (
                <li key={index}>
                  {asString(line.description, 'Item')} × {asString(line.quantity, '1')} @{' '}
                  {formatMoney(line.unitCost, currency)}
                </li>
              );
            })}
            {lines.length > 6 && <li>…and {lines.length - 6} more</li>}
          </ul>
        )}
        <div className="flex justify-between font-semibold text-slate-900 dark:text-slate-100 text-xs">
          <span>Total</span>
          <span className="tabular-nums">{formatMoney(payload.total, currency)}</span>
        </div>
      </div>
    );
  }

  if (action.kind === 'account_update') {
    return (
      <div className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap justify-between gap-x-3">
          <span className="font-medium text-slate-800 dark:text-slate-100">
            {asString(payload.name, asString(payload.accountName, 'Account'))}
          </span>
          <span>Balance {formatMoney(payload.balance, currency)}</span>
        </div>
        <div className="flex flex-wrap justify-between gap-x-3">
          <span>
            Credit limit{' '}
            {payload.creditLimit != null ? formatMoney(payload.creditLimit, currency) : '—'}
            {' · '}Available{' '}
            {payload.availableCredit != null ? formatMoney(payload.availableCredit, currency) : '—'}
          </span>
          {payload.monthlyPayment != null ? (
            <span>
              Monthly {formatMoney(payload.monthlyPayment, currency)}
              {payload.paymentDay != null ? ` · day ${asString(payload.paymentDay)}` : ''}
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  if (action.kind === 'mark_invoice_paid') {
    return (
      <div className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap justify-between gap-x-3">
          <span className="font-medium text-slate-800 dark:text-slate-100">
            {asString(payload.invoiceNumber, 'Invoice')} · {asString(payload.customerName, 'Customer')}
          </span>
          <span>
            {asString(payload.paymentMethod, 'eft')} · {asString(payload.date)}
          </span>
        </div>
        <div className="flex justify-between font-semibold text-slate-900 dark:text-slate-100 text-xs">
          <span>Amount paid</span>
          <span className="tabular-nums">{formatMoney(payload.amount, currency)}</span>
        </div>
      </div>
    );
  }

  if (action.kind === 'bank_action') {
    const actionType = asString(payload.action);
    return (
      <div className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap justify-between gap-x-3">
          <span className="font-medium text-slate-800 dark:text-slate-100">
            {asString(payload.description, 'Bank statement line')}
          </span>
          <span className="tabular-nums">
            {formatMoney(payload.transactionAmount, currency)} · {asString(payload.date)}
          </span>
        </div>
        <p>
          {actionType === 'create_journal'
            ? `Journal posted to ${asString(payload.counterAccountLabel, 'counter account')}`
            : actionType === 'categorise'
              ? `Rule applied (${asString(payload.ruleName, 'coding rule')})`
              : actionType === 'match'
                ? `Matched to journal #${asString(payload.journalEntryId)}`
                : `Match removed${payload.matchId != null ? ` (#${asString(payload.matchId)})` : ''}`}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
      <div className="flex flex-wrap justify-between gap-x-3">
        <span className="font-medium text-slate-800 dark:text-slate-100">
          {asString(payload.supplierName, 'Supplier')}
        </span>
        <span>
          Bill {asString(payload.billNumber) || asString(payload.billNumberPreview)} ·{' '}
          {asString(payload.issueDate)}
        </span>
      </div>
      <div className="flex justify-between font-semibold text-slate-900 dark:text-slate-100 text-xs">
        <span>Total</span>
        <span className="tabular-nums">{formatMoney(payload.total, currency)}</span>
      </div>
    </div>
  );
}

export function PendingActionCard({
  action,
  businessId,
  attachments,
}: {
  action: AssistantAction;
  businessId: number;
  attachments: AssistantAttachmentMeta[];
}) {
  const confirmAction = useAssistantStore((s) => s.confirmAction);
  const cancelAction = useAssistantStore((s) => s.cancelAction);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [sourceLoading, setSourceLoading] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);

  const attachmentId = attachmentIdFor(action);
  const attachmentMeta =
    attachmentId != null ? attachments.find((item) => item.id === attachmentId) : undefined;
  const link = deriveActionLink(action);
  const isPending = action.status === 'pending';
  const sourceDocument =
    action.payload.sourceDocument && typeof action.payload.sourceDocument === 'object'
      ? (action.payload.sourceDocument as Record<string, unknown>)
      : null;
  const confidence = extractionConfidenceInfo(sourceDocument?.confidence);
  const warnings = Array.isArray(action.payload.warnings)
    ? action.payload.warnings.filter((w): w is string => typeof w === 'string' && w.trim().length > 0)
    : [];
  const confidenceToneCls =
    confidence?.tone === 'low'
      ? 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
      : confidence?.tone === 'medium'
        ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200'
        : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40 text-slate-600 dark:text-slate-300';

  const handleSubmit = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setLocalError(null);
    try {
      await confirmAction(action.id, payload);
      const successMessage =
        action.kind === 'bank_action'
          ? 'Bank reconciliation action confirmed'
          : action.kind === 'account_update'
          ? 'Account update confirmed'
          : action.kind === 'mark_invoice_paid'
            ? 'Payment confirmed'
            : action.kind === 'expense'
              ? 'Expense confirmed'
              : action.kind === 'bill'
                ? 'Supplier bill confirmed'
                : action.kind === 'purchase_order'
                  ? 'Purchase order confirmed'
                  : action.kind === 'invoice_update'
                    ? 'Invoice update confirmed'
                    : action.kind === 'quotation_update'
                      ? 'Quotation update confirmed'
                      : 'Confirmation saved';
      toast.success(successMessage);
    } catch (error) {
      setLocalError(errorMessageFrom(error, 'Could not save that record.'));
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setCancelling(true);
    setLocalError(null);
    try {
      await cancelAction(action.id);
    } catch (error) {
      setLocalError(errorMessageFrom(error, 'Could not cancel that preview.'));
    } finally {
      setCancelling(false);
    }
  };

  const handleOpenSource = async () => {
    if (attachmentId == null) return;
    setSourceLoading(true);
    setSourceError(null);
    try {
      const url = await AssistantService.getAttachmentDownloadUrl(attachmentId, businessId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      setSourceError(errorMessageFrom(error, 'Could not open the source document.'));
    } finally {
      setSourceLoading(false);
    }
  };

  const statusPill = (() => {
    if (action.status === 'confirmed') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
          <LuCheck className="h-3 w-3" />{' '}
          {action.kind === 'mark_invoice_paid'
            ? 'Payment recorded'
            : action.kind === 'bank_action'
              ? 'Done'
              : action.kind === 'account_update'
                ? 'Updated'
                : 'Created'}
        </span>
      );
    }
    if (action.status === 'cancelled') {
      return (
        <span className="rounded-full bg-slate-200 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
          Cancelled
        </span>
      );
    }
    if (action.status === 'expired') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
          <LuCircleAlert className="h-3 w-3" /> Expired
        </span>
      );
    }
    return (
      <span className="rounded-full bg-indigo-100 dark:bg-indigo-900/40 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
        Needs your confirmation
      </span>
    );
  })();

  return (
    <div className="mt-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/40 p-3 text-slate-700 dark:text-slate-200">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          {actionKindLabel(action.kind)} preview
        </p>
        {statusPill}
      </div>

      {attachmentId != null && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/40 px-2 py-1.5">
          <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
            <LuFileText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{attachmentMeta?.originalFilename ?? 'Attached document'}</span>
          </span>
          <button
            type="button"
            onClick={handleOpenSource}
            disabled={sourceLoading}
            className="shrink-0 text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 disabled:opacity-50"
          >
            {sourceLoading ? 'Opening…' : 'View source'}
          </button>
        </div>
      )}
      {sourceError && <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">{sourceError}</p>}

      {(confidence || warnings.length > 0) && (
        <div className="mt-2 space-y-1.5 text-[11px]">
          {confidence && (
            <div className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 ${confidenceToneCls}`}>
              <LuCircleAlert className="h-3.5 w-3.5 shrink-0" />
              <span>
                {asString(sourceDocument?.filename) ? `${asString(sourceDocument?.filename)} · ` : ''}
                {confidence.label}
              </span>
            </div>
          )}
          {warnings.length > 0 && (
            <ul className="space-y-1 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 px-2 py-1.5 text-amber-800 dark:text-amber-200">
              {warnings.map((warning, index) => (
                <li key={index} className="flex items-start gap-1.5">
                  <LuCircleAlert className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {isPending ? (
        <>
          {(action.kind === 'invoice_draft' ||
            action.kind === 'quotation_draft' ||
            action.kind === 'credit_note' ||
            action.kind === 'invoice_update' ||
            action.kind === 'quotation_update') && (
            <DocDraftForm
              key={`${action.id}-form`}
              action={action}
              busy={busy}
              cancelling={cancelling}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
          {action.kind === 'purchase_order' && (
            <PurchaseOrderForm
              key={`${action.id}-form`}
              action={action}
              busy={busy}
              cancelling={cancelling}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
          {action.kind === 'expense' && (
            <ExpenseForm
              key={`${action.id}-form`}
              action={action}
              busy={busy}
              cancelling={cancelling}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
          {action.kind === 'bill' && (
            <BillForm
              key={`${action.id}-form`}
              action={action}
              busy={busy}
              cancelling={cancelling}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
          {action.kind === 'bank_action' && (
            <BankActionForm
              key={`${action.id}-form`}
              action={action}
              busy={busy}
              cancelling={cancelling}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
          {action.kind === 'mark_invoice_paid' && (
            <MarkInvoicePaidForm
              key={`${action.id}-form`}
              action={action}
              busy={busy}
              cancelling={cancelling}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
          {action.kind === 'account_update' && (
            <AccountUpdateForm
              key={`${action.id}-form`}
              action={action}
              busy={busy}
              cancelling={cancelling}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          )}
        </>
      ) : (
        <>
          <ReadOnlySummary action={action} />
          {action.status === 'confirmed' && link && (
            <div className="mt-3 flex justify-end">
              <Link
                to={link}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 transition-colors"
              >
                {actionLinkLabel(action)}
              </Link>
            </div>
          )}
          {action.status === 'expired' && (
            <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">
              Ask the assistant to prepare this again.
            </p>
          )}
        </>
      )}

      {localError && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-red-50 dark:bg-red-900/20 px-2 py-1.5 text-[11px] text-red-700 dark:text-red-300">
          <LuX className="mt-0.5 h-3 w-3 shrink-0" />
          {localError}
        </p>
      )}
    </div>
  );
}

export default PendingActionCard;

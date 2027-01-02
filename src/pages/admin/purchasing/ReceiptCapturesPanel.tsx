import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { LuCheck, LuRefreshCw, LuTrash2 } from 'react-icons/lu';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import ExpenseCaptureService from '@/services/expenseCaptureService';
import SupplierService from '@/services/supplierService';
import type { ExpenseCaptureDraft } from '@/types/expenseCapture';
import type { Supplier } from '@/types/supplier';
import { formatCurrency } from '@/utils/currency';
import { EXPENSE_CATEGORY_OPTIONS } from '@/types/expense';
import { localDateISO } from '@/utils/localDateISO';

const PAYMENT_METHODS = [
  { value: 'card', label: 'Card' },
  { value: 'cash', label: 'Cash' },
  { value: 'eft', label: 'EFT' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

function CaptureCard({
  draft,
  businessId,
  suppliers,
  onChanged,
}: {
  draft: ExpenseCaptureDraft;
  businessId: number;
  suppliers: Supplier[];
  onChanged: () => void;
}) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [supplierName, setSupplierName] = useState(draft.supplierName ?? '');
  const [documentDate, setDocumentDate] = useState(
    draft.documentDate ?? localDateISO(),
  );
  const [total, setTotal] = useState(draft.total != null ? String(draft.total) : '');
  const [vatAmount, setVatAmount] = useState(
    draft.vatAmount != null ? String(draft.vatAmount) : '0',
  );
  const [category, setCategory] = useState(draft.category ?? 'other');
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [notes, setNotes] = useState(draft.notes ?? '');
  const [reference, setReference] = useState('');
  const [targetKind, setTargetKind] = useState<'expense' | 'bill'>(draft.targetKind);
  const [supplierId, setSupplierId] = useState('');
  const [busy, setBusy] = useState<'confirm' | 'retry' | 'discard' | null>(null);

  useEffect(() => {
    let cancelled = false;
    ExpenseCaptureService.getAttachmentUrl(draft.id, businessId)
      .then((result) => {
        if (!cancelled) setImageUrl(result.url);
      })
      .catch(() => {
        if (!cancelled) setImageUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [draft.id, businessId]);

  const handleConfirm = async () => {
    const totalNumber = Number(total);
    if (!Number.isFinite(totalNumber) || totalNumber <= 0) {
      toast.error('Enter a valid receipt total');
      return;
    }
    if (targetKind === 'bill' && !supplierId) {
      toast.error('Choose a supplier for the bill');
      return;
    }
    setBusy('confirm');
    try {
      const result = await ExpenseCaptureService.confirm(draft.id, {
        businessId,
        targetKind,
        supplierName: supplierName.trim() || null,
        ...(targetKind === 'bill' ? { supplierId: Number(supplierId) } : {}),
        documentDate,
        total: totalNumber,
        vatAmount: Number(vatAmount) || 0,
        category,
        paymentMethod,
        reference: reference.trim() || null,
        notes: notes.trim() || null,
      });
      toast.success(
        result.draft.status === 'posted'
          ? targetKind === 'bill'
            ? 'Bill posted from receipt and posted to the ledger'
            : 'Expense posted from receipt and posted to the ledger'
          : 'Receipt confirmed',
      );
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to confirm receipt');
    } finally {
      setBusy(null);
    }
  };

  const handleRetry = async () => {
    setBusy('retry');
    try {
      const next = await ExpenseCaptureService.retryExtraction(draft.id, businessId);
      if (next.status !== 'failed') {
        setSupplierName(next.supplierName ?? supplierName);
        setDocumentDate(next.documentDate ?? documentDate);
        setTotal(next.total != null ? String(next.total) : total);
        setVatAmount(next.vatAmount != null ? String(next.vatAmount) : vatAmount);
        setCategory(next.category ?? category);
      }
      toast.success(next.status === 'failed' ? 'OCR failed again — edit and confirm manually' : 'Receipt extracted');
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setBusy(null);
    }
  };

  const handleDiscard = async () => {
    if (!window.confirm('Discard this receipt capture? The image will be deleted.')) return;
    setBusy('discard');
    try {
      await ExpenseCaptureService.discard(draft.id, businessId);
      toast.success('Receipt capture discarded');
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to discard capture');
    } finally {
      setBusy(null);
    }
  };

  const confidencePct = draft.confidence != null ? Math.round(draft.confidence * 100) : null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="w-full shrink-0 lg:w-56">
          {imageUrl ? (
            <a href={imageUrl} target="_blank" rel="noreferrer" className="block">
              <img
                src={imageUrl}
                alt={draft.fileName}
                className="h-48 w-full rounded-lg border border-slate-200 object-cover dark:border-slate-700"
              />
            </a>
          ) : (
            <div className="flex h-48 w-full items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-400 dark:border-slate-600">
              Loading receipt image…
            </div>
          )}
          <p className="mt-1 truncate text-[11px] text-slate-400" title={draft.fileName}>
            {draft.fileName}
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            <span
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                draft.status === 'failed'
                  ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                  : draft.lowConfidence
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
              }`}
            >
              {draft.status.replace(/_/g, ' ')}
            </span>
            {confidencePct != null && (
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                OCR {confidencePct}%
              </span>
            )}
          </div>
          {draft.errorMessage && (
            <p className="mt-2 text-[11px] text-red-600 dark:text-red-400">{draft.errorMessage}</p>
          )}
          {draft.warnings.length > 0 && (
            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-amber-700 dark:text-amber-300">
              {draft.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Post as</span>
              {(['expense', 'bill'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setTargetKind(kind)}
                  className={`rounded-lg px-2.5 py-1 font-medium capitalize ${
                    targetKind === kind
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300'
                  }`}
                >
                  {kind}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400">
              #{draft.id} · captured {draft.createdAt ? String(draft.createdAt).slice(0, 16) : '—'}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
              Supplier / payee
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
              Date
              <input
                type="date"
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
              Total (incl. VAT)
              <input
                type="number"
                step="0.01"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
              VAT amount
              <input
                type="number"
                step="0.01"
                value={vatAmount}
                onChange={(e) => setVatAmount(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                {EXPENSE_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
              Payment method
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                {PAYMENT_METHODS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {targetKind === 'bill' && (
              <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
                Supplier *
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">Choose supplier…</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
              Reference (optional)
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
            Notes
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>

          {draft.lineItems.length > 0 && (
            <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
              <p className="mb-1 font-semibold uppercase tracking-wide text-slate-400">
                Extracted lines
              </p>
              <ul className="space-y-0.5">
                {draft.lineItems.slice(0, 8).map((item, index) => (
                  <li key={index} className="flex justify-between gap-2">
                    <span>
                      {item.description ?? 'Item'}
                      {item.quantity ? ` × ${item.quantity}` : ''}
                    </span>
                    <span className="tabular-nums">
                      {item.total != null ? formatCurrency(Number(item.total), draft.currency) : '—'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy != null}
              onClick={() => void handleConfirm()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <LuCheck size={13} />
              {busy === 'confirm'
                ? 'Posting…'
                : targetKind === 'bill'
                  ? 'Confirm & post bill'
                  : 'Confirm & post expense'}
            </button>
            <button
              type="button"
              disabled={busy != null}
              onClick={() => void handleRetry()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200"
            >
              <LuRefreshCw size={13} />
              {busy === 'retry' ? 'Retrying…' : 'Retry OCR'}
            </button>
            <button
              type="button"
              disabled={busy != null}
              onClick={() => void handleDiscard()}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
            >
              <LuTrash2 size={13} />
              Discard
            </button>
            <span className="ml-auto text-[11px] text-slate-500 dark:text-slate-400">
              {draft.subtotal != null
                ? `Net ${formatCurrency(draft.subtotal, draft.currency)}`
                : 'Net —'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ReceiptCapturesPanel() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [drafts, setDrafts] = useState<ExpenseCaptureDraft[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [statusFilter, setStatusFilter] = useState('review');
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    setError(null);
    try {
      setDrafts(
        await ExpenseCaptureService.list(Number(businessId), {
          status: statusFilter,
          lowConfidence: lowOnly,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load receipt captures');
    } finally {
      setLoading(false);
    }
  }, [businessId, statusFilter, lowOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (businessId == null) return;
    SupplierService.findAll({ where: { businessId } })
      .then(setSuppliers)
      .catch(() => setSuppliers([]));
  }, [businessId]);

  if (businessId == null) return null;

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Receipt capture review queue
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Mobile receipt photos are OCR-extracted into drafts. Review low-confidence fields,
              edit if needed, then confirm to post the expense or bill.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="review">Needs review</option>
              <option value="draft">Ready drafts</option>
              <option value="failed">OCR failed</option>
              <option value="posted">Posted</option>
              <option value="discarded">Discarded</option>
              <option value="all">All</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={lowOnly}
                onChange={(e) => setLowOnly(e.target.checked)}
              />
              Low confidence only
            </label>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200"
            >
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && drafts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          Loading receipt captures…
        </div>
      ) : drafts.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          No receipt captures in this view.
        </div>
      ) : (
        <div className="space-y-3">
          {drafts.map((draft) => (
            <CaptureCard
              key={draft.id}
              draft={draft}
              businessId={Number(businessId)}
              suppliers={suppliers}
              onChanged={() => void load()}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default ReceiptCapturesPanel;

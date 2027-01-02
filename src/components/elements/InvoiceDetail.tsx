import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuPrinter, LuArrowLeft, LuRefreshCw, LuLink, LuPaperclip } from 'react-icons/lu';
import { MarkInvoicePaidModal } from '../modals/MarkInvoicePaidModal';
import { SendInvoiceEmailModal } from '../modals/SendInvoiceEmailModal';
import { CreateRecurringInvoiceModal } from '../modals/CreateRecurringInvoiceModal';
import { AppModal } from '../modals/AppModal';
import AppInputLabeled from '../forms/AppLabledInput';
import type { Invoice, InvoiceItem } from '../../types/invoice';
import { ACCOUNT_TYPES } from '../../types/bankingDetails';
import StorageService from '../../services/storageService';
import { formatCurrency } from '../../utils/currency';
import { useBusinessStore } from '../../stores/data/BusinessStore';
import { useInvoiceStore } from '../../stores/data/InvoiceStore';
import { useBusinessDocumentContextStore } from '../../stores/data/BusinessDocumentContextStore';
import { isCreditNoteInvoice, isProformaInvoice } from '../../utils/invoiceLedger';
import { PROFORMA_WATERMARK } from '../../utils/invoicePdf';
import { formatTrashPurgeDate, isTrashed } from '../../utils/salesTrash';
import {
  canCancelInvoice,
  canMarkInvoicePaid,
  canSendInvoice,
  effectiveInvoiceStatus,
} from '../../utils/invoiceLifecycle';
import InvoiceService from '../../services/invoiceService';
import { DocumentAttachments } from './DocumentAttachments';
import { useCanManagePayroll } from '../../hooks/useBusinessRole';

interface InvoiceDetailProps {
  invoiceId: number;
  fromCompanyId?: string | null;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function InvoiceDetail({ invoiceId, fromCompanyId, onEdit, onDelete }: InvoiceDetailProps) {
  const navigate = useNavigate();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [lineItems, setLineItems] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  const business = useBusinessStore((s) => s.currentBusiness);
  const { canManage: canManageAttachments } = useCanManagePayroll(business?.id);
  const bankingDetails = useBusinessDocumentContextStore((s) => s.bankingDetails);
  const contacts = useBusinessDocumentContextStore((s) => s.contacts);
  const loadDocumentContext = useBusinessDocumentContextStore((s) => s.loadForCurrentBusiness);
  const [creditedInvoiceLabel, setCreditedInvoiceLabel] = useState<string | null>(null);
  const [convertedInvoiceNumber, setConvertedInvoiceNumber] = useState<string | null>(null);
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertBusy, setConvertBusy] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [nextInvoiceNumber, setNextInvoiceNumber] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [payLinkOpen, setPayLinkOpen] = useState(false);
  const [payLinkLoading, setPayLinkLoading] = useState(false);
  const [payLinkUrl, setPayLinkUrl] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const attachmentsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadInvoice();
  }, [invoiceId]);

  useEffect(() => {
    if (!invoice?.credited_invoice_id) {
      setCreditedInvoiceLabel(null);
      return;
    }
    let cancelled = false;
    void InvoiceService.findById(invoice.credited_invoice_id).then((src) => {
      if (!cancelled && src?.invoice_number) setCreditedInvoiceLabel(src.invoice_number);
    });
    return () => {
      cancelled = true;
    };
  }, [invoice?.credited_invoice_id]);

  useEffect(() => {
    if (!invoice?.converted_invoice_id) {
      setConvertedInvoiceNumber(null);
      return;
    }
    let cancelled = false;
    void InvoiceService.findById(invoice.converted_invoice_id).then((target) => {
      if (!cancelled && target?.invoice_number) setConvertedInvoiceNumber(target.invoice_number);
    });
    return () => {
      cancelled = true;
    };
  }, [invoice?.converted_invoice_id]);

  const openConvertModal = async () => {
    setConvertOpen(true);
    setConvertError(null);
    setNextInvoiceNumber(null);
    if (business?.id == null) return;
    try {
      setNextInvoiceNumber(await InvoiceService.peekNextNumber(business.id, 'invoice'));
    } catch {
      setNextInvoiceNumber(null);
    }
  };

  const handleConvert = async () => {
    if (!invoice) return;
    setConvertBusy(true);
    setConvertError(null);
    try {
      const result = await useInvoiceStore.getState().convertProformaToInvoice(invoiceId);
      toast.success(
        `Pro forma ${invoice.invoice_number} converted to invoice ${result.invoice.invoice_number}`,
      );
      setConvertOpen(false);
      navigate(`/app/invoices/${result.invoice.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not convert this pro forma';
      setConvertError(message);
      toast.error(message);
    } finally {
      setConvertBusy(false);
    }
  };

  const loadInvoice = async () => {
    try {
      setLoading(true);
      setError(null);
      const { invoice: inv, items } = await useInvoiceStore.getState().fetchInvoiceWithItems(invoiceId);
      setInvoice(inv);
      setLineItems(items);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load invoice');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (business?.id == null) return;
    void loadDocumentContext();
  }, [business?.id, loadDocumentContext]);

  useEffect(() => {
    if (!business?.logo_url) { setLogoUrl(null); return; }
    StorageService.getFileDownloadUrl(business.logo_url)
      .then((url) => setLogoUrl(url ?? null))
      .catch(() => setLogoUrl(null));
  }, [business?.logo_url]);

  const handlePrint = useCallback(() => {
    if (!invoice) return;
    const isCn = isCreditNoteInvoice(invoice);
    const isPf = isProformaInvoice(invoice);
    const prev = document.title;
    document.title = isPf
      ? `pro-forma-${invoice.invoice_number}`
      : isCn
        ? `credit-note-${invoice.invoice_number}`
        : `invoice-${invoice.invoice_number}`;
    window.print();
    document.title = prev;
  }, [invoice]);

  const handleDelete = async () => {
    if (!invoice) return;
    if (
      !confirm(
        isProformaInvoice(invoice)
          ? 'Move this pro forma to trash? You can restore it for 3 months.'
          : isCreditNoteInvoice(invoice)
            ? 'Move this credit note to trash? You can restore it for 3 months.'
            : 'Move this invoice to trash? You can restore it for 3 months.',
      )
    )
      return;
    try {
      await useInvoiceStore.getState().removeInvoice(invoiceId);
      onDelete?.();
    } catch (err: unknown) {
      alert('Failed to delete invoice: ' + (err instanceof Error ? err.message : String(err)));
    }
  };

  const handleRestore = async () => {
    try {
      setRestoring(true);
      await useInvoiceStore.getState().restoreInvoice(invoiceId);
      await loadInvoice();
    } catch (err: unknown) {
      alert('Failed to restore invoice: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setRestoring(false);
    }
  };

  const handleCancel = async () => {
    if (!invoice) return;
    const noun = isProformaInvoice(invoice)
      ? 'pro forma invoice'
      : isCreditNoteInvoice(invoice)
        ? 'credit note'
        : 'invoice';
    if (!confirm(`Cancel this ${noun}? A cancelled ${noun} cannot be edited, paid, or sent again.`)) return;
    try {
      setCancelling(true);
      const updated = await useInvoiceStore.getState().cancelInvoice(invoiceId);
      setInvoice(updated);
    } catch (err: unknown) {
      alert(`Failed to cancel ${noun}: ` + (err instanceof Error ? err.message : String(err)));
    } finally {
      setCancelling(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getStatusBadgeClass = (status: string) => {
    const statusMap: Record<string, string> = {
      draft: 'bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300',
      sent: 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300',
      paid: 'bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300',
      overdue: 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300',
      cancelled: 'bg-gray-50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400',
      converted: 'bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300',
    };
    return statusMap[status] ?? 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400';
  };

  if (loading) {
    return (
      <div className="max-w-[900px] mx-auto p-4 md:p-8">
        <div className="text-center py-12 text-gray-500 dark:text-gray-400">Loading invoice...</div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="max-w-[900px] mx-auto p-4 md:p-8">
        <div className="bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 p-4 rounded-lg">
          {error || 'Invoice not found'}
        </div>
      </div>
    );
  }

  const taxEnabled = business?.tax_enabled ?? true;
  const vatRate = taxEnabled ? Number(invoice.tax_rate) || 0 : 0;
  const globalDiscountPercent = Number(invoice.discount_percent) || 0;
  const linesSubtotal = lineItems.length > 0
    ? lineItems.reduce((sum, item) => sum + Number(item.total || 0), 0)
    : Number(invoice.subtotal) || 0;
  const discountAmount = (linesSubtotal * globalDiscountPercent) / 100;
  const subtotal = linesSubtotal - discountAmount;
  const vatAmount = (subtotal * vatRate) / 100;
  const total = subtotal + vatAmount;

  const isCn = isCreditNoteInvoice(invoice);
  const isPf = isProformaInvoice(invoice);
  const inTrash = isTrashed(invoice.deleted_at);
  const status = effectiveInvoiceStatus(invoice);
  const canEdit = status === 'draft';
  const canMarkPaid = !inTrash && canMarkInvoicePaid(invoice);
  const canSend = !inTrash && canSendInvoice(invoice);
  const canCancel = !inTrash && canCancelInvoice(invoice);
  const canConvert = isPf && !inTrash && (status === 'draft' || status === 'sent') && invoice.converted_invoice_id == null;
  const canCreatePayLink = !inTrash && !isCn && !isPf && (status === 'sent' || status === 'overdue');
  const hasNotes = !!invoice.notes || (!!creditedInvoiceLabel && isCn);

  const handleCreatePayLink = async () => {
    setPayLinkLoading(true);
    try {
      const result = await InvoiceService.createPaystackLink(invoiceId);
      setPayLinkUrl(result.authorizationUrl);
      setPayLinkOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create a payment link');
    } finally {
      setPayLinkLoading(false);
    }
  };
  const documentNoun = isPf ? 'pro forma' : isCn ? 'credit note' : 'invoice';

  const creditNoteCreateSearch = new URLSearchParams();
  creditNoteCreateSearch.set('credit_from', String(invoiceId));
  if (invoice.company_id != null) creditNoteCreateSearch.set('company_id', String(invoice.company_id));
  if (invoice.project_id != null) creditNoteCreateSearch.set('project_id', String(invoice.project_id));

  const thClass = 'px-2 py-1.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide';

  return (
    <div className="invoice-print-root w-full max-w-[794px] mx-auto px-4 py-4 flex flex-col gap-4 print:max-w-none print:px-0 print:py-0 print:gap-0">
      {/* Action bar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center print:hidden">
        <div>
          <h1 className="m-0 mb-1 text-xl font-semibold text-gray-900 dark:text-gray-100">
            {isPf ? 'Pro forma invoice' : isCn ? 'Credit note' : 'Invoice'} {invoice.invoice_number}
          </h1>
          {isCn && creditedInvoiceLabel && (
            <p className="m-0 mb-1 text-xs text-gray-500 dark:text-gray-400">
              Relates to invoice #{creditedInvoiceLabel}
            </p>
          )}
          {isPf && invoice.converted_invoice_id != null && (
            <p className="m-0 mb-1 text-xs text-sky-700 dark:text-sky-300">
              Converted to{' '}
              <Link to={`/app/invoices/${invoice.converted_invoice_id}`} className="underline">
                invoice {convertedInvoiceNumber ?? `#${invoice.converted_invoice_id}`}
              </Link>
            </p>
          )}
          <span className={`inline-block px-3 py-0.5 rounded-full text-xs font-medium capitalize ${getStatusBadgeClass(status)}`}>
            {status}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {fromCompanyId && (
            <Link
              to={`/app/companies/${fromCompanyId}?tab=invoices`}
              className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-lg text-sm font-medium text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors no-underline"
            >
              <LuArrowLeft size={15} aria-hidden />Back to company
            </Link>
          )}
          {inTrash ? (
            <button
              type="button"
              onClick={() => void handleRestore()}
              disabled={restoring}
              className="inline-flex items-center h-[34px] px-3 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 transition-colors"
            >
              {restoring ? 'Restoring…' : 'Restore'}
            </button>
          ) : (
            <>
              {canSend && (
                <button
                  type="button"
                  onClick={() => setSendOpen(true)}
                  className="inline-flex items-center h-[34px] px-3 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 transition-colors"
                >
                  {status === 'draft' ? `Send ${documentNoun}` : `Resend ${documentNoun}`}
                </button>
              )}
              {canConvert && (
                <button
                  type="button"
                  onClick={() => void openConvertModal()}
                  className="inline-flex items-center h-[34px] px-3 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 transition-colors"
                >
                  Convert to invoice
                </button>
              )}
              {canMarkPaid && (
                <button
                  type="button"
                  onClick={() => setPayOpen(true)}
                  className="inline-flex items-center h-[34px] px-3 rounded-lg text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 transition-colors"
                >
                  Invoice has been paid
                </button>
              )}
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-lg text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 transition-colors"
              >
                <LuPrinter size={15} aria-hidden />Print / Save PDF
              </button>
              {invoice && business?.id != null && (
                <button
                  type="button"
                  onClick={() =>
                    attachmentsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  <LuPaperclip size={14} aria-hidden />
                  Attachments
                </button>
              )}
              {!isCn && !isPf && (
                <Link
                  to={`/app/invoices/create?${creditNoteCreateSearch.toString()}`}
                  className="inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-medium text-white bg-violet-600 hover:bg-violet-500 transition-colors no-underline"
                >
                  Create credit note
                </Link>
              )}
              {!isCn && !isPf && (
                <button
                  type="button"
                  onClick={() => setRecurringOpen(true)}
                  className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-lg text-sm font-medium text-white bg-sky-600 hover:bg-sky-500 transition-colors"
                >
                  <LuRefreshCw size={14} aria-hidden />
                  Make recurring
                </button>
              )}
              {canCreatePayLink && (
                <button
                  type="button"
                  onClick={() => void handleCreatePayLink()}
                  disabled={payLinkLoading}
                  className="inline-flex items-center gap-1.5 h-[34px] px-3 rounded-lg text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 transition-colors"
                >
                  <LuLink size={14} aria-hidden />
                  {payLinkLoading ? 'Creating link…' : 'Payment link'}
                </button>
              )}
              {onEdit && canEdit && (
                <button onClick={onEdit} className="px-3 py-1.5 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 transition-colors">Edit</button>
              )}
              {canCancel && (
                <button
                  type="button"
                  onClick={() => void handleCancel()}
                  disabled={cancelling}
                  className="px-3 py-1.5 rounded-lg text-sm font-medium text-amber-900 dark:text-amber-100 bg-amber-100 dark:bg-amber-900/40 hover:bg-amber-200 dark:hover:bg-amber-900/60 disabled:opacity-50 transition-colors"
                >
                  {cancelling ? 'Cancelling…' : 'Cancel ' + documentNoun}
                </button>
              )}
              {onDelete && effectiveInvoiceStatus(invoice) === 'draft' && (
                <button onClick={handleDelete} className="px-3 py-1.5 rounded-lg text-sm font-medium text-white bg-red-500 hover:bg-red-600 transition-colors">Delete</button>
              )}
            </>
          )}
        </div>
      </div>

      {isPf && (
        <div
          role="note"
          className="rounded-lg border-2 border-red-300 bg-red-50 px-4 py-3 text-center text-sm font-bold uppercase tracking-wide text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200"
        >
          {PROFORMA_WATERMARK}
        </div>
      )}

      {inTrash && invoice.deleted_at && (
        <div className="print:hidden rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          This {isCn ? 'credit note' : 'invoice'} is in trash. It will be permanently deleted on {formatTrashPurgeDate(invoice.deleted_at)}.
        </div>
      )}

      {/* ── Page 1 ── */}
      <div className="invoice-print-page bg-white dark:bg-gray-800 w-full min-h-[1123px] p-8 rounded-lg shadow border border-gray-200 dark:border-gray-700 flex flex-col gap-0 print:shadow-none print:border-none print:rounded-none print:min-h-0 print:p-8 print:bg-white dark:print:bg-white">

        {/* ── Header ── */}
        <div className="flex items-start justify-between pb-4 mb-4 border-b-2 border-gray-300 dark:border-gray-600">
          {/* Left: logo + business name + address */}
          <div className="flex-1 min-w-0">
            {logoUrl && (
              <img src={logoUrl} alt="logo" className="mb-2 max-h-14 max-w-[120px] object-contain" />
            )}
            <p className="text-sm font-bold text-gray-800 dark:text-gray-100 leading-tight">{business?.name ?? '—'}</p>
            {business?.address && (
              <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 whitespace-pre-line leading-snug max-w-[160px]">{business.address}</p>
            )}
          </div>

          {/* Middle: Tel / VAT / Reg */}
          <div className="flex-1 flex flex-col gap-0.5 text-xs text-gray-500 dark:text-gray-400 pt-1 px-4">
            {business?.phone && <span>Tel: {business.phone}</span>}
            {business?.vat_number && <span>VAT: {business.vat_number}</span>}
            {business?.registration_number && <span>Reg: {business.registration_number}</span>}
            {contacts[0]?.email && <span>{contacts[0].email}</span>}
          </div>

          {/* Right: document title / number / status */}
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <p className="text-2xl font-bold text-gray-800 dark:text-gray-100 tracking-wide uppercase leading-none">
              {isPf ? 'Pro forma invoice' : isCn ? 'Credit note' : 'Invoice'}
            </p>
            {isPf && (
              <p className="text-[10px] font-bold uppercase tracking-wide text-red-600">
                Not a tax invoice
              </p>
            )}
            <p className="text-base font-semibold text-gray-700 dark:text-gray-200">{invoice.invoice_number}</p>
            {invoice.order_number && (
              <p className="text-xs text-gray-500 dark:text-gray-400">Order: {invoice.order_number}</p>
            )}
            <span className={`mt-1 inline-block px-2 py-0.5 rounded text-xs font-semibold uppercase ${getStatusBadgeClass(status)}`}>
              {status}
            </span>
          </div>
        </div>

        {/* ── Bill To / Deliver To ── */}
        <div className="grid grid-cols-2 gap-6 pb-4 mb-4 border-b border-gray-200 dark:border-gray-700">
          <div>
            <p className="mb-1 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Bill To</p>
            <p className="text-xs font-semibold text-gray-800 dark:text-gray-200">{invoice.customer_name}</p>
            {!!business?.vat_number && invoice.customer_vat_number && <p className="text-xs text-gray-500 dark:text-gray-400">VAT: {invoice.customer_vat_number}</p>}
            {invoice.customer_address && <p className="text-xs text-gray-500 dark:text-gray-400 whitespace-pre-line">{invoice.customer_address}</p>}
            {invoice.customer_email && <p className="text-xs text-gray-500 dark:text-gray-400">{invoice.customer_email}</p>}
          </div>
          <div>
            <p className="mb-1 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Deliver To</p>
            {invoice.delivery_address ? (
              <p className="text-xs text-gray-500 dark:text-gray-400 whitespace-pre-line">{invoice.delivery_address}</p>
            ) : (
              <p className="text-xs text-gray-400 dark:text-gray-500 italic">Same as billing address</p>
            )}
            {invoice.delivery_conditions && (
              <p className="mt-1 text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase">
                Delivery: {invoice.delivery_conditions === 'collect' ? 'COLLECT' : 'DELIVER'}
              </p>
            )}
          </div>
        </div>

        {/* ── Dates row ── */}
        <div className="flex flex-wrap gap-x-8 gap-y-1 pb-4 mb-4 border-b border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300">
          <span><span className="text-gray-400 dark:text-gray-500">Issue Date: </span>{formatDate(invoice.issue_date)}</span>
          <span><span className="text-gray-400 dark:text-gray-500">{isPf ? 'Valid until: ' : 'Due Date: '}</span>{formatDate(invoice.due_date)}</span>
          {invoice.terms && (
            <span><span className="text-gray-400 dark:text-gray-500">Terms: </span>{invoice.terms}</span>
          )}
        </div>

        {/* ── Line items table ── */}
        <div className="mb-4">
          {lineItems.length > 0 ? (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600">
                  <th className={`${thClass} w-8 border-r border-gray-200 dark:border-gray-600`}>No.</th>
                  <th className={`${thClass} w-20 border-r border-gray-200 dark:border-gray-600`}>SKU</th>
                  <th className={`${thClass} border-r border-gray-200 dark:border-gray-600`}>Description</th>
                  <th className={`${thClass} text-right border-r border-gray-200 dark:border-gray-600`}>Qty</th>
                  <th className={`${thClass} text-right border-r border-gray-200 dark:border-gray-600`}>Unit Price</th>
                  <th className={`${thClass} text-right`}>Line Total</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((item, idx) => {
                  const qty = Number(item.quantity) || 0;
                  const unitPrice = Number(item.unit_price) || 0;
                  const itemTotal = Number(item.total) ?? qty * unitPrice;
                  return (
                    <tr
                      key={item.id ?? `${item.description}-${idx}`}
                      className={`border border-gray-200 dark:border-gray-700 ${idx % 2 === 1 ? 'bg-gray-50 dark:bg-gray-700/30' : ''}`}
                    >
                      <td className="px-2 py-1 text-gray-400 dark:text-gray-500 border-r border-gray-200 dark:border-gray-600">{idx + 1}</td>
                      <td className="px-2 py-1 text-gray-500 dark:text-gray-400 border-r border-gray-200 dark:border-gray-600">{item.sku ?? '—'}</td>
                      <td className="px-2 py-1 text-gray-800 dark:text-gray-200 border-r border-gray-200 dark:border-gray-600">{item.description}</td>
                      <td className="px-2 py-1 text-right text-green-600 dark:text-green-400 font-medium border-r border-gray-200 dark:border-gray-600">
                        {qty}{item.unit_type === 'hrs' ? ' hrs' : ''}
                      </td>
                      <td className="px-2 py-1 text-right text-gray-700 dark:text-gray-300 border-r border-gray-200 dark:border-gray-600">{formatCurrency(unitPrice, invoice.currency)}</td>
                      <td className="px-2 py-1 text-right text-gray-800 dark:text-gray-200 font-medium">{formatCurrency(itemTotal, invoice.currency)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-gray-400 dark:text-gray-500 py-2">No line items.</p>
          )}
        </div>

        {/* ── Banking + Totals — pushed to bottom ── */}
        <div className="mt-auto pt-4 border-t border-gray-200 dark:border-gray-700 print:break-inside-avoid">
          <div className="grid grid-cols-2 gap-8 items-start print:break-inside-avoid">
            {/* Banking */}
            {bankingDetails.length > 0 ? (
              <div className="text-xs">
                <p className="mb-1.5 font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-xs">Banking Details</p>
                {bankingDetails.map((bd) => (
                  <div key={bd.id} className="mb-3">
                    {bd.label && <p className="font-semibold text-gray-700 dark:text-gray-300 mb-0.5">{bd.label}</p>}
                    <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-gray-600 dark:text-gray-400">
                      <span className="text-gray-400 dark:text-gray-500">Bank</span><span>{bd.bank_name}</span>
                      {bd.account_holder && (<><span className="text-gray-400 dark:text-gray-500">Acc. Holder</span><span>{bd.account_holder}</span></>)}
                      <span className="text-gray-400 dark:text-gray-500">Account No.</span><span>{bd.account_number}</span>
                      {bd.account_type && (<><span className="text-gray-400 dark:text-gray-500">Acc. Type</span><span>{ACCOUNT_TYPES.find((t) => t.value === bd.account_type)?.label ?? bd.account_type}</span></>)}
                      {bd.branch_code && (<><span className="text-gray-400 dark:text-gray-500">Branch Code</span><span>{bd.branch_code}</span></>)}
                      {bd.swift_code && (<><span className="text-gray-400 dark:text-gray-500">SWIFT</span><span>{bd.swift_code}</span></>)}
                    </div>
                  </div>
                ))}
              </div>
            ) : <div />}

            {/* Totals */}
            <div className="text-xs">
              {globalDiscountPercent > 0 && (
                <div className="flex justify-between py-1 border-b border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400">
                  <span>Lines subtotal</span>
                  <span>{formatCurrency(linesSubtotal, invoice.currency)}</span>
                </div>
              )}
              {globalDiscountPercent > 0 && (
                <div className="flex justify-between py-1 border-b border-gray-200 dark:border-gray-600 text-green-600 dark:text-green-400">
                  <span>Discount ({globalDiscountPercent}%)</span>
                  <span>−{formatCurrency(discountAmount, invoice.currency)}</span>
                </div>
              )}
              <div className="flex justify-between py-1 border-b border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal, invoice.currency)}</span>
              </div>
              {taxEnabled && (
                <div className="flex justify-between py-1 border-b border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400">
                  <span>VAT ({vatRate}%)</span>
                  <span>{formatCurrency(vatAmount, invoice.currency)}</span>
                </div>
              )}
              <div className="flex justify-between py-2 mt-1 border-t-2 border-gray-700 dark:border-gray-300 text-sm font-bold text-gray-900 dark:text-gray-100">
                <span>Total</span>
                <span>{formatCurrency(total, invoice.currency)}</span>
              </div>
            </div>
          </div>
        </div>

        {hasNotes && (
          <div className="print-doc-notes pt-4 mt-2 border-t border-gray-200 dark:border-gray-700">
            <p className="mb-2 text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Notes</p>
            <p className="m-0 p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap text-sm">
              {isCn && creditedInvoiceLabel && (
                <>
                  This credit note relates to invoice #{creditedInvoiceLabel}.
                  {invoice.notes?.trim() ? '\n\n' : ''}
                </>
              )}
              {invoice.notes}
            </p>
          </div>
        )}

        {/* ── Footer ── */}
        <div className="print-doc-footer mt-auto pt-6 text-center">
          <p className="text-xs text-gray-300 dark:text-gray-600">Foro by Bobo Softwares (2026)</p>
        </div>
      </div>

      {invoice && business?.id != null && (
        <div ref={attachmentsRef} id="invoice-attachments" className="scroll-mt-4">
          <DocumentAttachments
            businessId={business.id}
            entityType="invoice"
            entityId={invoice.id}
            canWrite={canManageAttachments}
          />
        </div>
      )}

      <AppModal
        isOpen={payLinkOpen}
        onClose={() => setPayLinkOpen(false)}
        title="Paystack payment link"
        subtitle={`${invoice.invoice_number} · one-time checkout for the outstanding balance`}
        size="md"
        buttons={[
          {
            label: 'Copy link',
            variant: 'primary',
            onClick: async () => {
              try {
                await navigator.clipboard.writeText(payLinkUrl);
                toast.success('Payment link copied');
              } catch {
                toast.error('Could not copy — select the link and copy it manually');
              }
            },
          },
          { label: 'Close', onClick: () => setPayLinkOpen(false), variant: 'secondary' },
        ]}
      >
        <div className="space-y-3">
          <AppInputLabeled
            label="Checkout link"
            type="text"
            value={payLinkUrl}
            onChange={() => {}}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Share this link with the customer, or send the invoice by email while a Paystack
            subaccount code is saved in Business Settings to include a Pay online button. Card
            payments settle into your Paystack subaccount and are recorded automatically.
          </p>
        </div>
      </AppModal>

      {!isCn && !isPf && invoice && !inTrash && (
        <CreateRecurringInvoiceModal
          invoice={invoice}
          isOpen={recurringOpen}
          onClose={() => setRecurringOpen(false)}
          onCreated={() => {
            setRecurringOpen(false);
            toast.success('Recurring invoice template created');
            navigate('/app/documents/recurring');
          }}
        />
      )}

      {canSend && (
        <SendInvoiceEmailModal
          invoice={invoice}
          lines={lineItems}
          isOpen={sendOpen}
          onClose={() => setSendOpen(false)}
          onSent={(updated) => {
            setInvoice(updated);
            setSendOpen(false);
          }}
        />
      )}

      {isPf && (
        <AppModal
          isOpen={convertOpen}
          onClose={() => {
            if (!convertBusy) setConvertOpen(false);
          }}
          title="Convert to tax invoice"
          subtitle={`Pro forma ${invoice.invoice_number} → draft invoice`}
          size="md"
          closeOnBackdrop={!convertBusy}
          buttons={[
            {
              label: 'Cancel',
              onClick: () => setConvertOpen(false),
              variant: 'secondary',
              disabled: convertBusy,
            },
            {
              label: 'Convert to invoice',
              onClick: () => void handleConvert(),
              variant: 'primary',
              loading: convertBusy,
              loadingLabel: 'Converting…',
            },
          ]}
        >
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <p>
              This creates a new <strong>draft tax invoice</strong> with the same customer and lines.
              The pro forma stays linked as converted and is never treated as a tax invoice.
            </p>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-900/40">
              <dt className="text-slate-400">Customer</dt>
              <dd className="font-medium text-slate-800 dark:text-slate-100">{invoice.customer_name}</dd>
              <dt className="text-slate-400">Lines</dt>
              <dd>{lineItems.length}</dd>
              <dt className="text-slate-400">Subtotal</dt>
              <dd>{formatCurrency(subtotal, invoice.currency)}</dd>
              <dt className="text-slate-400">VAT</dt>
              <dd>{formatCurrency(vatAmount, invoice.currency)}</dd>
              <dt className="text-slate-400">Total</dt>
              <dd className="font-semibold">{formatCurrency(total, invoice.currency)}</dd>
              <dt className="text-slate-400">Next invoice number</dt>
              <dd className="font-mono">{nextInvoiceNumber ?? 'Allocated on convert'}</dd>
            </dl>
            {convertError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
                {convertError}
              </p>
            )}
          </div>
        </AppModal>
      )}

      {canMarkPaid && (
        <MarkInvoicePaidModal
          invoice={invoice}
          isOpen={payOpen}
          onClose={() => setPayOpen(false)}
          onPaid={() => {
            setPayOpen(false);
            void loadInvoice();
          }}
        />
      )}
    </div>
  );
}

import type { Invoice, InvoiceDocumentKind } from '../types/invoice';

export function normalizeDocumentKind(kind: unknown): InvoiceDocumentKind {
  if (kind === 'credit_note') return 'credit_note';
  if (kind === 'proforma') return 'proforma';
  return 'invoice';
}

export function isCreditNoteInvoice(invoice: Pick<Invoice, 'document_kind'>): boolean {
  return normalizeDocumentKind(invoice.document_kind) === 'credit_note';
}

export function isProformaInvoice(invoice: Pick<Invoice, 'document_kind'>): boolean {
  return normalizeDocumentKind(invoice.document_kind) === 'proforma';
}

/** Effect on accounts receivable: positive increases balance owed, negative reduces it. Pro formas are non-tax/non-AR. */
export function getInvoiceLedgerAmount(invoice: Pick<Invoice, 'document_kind' | 'total'>): number {
  if (isProformaInvoice(invoice)) return 0;
  const t = Number(invoice.total) || 0;
  return isCreditNoteInvoice(invoice) ? -t : t;
}

/** Tailwind classes for `<tr>` rows so credit notes / pro formas read differently from invoices */
export function invoiceTableRowClassName(invoice: Pick<Invoice, 'document_kind'>): string {
  if (isProformaInvoice(invoice)) {
    return 'bg-sky-50 dark:bg-sky-950/30 hover:bg-sky-100/90 dark:hover:bg-sky-900/40';
  }
  return isCreditNoteInvoice(invoice)
    ? 'bg-violet-50 dark:bg-violet-950/40 hover:bg-violet-100/90 dark:hover:bg-violet-900/50'
    : 'hover:bg-slate-50/60 dark:hover:bg-slate-700/40';
}

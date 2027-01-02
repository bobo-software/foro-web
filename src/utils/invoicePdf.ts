import type { Invoice, InvoiceItem } from '../types/invoice';
import { useInvoiceStore } from '../stores/data/InvoiceStore';
import InvoiceService from '../services/invoiceService';
import { isCreditNoteInvoice, isProformaInvoice } from './invoiceLedger';
import type { Business } from '../types/business';
import { getTemplateConfig } from '../types/documentTemplate';
import {
  generateStandardDocumentPdf,
  generateStandardDocumentPdfBlob,
  computePdfTotals,
  type StandardDocumentInput,
} from './pdfTemplates/generateStandardDocumentPdf';
import { useBusinessStore } from '../stores/data/BusinessStore';
import { effectiveInvoiceStatus } from './invoiceLifecycle';
import { resolveBusinessBankingDetailsText } from './businessBankingDetails';

const INVOICE_STATUS_COLORS: Record<string, [number, number, number]> = {
  draft: [100, 100, 100],
  sent: [59, 130, 246],
  paid: [34, 197, 94],
  overdue: [239, 68, 68],
  cancelled: [156, 163, 175],
  converted: [14, 116, 144],
};

export const PROFORMA_WATERMARK = 'PRO FORMA — NOT A TAX INVOICE';
/** Retained as an alias for callers that look up the banner copy. */
export const PROFORMA_NOT_TAX_LABEL = PROFORMA_WATERMARK;

export function isProformaPdf(invoice: Pick<Invoice, 'document_kind'>): boolean {
  return isProformaInvoice(invoice);
}

/** Fetch invoice + line items by id, then download PDF. Use from list view. */
export async function downloadInvoicePdfById(invoiceId: number): Promise<void> {
  const { invoice, items } = await useInvoiceStore.getState().fetchInvoiceWithItems(invoiceId);
  if (!invoice) throw new Error('Invoice not found');
  const business = useBusinessStore.getState().currentBusiness;
  await generateInvoicePdf(invoice, items, business);
}

export function invoicePdfFilename(invoice: Invoice): string {
  const safeNum = String(invoice.invoice_number).replace(/[^\w.-]+/g, '-');
  if (isProformaInvoice(invoice)) return `pro-forma-${safeNum}.pdf`;
  return isCreditNoteInvoice(invoice) ? `credit-note-${safeNum}.pdf` : `invoice-${safeNum}.pdf`;
}

export async function buildInvoicePdfInput(
  invoice: Invoice,
  lineItems: InvoiceItem[],
  business?: Business | null,
  statusOverride?: Invoice['status'],
): Promise<StandardDocumentInput> {
  const isCn = isCreditNoteInvoice(invoice);
  const isPf = isProformaInvoice(invoice);
  let creditedInvoiceNumber: string | null = null;
  if (invoice.credited_invoice_id != null) {
    try {
      const src = await InvoiceService.findById(invoice.credited_invoice_id);
      if (src?.invoice_number) creditedInvoiceNumber = src.invoice_number;
    } catch {
      /* ignore */
    }
  }

  const { subtotal, vatRate, vatAmount, total } = computePdfTotals(
    lineItems,
    invoice.subtotal,
    invoice.tax_rate
  );
  const bankingDetails = await resolveBusinessBankingDetailsText(business);

  const notesParts: string[] = [];
  if (isPf) notesParts.push(`${PROFORMA_WATERMARK}. Not valid for VAT or payment.`);
  if (isCn && creditedInvoiceNumber) {
    notesParts.push(`This credit note relates to invoice #${creditedInvoiceNumber}.`);
  }
  if (invoice.notes?.trim()) notesParts.push(invoice.notes.trim());

  return {
    header: {
      businessName: business?.name || 'Business Name',
      businessAddress: business?.address,
      businessPhone: business?.phone,
      businessVat: business?.vat_number,
      businessReg: business?.registration_number,
      documentTitle: isPf ? 'Pro forma invoice' : isCn ? 'Credit note' : 'Invoice',
      documentNumber: `#${invoice.invoice_number}`,
      orderNumber: invoice.order_number,
      status: statusOverride ?? effectiveInvoiceStatus(invoice),
      statusColors: INVOICE_STATUS_COLORS,
    },
    customer: {
      customerName: invoice.customer_name,
      customerEmail: invoice.customer_email,
      customerAddress: invoice.customer_address,
      customerVat: invoice.customer_vat_number,
      deliveryAddress: invoice.delivery_address,
      deliveryConditions: invoice.delivery_conditions,
    },
    dates: {
      issueDate: invoice.issue_date,
      dueDate: invoice.due_date,
      terms: invoice.terms,
    },
    lineItems: lineItems.map((item) => ({
      sku: item.sku,
      description: item.description,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unit_price),
      total: Number(item.total),
    })),
    totals: {
      subtotal,
      vatRate,
      vatAmount,
      total,
      currency: invoice.currency || 'ZAR',
      bankingDetails: business?.banking_details || bankingDetails,
    },
    notes: notesParts.join('\n\n') || undefined,
    filename: invoicePdfFilename(invoice),
    watermark: isPf ? PROFORMA_WATERMARK : undefined,
    templateOverride: 'classic',
  };
}

/** Invoices always use the classic PDF layout (matches the on-screen invoice view). */
export async function generateInvoicePdf(
  invoice: Invoice,
  lineItems: InvoiceItem[] = [],
  business?: Business | null,
): Promise<void> {
  const base = getTemplateConfig('classic');
  const configOverride = {
    compactTypography: true,
    logoMaxWidth: base.logoMaxWidth * 0.82,
    logoMaxHeight: base.logoMaxHeight * 0.82,
  };
  await generateStandardDocumentPdf(
    await buildInvoicePdfInput(invoice, lineItems, business),
    business,
    configOverride,
  );
}

/** Browser-generated PDF for the send-invoice email. Drafts render as sent. */
export async function generateInvoicePdfBlob(
  invoice: Invoice,
  lineItems: InvoiceItem[] = [],
  business?: Business | null,
  statusOverride: Invoice['status'] = 'sent',
): Promise<Blob> {
  const base = getTemplateConfig('classic');
  const configOverride = {
    compactTypography: true,
    logoMaxWidth: base.logoMaxWidth * 0.82,
    logoMaxHeight: base.logoMaxHeight * 0.82,
  };
  return generateStandardDocumentPdfBlob(
    await buildInvoicePdfInput(invoice, lineItems, business, statusOverride),
    business,
    configOverride,
  );
}

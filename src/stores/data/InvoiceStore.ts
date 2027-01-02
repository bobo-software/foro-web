import { create } from 'zustand';
import InvoiceService from '../../services/invoiceService';
import InvoiceItemService from '../../services/invoiceItemService';
import { useBusinessStore } from './BusinessStore';
import type { Invoice, CreateInvoiceDto, InvoiceItem, MarkInvoicePaidDto } from '../../types/invoice';
import { computeNextDocumentNumber } from '../../utils/documentNumber';
import { computeOrderNumber } from '../../utils/orderNumber';
import { effectiveInvoiceStatus } from '../../utils/invoiceLifecycle';

export type InvoiceLineInput = Omit<InvoiceItem, 'id' | 'invoice_id'> & { item_id?: number };

interface InvoiceState {
  invoices: Invoice[];
  loading: boolean;
  error: string | null;
  fetchInvoices: (params?: {
    status?: string;
    projectId?: number;
    documentKind?: 'invoice' | 'credit_note' | 'proforma';
  }) => Promise<void>;
  removeInvoice: (id: number) => Promise<void>;
  restoreInvoice: (id: number) => Promise<Invoice>;
  addInvoice: (invoice: Invoice) => void;
  fetchInvoiceWithItems: (id: number) => Promise<{ invoice: Invoice | null; items: InvoiceItem[] }>;
  peekNextInvoiceNumber: () => Promise<string>;
  peekNextCreditNoteNumber: () => Promise<string>;
  peekNextProformaNumber: () => Promise<string>;
  convertProformaToInvoice: (proformaId: number) => Promise<{ invoice: Invoice; proforma: Invoice; alreadyConverted: boolean }>;
  peekNextOrderNumber: (
    companyId: number,
    companyName: string,
    issueDate: string,
    isCreditNote: boolean
  ) => Promise<string>;
  createInvoiceWithLines: (header: CreateInvoiceDto, lines: InvoiceLineInput[]) => Promise<number>;
  saveInvoiceWithLines: (
    invoiceId: number,
    header: Partial<CreateInvoiceDto>,
    lines: InvoiceLineInput[]
  ) => Promise<void>;
  markInvoicePaid: (invoiceId: number, input: MarkInvoicePaidDto) => Promise<Invoice>;
  sendInvoiceEmail: (args: {
    invoice: Invoice;
    lines: InvoiceItem[];
    to?: string;
    message?: string;
  }) => Promise<{ to: string; invoice: Invoice }>;
  cancelInvoice: (invoiceId: number) => Promise<Invoice>;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the PDF'));
    reader.readAsDataURL(blob);
  });
}

export const useInvoiceStore = create<InvoiceState>((set, get) => ({
  invoices: [],
  loading: false,
  error: null,

  fetchInvoices: async (params?: {
    status?: string;
    projectId?: number;
    documentKind?: 'invoice' | 'credit_note' | 'proforma';
  }) => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    const where: Record<string, unknown> = {};
    if (businessId != null) where.business_id = businessId;
    if (params?.status && params.status !== 'all') where.status = params.status;
    if (params?.projectId != null) where.project_id = params.projectId;
    if (params?.documentKind) where.document_kind = params.documentKind;
    const finalWhere = Object.keys(where).length > 0 ? where : undefined;
    set({ loading: true, error: null });
    try {
      const data = await InvoiceService.findAll({
        where: finalWhere,
        orderBy: 'issue_date',
        orderDirection: 'DESC',
      });
      set({ invoices: data, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load invoices';
      set({ error: message, loading: false, invoices: [] });
      console.error('Failed to load invoices:', err);
    }
  },

  removeInvoice: async (id: number) => {
    try {
      await InvoiceService.delete(id);
      set({ invoices: get().invoices.filter((inv) => inv.id !== id) });
    } catch (err) {
      throw err;
    }
  },

  restoreInvoice: async (id: number) => {
    const restored = await InvoiceService.restore(id);
    set({ invoices: [restored, ...get().invoices.filter((inv) => inv.id !== id)] });
    return restored;
  },

  addInvoice: (invoice: Invoice) => {
    if (invoice.id != null) set({ invoices: [invoice, ...get().invoices] });
  },

  fetchInvoiceWithItems: async (id: number) => {
    const [invoice, raw] = await Promise.all([
      InvoiceService.findById(id),
      InvoiceItemService.findByInvoiceId(id),
    ]);
    return { invoice, items: Array.isArray(raw) ? raw : [] };
  },

  peekNextInvoiceNumber: async () => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    const where: Record<string, unknown> = { document_kind: 'invoice' };
    if (businessId != null) where.business_id = businessId;
    const rows = await InvoiceService.findAll({ where, includeTrashed: true });
    return computeNextDocumentNumber(rows.map((r) => r.invoice_number ?? ''));
  },

  peekNextCreditNoteNumber: async () => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    const where: Record<string, unknown> = { document_kind: 'credit_note' };
    if (businessId != null) where.business_id = businessId;
    const rows = await InvoiceService.findAll({ where, includeTrashed: true });
    return computeNextDocumentNumber(rows.map((r) => r.invoice_number ?? ''), 'CN-');
  },

  peekNextProformaNumber: async () => {
    const businessId = useBusinessStore.getState().currentBusiness?.id;
    if (businessId == null) return 'PF-0001';
    return InvoiceService.peekNextNumber(businessId, 'proforma');
  },

  convertProformaToInvoice: async (proformaId) => {
    const result = await InvoiceService.convertToInvoice(proformaId);
    set((state) => {
      const hasConverted = state.invoices.some((row) => row.id === result.invoice.id);
      return {
        invoices: [
          ...(hasConverted ? [] : [result.invoice]),
          ...state.invoices.map((row) =>
            row.id === proformaId ? { ...row, ...result.proforma } : row,
          ),
        ],
      };
    });
    return {
      invoice: result.invoice,
      proforma: result.proforma,
      alreadyConverted: result.alreadyConverted,
    };
  },

  peekNextOrderNumber: async (companyId, companyName, issueDate, isCreditNote) => {
    const rows = await InvoiceService.findAll({ where: { company_id: companyId }, includeTrashed: true });
    return computeOrderNumber({
      type: isCreditNote ? 'CN' : 'IN',
      companyName,
      issueDate,
      existingOrderNumbers: rows.map((r) => r.order_number ?? ''),
    });
  },

  createInvoiceWithLines: async (header, lines) => {
    // One atomic API call: the header and its lines either both persist or neither does.
    const created = await InvoiceService.createFull(header, lines);
    const newId = created.id;
    if (newId == null) {
      throw new Error('Invoice was created but no id was returned');
    }
    set((state) => ({
      invoices: state.invoices.some((row) => row.id === newId)
        ? state.invoices
        : [created, ...state.invoices],
    }));
    return newId;
  },

  saveInvoiceWithLines: async (invoiceId, header, lines) => {
    const { items: _drop, ...row } = header;
    // Replace lines before the header while the invoice is still a draft, then save
    // the header (including any status change chosen on the form) last.
    await InvoiceItemService.deleteByInvoiceId(invoiceId);
    if (lines.length) await InvoiceItemService.insertMany(invoiceId, lines);
    const result = await InvoiceService.update(invoiceId, row);
    if (result.invoice?.id != null) {
      const saved = result.invoice;
      set((state) => ({
        invoices: state.invoices.map((item) => (item.id === invoiceId ? { ...item, ...saved } : item)),
      }));
    }
  },

  markInvoicePaid: async (invoiceId, input) => {
    const updated = await InvoiceService.markPaid(invoiceId, input);
    set((state) => ({
      invoices: state.invoices.map((row) => (row.id === invoiceId ? { ...row, ...updated } : row)),
    }));
    return updated;
  },

  sendInvoiceEmail: async ({ invoice, lines, to, message }) => {
    if (invoice.id == null) throw new Error('Save the invoice before sending it');
    const { generateInvoicePdfBlob, invoicePdfFilename } = await import('../../utils/invoicePdf');
    const business = useBusinessStore.getState().currentBusiness;
    const status = effectiveInvoiceStatus(invoice);
    const pdf = await generateInvoicePdfBlob(invoice, lines, business, status === 'draft' ? 'sent' : status);
    const result = await InvoiceService.send(invoice.id, {
      pdfBase64: await blobToBase64(pdf),
      filename: invoicePdfFilename(invoice),
      ...(to?.trim() ? { to: to.trim() } : {}),
      ...(message?.trim() ? { message: message.trim() } : {}),
    });
    set({ invoices: get().invoices.map((row) => (row.id === invoice.id ? { ...row, ...result.invoice } : row)) });
    return { to: result.to, invoice: result.invoice };
  },

  cancelInvoice: async (invoiceId) => {
    const updated = await InvoiceService.cancel(invoiceId);
    set((state) => ({
      invoices: state.invoices.map((row) => (row.id === invoiceId ? { ...row, ...updated } : row)),
    }));
    return updated;
  },
}));

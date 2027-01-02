import { describe, expect, it } from 'vitest';
import type { Invoice, InvoiceItem } from '@/types/invoice';
import {
  PROFORMA_WATERMARK,
  buildInvoicePdfInput,
  invoicePdfFilename,
} from './invoicePdf';

function invoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: 1,
    company_id: 5,
    document_kind: 'invoice',
    invoice_number: '0001',
    customer_name: 'Acme Ltd',
    issue_date: '2026-12-01',
    due_date: '2026-12-31',
    status: 'draft',
    subtotal: 100,
    tax_rate: 15,
    tax_amount: 15,
    total: 115,
    currency: 'ZAR',
    ...overrides,
  };
}

const lines: InvoiceItem[] = [
  { description: 'Consulting', quantity: 1, unit_price: 100, total: 100 },
];

describe('pro forma invoice PDF (UPCOMING-3)', () => {
  it('uses a pro-forma title, filename, notes and non-tax watermark', async () => {
    const pf = invoice({ document_kind: 'proforma', invoice_number: 'PF-0001' });
    const input = await buildInvoicePdfInput(pf, lines, null, 'sent');

    expect(input.header.documentTitle).toBe('Pro forma invoice');
    expect(input.header.documentNumber).toBe('#PF-0001');
    expect(input.filename).toBe('pro-forma-PF-0001.pdf');
    expect(invoicePdfFilename(pf)).toBe('pro-forma-PF-0001.pdf');
    expect(input.watermark).toBe(PROFORMA_WATERMARK);
    expect(input.watermark).toMatch(/NOT A TAX INVOICE/i);
    expect(input.notes).toMatch(/NOT A TAX INVOICE/i);
  });

  it('leaves normal invoices unchanged', async () => {
    const inv = invoice();
    const input = await buildInvoicePdfInput(inv, lines, null, 'sent');
    expect(input.header.documentTitle).toBe('Invoice');
    expect(input.filename).toBe('invoice-0001.pdf');
    expect(input.watermark).toBeUndefined();
  });
});

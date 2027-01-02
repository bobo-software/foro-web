import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Invoice, InvoiceItem } from '@/types/invoice';

const hoisted = vi.hoisted(() => ({
  invoice: null as Invoice | null,
  items: [] as InvoiceItem[],
  convert: vi.fn(),
  peekNextNumber: vi.fn(async () => '0032'),
  findById: vi.fn(async () => null as Invoice | null),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('../../stores/data/BusinessStore', () => ({
  useBusinessStore: (sel: (s: { currentBusiness: { id: number; name: string } }) => unknown) =>
    sel({ currentBusiness: { id: 7, name: 'Bobo Software' } }),
}));

vi.mock('../../stores/data/BusinessDocumentContextStore', () => ({
  useBusinessDocumentContextStore: (sel: (s: Record<string, unknown>) => unknown) =>
    sel({
      bankingDetails: [],
      contacts: [],
      loadForCurrentBusiness: vi.fn(async () => undefined),
    }),
}));

vi.mock('../../hooks/useBusinessRole', () => ({
  useCanManagePayroll: () => ({ canManage: true }),
}));

vi.mock('../../services/storageService', () => ({
  default: { getFileDownloadUrl: vi.fn(async () => null) },
}));

vi.mock('../../services/invoiceService', () => ({
  default: {
    findById: hoisted.findById,
    peekNextNumber: hoisted.peekNextNumber,
    createPaystackLink: vi.fn(),
  },
}));

vi.mock('./DocumentAttachments', () => ({
  DocumentAttachments: () => null,
}));

vi.mock('react-hot-toast', () => ({
  __esModule: true,
  default: { success: hoisted.toastSuccess, error: hoisted.toastError },
}));

vi.mock('../../stores/data/InvoiceStore', () => ({
  useInvoiceStore: {
    getState: () => ({
      fetchInvoiceWithItems: async () => ({ invoice: hoisted.invoice, items: hoisted.items }),
      convertProformaToInvoice: hoisted.convert,
      removeInvoice: vi.fn(),
      restoreInvoice: vi.fn(),
      cancelInvoice: vi.fn(),
    }),
  },
}));

import { InvoiceDetail } from './InvoiceDetail';

function proforma(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: 1,
    document_kind: 'proforma',
    invoice_number: 'PF-0001',
    customer_name: 'Prospect Ltd',
    customer_email: 'prospect@test',
    issue_date: '2026-12-01',
    due_date: '2026-12-31',
    status: 'draft',
    subtotal: 1000,
    tax_rate: 15,
    tax_amount: 150,
    total: 1150,
    currency: 'ZAR',
    ...overrides,
  };
}

const items: InvoiceItem[] = [
  { id: 1, invoice_id: 1, description: 'Consulting', quantity: 1, unit_price: 1000, total: 1000 },
];

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={['/app/invoices/1']}>
      <Routes>
        <Route path="/app/invoices/1" element={<InvoiceDetail invoiceId={1} onDelete={() => {}} />} />
        <Route path="/app/invoices/55" element={<div>Converted draft invoice page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('InvoiceDetail pro forma (UPCOMING-3)', () => {
  beforeEach(() => {
    hoisted.invoice = proforma();
    hoisted.items = items;
    hoisted.convert.mockReset();
    hoisted.peekNextNumber.mockClear();
    hoisted.findById.mockReset().mockResolvedValue(null);
    hoisted.toastSuccess.mockReset();
    hoisted.toastError.mockReset();
  });

  it('shows a non-tax banner and hides paid/credit-note/payment actions', async () => {
    renderDetail();

    expect(await screen.findByText('Pro forma invoice PF-0001')).toBeInTheDocument();
    expect(screen.getByText(/PRO FORMA — NOT A TAX INVOICE/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send pro forma/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /convert to invoice/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel pro forma/i })).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /invoice has been paid/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /create credit note/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /make recurring/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /payment link/i })).not.toBeInTheDocument();
  });

  it('shows the converted invoice link and hides conversion once converted', async () => {
    hoisted.invoice = proforma({ status: 'converted', converted_invoice_id: 55 });
    hoisted.findById.mockResolvedValue({
      ...proforma({ id: 55, document_kind: 'invoice', invoice_number: '0032', status: 'draft' }),
    });
    renderDetail();

    expect(await screen.findByText('Converted to')).toBeInTheDocument();
    const link = await screen.findByRole('link', { name: 'invoice 0032' });
    expect(link).toHaveAttribute('href', '/app/invoices/55');
    expect(screen.queryByRole('button', { name: /convert to invoice/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });

  it('confirms and converts, then navigates to the new draft invoice without a duplicate call', async () => {
    const convertedInvoice = {
      ...proforma({ id: 55, document_kind: 'invoice', invoice_number: '0032', status: 'draft' }),
    };
    hoisted.convert.mockResolvedValue({
      invoice: convertedInvoice,
      proforma: proforma({ status: 'converted', converted_invoice_id: 55 }),
      alreadyConverted: false,
    });
    renderDetail();
    await screen.findByText('Pro forma invoice PF-0001');

    fireEvent.click(screen.getByRole('button', { name: /convert to invoice/i }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(hoisted.peekNextNumber).toHaveBeenCalledWith(7, 'invoice'));
    expect(within(dialog).getByText('0032')).toBeInTheDocument();
    expect(within(dialog).getByText('Prospect Ltd')).toBeInTheDocument();

    const confirm = within(dialog).getByRole('button', { name: /convert to invoice/i });
    fireEvent.click(confirm);
    // Second click while busy must not start another conversion.
    fireEvent.click(confirm);

    expect(await screen.findByText('Converted draft invoice page')).toBeInTheDocument();
    expect(hoisted.convert).toHaveBeenCalledTimes(1);
    expect(hoisted.toastSuccess).toHaveBeenCalledWith(
      'Pro forma PF-0001 converted to invoice 0032',
    );
  });
});

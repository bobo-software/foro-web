import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { Invoice } from '@/types/invoice';

const hoisted = vi.hoisted(() => ({
  fetchInvoices: vi.fn(async () => undefined),
  invoices: [] as Invoice[],
}));

vi.mock('@/stores/data/BusinessStore', () => ({
  useBusinessStore: (sel: (s: { currentBusiness: { id: number } }) => unknown) =>
    sel({ currentBusiness: { id: 7 } }),
}));

vi.mock('@/stores/data/InvoiceStore', () => ({
  useInvoiceStore: () => ({
    invoices: hoisted.invoices,
    loading: false,
    error: null,
    fetchInvoices: hoisted.fetchInvoices,
  }),
}));

vi.mock('@/hooks', () => ({
  useAutoRefresh: vi.fn(),
  useProjectId: () => null,
}));

import { InvoiceList } from './InvoiceList';

function invoice(overrides: Partial<Invoice>): Invoice {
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
    tax_total: 0,
    total: 100,
    currency: 'ZAR',
    ...overrides,
  } as Invoice;
}

describe('InvoiceList pro forma tab (UPCOMING-3)', () => {
  beforeEach(() => {
    hoisted.fetchInvoices.mockClear();
    hoisted.invoices = [
      invoice({ id: 1, invoice_number: '0001', customer_name: 'Tax Customer' }),
      invoice({ id: 2, document_kind: 'credit_note', invoice_number: 'CN-0001', customer_name: 'Credit Customer' }),
      invoice({
        id: 3,
        document_kind: 'proforma',
        invoice_number: 'PF-0001',
        customer_name: 'Prospect Ltd',
        status: 'draft',
      }),
      invoice({
        id: 4,
        document_kind: 'proforma',
        invoice_number: 'PF-0002',
        customer_name: 'Converted Co',
        status: 'converted',
        converted_invoice_id: 1,
      }),
    ];
  });

  it('requests and lists only pro forma invoices, with PF badge and converted link', () => {
    render(
      <MemoryRouter>
        <InvoiceList documentKind="proforma" />
      </MemoryRouter>,
    );

    expect(hoisted.fetchInvoices).toHaveBeenCalledWith({
      status: 'all',
      documentKind: 'proforma',
    });
    expect(screen.getByText('PF-0001')).toBeInTheDocument();
    expect(screen.getByText('PF-0002')).toBeInTheDocument();
    expect(screen.getByText('Prospect Ltd')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Invoice #1' })).toHaveAttribute(
      'href',
      '/app/invoices/1',
    );
    expect(screen.queryByText('Tax Customer')).not.toBeInTheDocument();
    expect(screen.queryByText('Credit Customer')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /new pro forma/i })).toHaveAttribute(
      'href',
      '/app/invoices/create?proforma=1',
    );
  });

  it('keeps pro forma invoices out of the tax-invoice and credit-note lists', () => {
    const { unmount } = render(
      <MemoryRouter>
        <InvoiceList documentKind="invoice" />
      </MemoryRouter>,
    );
    expect(hoisted.fetchInvoices).toHaveBeenCalledWith({ status: 'all' });
    expect(screen.getByText('Tax Customer')).toBeInTheDocument();
    expect(screen.queryByText('Prospect Ltd')).not.toBeInTheDocument();
    expect(screen.queryByText('Converted Co')).not.toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter>
        <InvoiceList documentKind="credit_note" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Credit Customer')).toBeInTheDocument();
    expect(screen.queryByText('Prospect Ltd')).not.toBeInTheDocument();
  });
});

import { describe, expect, it } from 'vitest';
import { computeFinancials } from './DashboardStore';
import type { Invoice } from '@/types/invoice';

function invoice(overrides: Partial<Invoice>): Invoice {
  return {
    id: 1,
    business_id: 1,
    company_id: 1,
    invoice_number: '0001',
    customer_name: 'Customer',
    issue_date: '2026-12-01',
    due_date: '2026-12-31',
    status: 'sent',
    subtotal: 0,
    tax_rate: 0,
    tax_amount: 0,
    total: 0,
    currency: 'ZAR',
    document_kind: 'invoice',
    ...overrides,
  } as Invoice;
}

describe('computeFinancials (FORO-17)', () => {
  it('matches the aged receivables after a payment and a credit note', () => {
    const invoices = [
      invoice({ id: 1, total: 1500, status: 'paid' }),
      invoice({ id: 2, total: 1950, status: 'sent', due_date: '2026-11-01' }),
      invoice({ id: 3, total: 230, status: 'sent', document_kind: 'credit_note' }),
    ];
    const receivables = {
      currency: 'ZAR',
      total: 1720,
      current: 0,
      d1_30: 1720,
      d31_60: 0,
      d61_90: 0,
      d90_plus: 0,
    };

    expect(computeFinancials(invoices, receivables)).toEqual({
      totalBilled: 3220,
      totalPaid: 1500,
      outstanding: 1720,
      overdue: 1720,
    });
  });

  it('uses the aged totals instead of raw invoice status for outstanding/overdue', () => {
    const invoices = [invoice({ id: 1, total: 3450, status: 'sent' })];
    const receivables = {
      currency: 'ZAR',
      total: 500,
      current: 500,
      d1_30: 0,
      d31_60: 0,
      d61_90: 0,
      d90_plus: 0,
    };
    const result = computeFinancials(invoices, receivables);
    expect(result.outstanding).toBe(500);
    expect(result.overdue).toBe(0);
    expect(result.totalPaid).toBe(2950);
  });

  it('falls back to status-based figures when the aged report is unavailable', () => {
    const invoices = [
      invoice({ id: 1, total: 1000, status: 'paid' }),
      invoice({ id: 2, total: 500, status: 'sent', due_date: '2026-11-01', issue_date: '2026-10-01' }),
      invoice({ id: 3, total: 100, status: 'draft' }),
    ];
    expect(computeFinancials(invoices)).toEqual({
      totalBilled: 1500,
      totalPaid: 1000,
      outstanding: 500,
      overdue: 500,
    });
  });
});

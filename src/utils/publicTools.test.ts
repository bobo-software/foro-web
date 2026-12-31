import { describe, expect, it } from 'vitest';
import { calculateInvoiceTemplateTotals, calculateVat } from './publicTools';

describe('calculateVat', () => {
  it('adds 15% VAT to an exclusive amount', () => {
    expect(calculateVat(100, 15, 'add')).toEqual({ excl: 100, vat: 15, incl: 115 });
  });

  it('extracts VAT from an inclusive amount', () => {
    expect(calculateVat(115, 15, 'remove')).toEqual({ excl: 100, vat: 15, incl: 115 });
  });

  it('handles zero and invalid values safely', () => {
    expect(calculateVat(0, 15, 'add')).toEqual({ excl: 0, vat: 0, incl: 0 });
    expect(calculateVat(Number.NaN, 15, 'add')).toEqual({ excl: 0, vat: 0, incl: 0 });
    expect(calculateVat(100, 0, 'add')).toEqual({ excl: 100, vat: 0, incl: 100 });
  });
});

describe('calculateInvoiceTemplateTotals', () => {
  it('totals multiple lines and adds VAT when enabled', () => {
    const totals = calculateInvoiceTemplateTotals(
      [
        { description: 'Design work', quantity: 2, unitPrice: 500 },
        { description: 'Hosting', quantity: 1, unitPrice: 150 },
      ],
      true,
      15,
    );
    expect(totals).toEqual({ subtotal: 1150, vat: 172.5, total: 1322.5 });
  });

  it('omits VAT when disabled and ignores invalid quantities', () => {
    const totals = calculateInvoiceTemplateTotals(
      [
        { description: 'Work', quantity: 0, unitPrice: 500 },
        { description: 'Work', quantity: 1, unitPrice: 200 },
      ],
      false,
    );
    expect(totals).toEqual({ subtotal: 200, vat: 0, total: 200 });
  });
});

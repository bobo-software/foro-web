import { describe, expect, it } from 'vitest';
import type { VatReport } from '../types/vatReport';
import { buildVat201Csv, vatReportFilename } from './vatReportCsv';

const report: VatReport = {
  businessId: 1,
  periodStart: '2026-12-01',
  periodEnd: '2026-12-31',
  generatedAt: '2026-12-31T00:00:00.000Z',
  vatRegistered: true,
  currency: 'ZAR',
  output: {
    net: 1000,
    vat: 150,
    gross: 1150,
    byCode: [
      { code: 'standard', net: 1000, vat: 150, gross: 1150, documents: 1 },
      { code: 'zero', net: 0, vat: 0, gross: 0, documents: 0 },
      { code: 'exempt', net: 0, vat: 0, gross: 0, documents: 0 },
      { code: 'out_of_scope', net: 0, vat: 0, gross: 0, documents: 0 },
    ],
  },
  input: {
    net: 400,
    vat: 60,
    gross: 460,
    byCode: [
      { code: 'standard', net: 400, vat: 60, gross: 460, documents: 1 },
      { code: 'zero', net: 0, vat: 0, gross: 0, documents: 0 },
      { code: 'exempt', net: 0, vat: 0, gross: 0, documents: 0 },
      { code: 'out_of_scope', net: 0, vat: 0, gross: 0, documents: 0 },
    ],
  },
  vat201: {
    salesStandardNet: 1000,
    outputVatStandard: 150,
    salesZeroRated: 0,
    salesExempt: 0,
    salesOutOfScope: 0,
    totalSupplies: 1000,
    totalOutputVat: 150,
    purchasesStandardNet: 400,
    inputVatStandard: 60,
    purchasesZeroRated: 0,
    purchasesExempt: 0,
    purchasesOutOfScope: 0,
    totalInputVat: 60,
    vatPayable: 90,
  },
  warnings: [],
};

describe('VAT report CSV', () => {
  it('writes VAT201-shaped fields and net VAT payable', () => {
    const csv = buildVat201Csv(report);
    expect(csv.split('\r\n')[0]).toBe('Field,Description,Amount,Notes');
    expect(csv).toContain('NOT a SARS eFiling upload file');
    expect(csv).toContain('20,VAT payable / (refundable) (field 13 − field 19),90.00');
    expect(csv).toContain('4,Output VAT on field 1,150.00');
    expect(csv).toContain('1A,Standard rate supplies — capital goods and/or services (VAT inclusive),0.00');
    expect(csv).toContain('Period,2026-12-01 to 2026-12-31,,');
  });

  it('uses a period filename', () => {
    expect(vatReportFilename('2026-12-01', '2026-12-31')).toBe(
      'foro-vat201-working-paper-2026-12-01-to-2026-12-31.csv',
    );
  });
});

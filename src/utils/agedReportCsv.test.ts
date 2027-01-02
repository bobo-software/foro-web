import { describe, expect, it } from 'vitest';
import { agedReportFilename, buildAgedReportCsv } from './agedReportCsv';
import { agedOverdueTotal, primaryCurrencyTotal } from './agedReport';
import type { AgedReport } from '../types/agedReport';

const report: AgedReport = {
  businessId: 1,
  asOf: '2026-12-29',
  generatedAt: '2026-12-29T10:00:00.000Z',
  buckets: ['current', 'd1_30', 'd31_60', 'd61_90', 'd90_plus'],
  debtors: {
    rows: [
      {
        key: 'id:5|ZAR',
        partyId: 5,
        name: 'Acme, Ltd',
        currency: 'ZAR',
        current: 100,
        d1_30: 50,
        d31_60: 0,
        d61_90: 0,
        d90_plus: 25,
        total: 175,
        documents: [],
      },
    ],
    currencyTotals: [
      {
        currency: 'ZAR',
        current: 100,
        d1_30: 50,
        d31_60: 0,
        d61_90: 0,
        d90_plus: 25,
        total: 175,
      },
    ],
  },
  creditors: {
    rows: [],
    currencyTotals: [
      {
        currency: 'USD',
        current: 10,
        d1_30: 0,
        d31_60: 0,
        d61_90: 0,
        d90_plus: 5,
        total: 15,
      },
    ],
  },
};

describe('buildAgedReportCsv', () => {
  it('writes bucket columns, quoted party names and totals for both sides', () => {
    const csv = buildAgedReportCsv(report);
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('Type,Party,Currency,Current,1–30 days,31–60 days,61–90 days,90+ days,Total');
    expect(lines[1]).toBe('Debtor,"Acme, Ltd",ZAR,100.00,50.00,0.00,0.00,25.00,175.00');
    expect(lines[2]).toBe('Debtor,Total,ZAR,100.00,50.00,0.00,0.00,25.00,175.00');
    expect(lines[3]).toBe('Creditor,Total,USD,10.00,0.00,0.00,0.00,5.00,15.00');
  });

  it('uses a dated filename', () => {
    expect(agedReportFilename('2026-12-29')).toBe('foro-aged-debtors-creditors-2026-12-29.csv');
  });
});

describe('aged report helpers', () => {
  it('sums overdue buckets and picks the ZAR total first', () => {
    const total = primaryCurrencyTotal(report.debtors);
    expect(total?.currency).toBe('ZAR');
    expect(total && agedOverdueTotal(total)).toBe(75);
  });
});

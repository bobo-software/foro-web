import { describe, expect, it } from 'vitest';
import type { CashFlowForecast } from '../types/cashFlowForecast';
import { buildCashFlowForecastCsv, cashFlowForecastFilename } from './cashFlowForecastCsv';

const forecast = {
  startDate: '2026-01-05',
  endDate: '2026-04-05',
  scenario: 'expected',
  currency: 'ZAR',
  openingCash: 50500,
  closingCash: 32050,
  minimumCash: 31450,
  totalInflows: 31050,
  totalOutflows: 49500,
  netChange: -18450,
  belowZeroWeeks: [],
  warnings: [],
  notes: [],
  cashAccounts: [],
  bySource: [],
  parameters: {
    weeks: 13,
    scenario: 'expected',
    scenarioLabel: 'Expected',
    scenarioDescription: '',
    historicalCollectionLagDays: 4,
    collectionDelayDays: 0,
    effectiveCollectionLagDays: 4,
    collectionRate: 1,
    outflowBufferPct: 0,
  },
  weeks: [
    {
      week: 1,
      weekStart: '2026-01-05',
      weekEnd: '2026-01-11',
      openingCash: 50500,
      inflows: 5750,
      outflows: 7000,
      net: -1250,
      closingCash: 49250,
      belowZero: false,
      inflowItems: [],
      outflowItems: [],
    },
    {
      week: 2,
      weekStart: '2026-01-12',
      weekEnd: '2026-01-18',
      openingCash: 49250,
      inflows: 0,
      outflows: 60000,
      net: -60000,
      closingCash: -10750,
      belowZero: true,
      inflowItems: [],
      outflowItems: [],
    },
  ],
} as unknown as CashFlowForecast;

describe('cashFlowForecastCsv', () => {
  it('builds one CSV row per week with closing cash and below-zero flag', () => {
    const csv = buildCashFlowForecastCsv(forecast);
    const lines = csv.split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      'Week,Week start,Week end,Opening cash,Inflows,Outflows,Net,Closing cash,Below zero',
    );
    expect(lines[1]).toBe('1,2026-01-05,2026-01-11,50500.00,5750.00,7000.00,-1250.00,49250.00,no');
    expect(lines[2]).toBe(
      '2,2026-01-12,2026-01-18,49250.00,0.00,60000.00,-60000.00,-10750.00,yes',
    );
  });

  it('names the file with start date and scenario', () => {
    expect(cashFlowForecastFilename(forecast)).toBe(
      'foro-cash-flow-forecast-2026-01-05-expected.csv',
    );
  });
});

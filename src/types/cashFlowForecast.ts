export type ForecastScenario = 'best' | 'expected' | 'worst';

export type ForecastSource =
  | 'invoice'
  | 'recurring_invoice'
  | 'bill'
  | 'subscription'
  | 'payroll'
  | 'payroll_tax'
  | 'vat'
  | 'provisional_tax';

export interface ForecastItem {
  date: string;
  source: ForecastSource;
  direction: 'inflow' | 'outflow';
  label: string;
  amount: number;
}

export interface ForecastWeek {
  week: number;
  weekStart: string;
  weekEnd: string;
  openingCash: number;
  inflows: number;
  outflows: number;
  net: number;
  closingCash: number;
  belowZero: boolean;
  inflowItems: ForecastItem[];
  outflowItems: ForecastItem[];
}

export interface ForecastWarning {
  week: number;
  weekStart: string;
  weekEnd: string;
  closingCash: number;
  shortfall: number;
  message: string;
}

export interface ForecastSourceTotal {
  source: ForecastSource;
  direction: 'inflow' | 'outflow';
  label: string;
  amount: number;
  count: number;
}

export interface ForecastCashAccount {
  accountId: number;
  code: string;
  name: string;
  balance: number;
}

export interface CashFlowForecast {
  businessId: number;
  startDate: string;
  endDate: string;
  generatedAt: string;
  currency: string;
  scenario: ForecastScenario;
  parameters: {
    weeks: number;
    scenario: ForecastScenario;
    scenarioLabel: string;
    scenarioDescription: string;
    historicalCollectionLagDays: number;
    collectionDelayDays: number;
    effectiveCollectionLagDays: number;
    collectionRate: number;
    outflowBufferPct: number;
  };
  openingCash: number;
  closingCash: number;
  minimumCash: number;
  totalInflows: number;
  totalOutflows: number;
  netChange: number;
  belowZeroWeeks: number[];
  warnings: ForecastWarning[];
  notes: string[];
  cashAccounts: ForecastCashAccount[];
  bySource: ForecastSourceTotal[];
  weeks: ForecastWeek[];
}

export interface CashFlowForecastQuery {
  startDate?: string;
  weeks?: number;
  scenario?: ForecastScenario;
  collectionDelayDays?: number;
}

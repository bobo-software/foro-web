import type { CashFlowForecast } from '../types/cashFlowForecast';
import { buildCsvLines } from './csvDownload';

export function cashFlowForecastFilename(
  forecast: Pick<CashFlowForecast, 'startDate' | 'scenario'>,
): string {
  return `foro-cash-flow-forecast-${forecast.startDate}-${forecast.scenario}.csv`;
}

export function buildCashFlowForecastCsv(forecast: CashFlowForecast): string {
  return buildCsvLines(
    [
      'Week',
      'Week start',
      'Week end',
      'Opening cash',
      'Inflows',
      'Outflows',
      'Net',
      'Closing cash',
      'Below zero',
    ],
    forecast.weeks.map((week) => [
      week.week,
      week.weekStart,
      week.weekEnd,
      week.openingCash.toFixed(2),
      week.inflows.toFixed(2),
      week.outflows.toFixed(2),
      week.net.toFixed(2),
      week.closingCash.toFixed(2),
      week.belowZero ? 'yes' : 'no',
    ]),
  );
}

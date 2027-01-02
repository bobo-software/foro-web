import { foroApiClient } from '../backend';
import type {
  CashFlowForecast,
  CashFlowForecastQuery,
} from '../types/cashFlowForecast';

const BASE = '/api/v1/reports/cash-flow-forecast';

class CashFlowForecastService {
  async getForecast(
    businessId: number,
    params: CashFlowForecastQuery = {},
  ): Promise<CashFlowForecast> {
    const query: Record<string, string | number> = { businessId };
    if (params.startDate) query.startDate = params.startDate;
    if (params.weeks != null) query.weeks = params.weeks;
    if (params.scenario) query.scenario = params.scenario;
    if (params.collectionDelayDays != null) query.collectionDelayDays = params.collectionDelayDays;
    const response = await foroApiClient.get<CashFlowForecast>(BASE, query);
    return response.data;
  }
}

export const cashFlowForecastService = new CashFlowForecastService();
export default cashFlowForecastService;

import { foroApiClient } from '../backend';
import type {
  FxRate,
  FxRevaluationPostResult,
  FxRevaluationPreview,
  FxSettings,
} from '../types/fx';

const BASE = '/api/v1/fx';

class FxService {
  static async getSettings(businessId: number): Promise<FxSettings> {
    const res = await foroApiClient.get<FxSettings>(`${BASE}/settings`, { businessId });
    return res.data;
  }

  static async setBaseCurrency(businessId: number, baseCurrency: string): Promise<FxSettings> {
    const res = await foroApiClient.put<FxSettings>(`${BASE}/settings`, {
      businessId,
      baseCurrency,
    });
    return res.data;
  }

  static async listRates(
    businessId: number,
    filters: { fromCurrency?: string; toCurrency?: string; fromDate?: string; toDate?: string } = {},
  ): Promise<FxRate[]> {
    const res = await foroApiClient.get<FxRate[]>(`${BASE}/rates`, {
      businessId,
      ...filters,
    });
    return res.data ?? [];
  }

  static async saveRate(input: {
    businessId: number;
    fromCurrency: string;
    toCurrency: string;
    rate: number | string;
    rateDate: string;
    source?: string | null;
  }): Promise<FxRate> {
    const res = await foroApiClient.post<FxRate>(`${BASE}/rates`, input);
    return res.data;
  }

  static async previewRevaluation(businessId: number, asOf: string): Promise<FxRevaluationPreview> {
    const res = await foroApiClient.get<FxRevaluationPreview>(`${BASE}/revaluation/preview`, {
      businessId,
      asOf,
    });
    return res.data;
  }

  static async postRevaluation(businessId: number, asOf: string): Promise<FxRevaluationPostResult> {
    const res = await foroApiClient.post<FxRevaluationPostResult>(`${BASE}/revaluation`, {
      businessId,
      asOf,
    });
    return res.data;
  }
}

export default FxService;

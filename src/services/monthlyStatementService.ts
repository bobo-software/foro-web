import { foroApiClient } from '@/backend';
import type {
  MonthlyStatementDelivery,
  MonthlyStatementSettings,
  UpdateMonthlyStatementSettingsInput,
} from '@/types/monthlyStatement';

const BASE = '/api/v1/monthly-statements';

class MonthlyStatementService {
  async getSettings(businessId: number): Promise<MonthlyStatementSettings> {
    const response = await foroApiClient.get<MonthlyStatementSettings>(`${BASE}/settings`, {
      businessId,
    });
    return response.data;
  }

  async updateSettings(
    input: UpdateMonthlyStatementSettingsInput,
  ): Promise<MonthlyStatementSettings> {
    const response = await foroApiClient.put<MonthlyStatementSettings>(
      `${BASE}/settings`,
      input,
    );
    return response.data;
  }

  async listDeliveries(businessId: number): Promise<MonthlyStatementDelivery[]> {
    const response = await foroApiClient.get<MonthlyStatementDelivery[]>(
      `${BASE}/deliveries`,
      { businessId, limit: 50 },
    );
    return response.data ?? [];
  }
}

export const monthlyStatementService = new MonthlyStatementService();
export default monthlyStatementService;

import { foroApiClient } from '../backend';
import type {
  DunningReminder,
  DunningSettings,
  UpdateDunningSettingsInput,
} from '../types/dunning';

const SETTINGS = '/api/v1/dunning/settings';
const REMINDERS = '/api/v1/dunning/reminders';

class DunningService {
  async getSettings(businessId: number): Promise<DunningSettings> {
    const response = await foroApiClient.get<DunningSettings>(SETTINGS, { businessId });
    return response.data;
  }

  async updateSettings(input: UpdateDunningSettingsInput): Promise<DunningSettings> {
    const response = await foroApiClient.put<DunningSettings>(SETTINGS, input);
    return response.data;
  }

  async listReminders(businessId: number, limit = 100): Promise<DunningReminder[]> {
    const response = await foroApiClient.get<DunningReminder[]>(REMINDERS, {
      businessId,
      limit,
    });
    return response.data ?? [];
  }
}

export const dunningService = new DunningService();
export default dunningService;

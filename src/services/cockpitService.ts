import { foroApiClient } from '../backend';
import type { OwnerCockpit } from '../types/cockpit';

const BASE = '/api/v1/reports/cockpit';

class CockpitService {
  static async getCockpit(businessId: number, asOf?: string): Promise<OwnerCockpit> {
    const res = await foroApiClient.get<OwnerCockpit>(BASE, {
      businessId,
      ...(asOf ? { asOf } : {}),
    });
    return res.data;
  }
}

export default CockpitService;

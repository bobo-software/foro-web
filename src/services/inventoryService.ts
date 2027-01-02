import { foroApiClient } from '../backend';
import type { InventoryValuationReport, StockMovement } from '../types/inventory';

class InventoryService {
  static async getValuation(businessId: number): Promise<InventoryValuationReport> {
    const res = await foroApiClient.get<InventoryValuationReport>('/api/v1/reports/inventory', {
      businessId,
    });
    return res.data;
  }

  static async listMovements(
    businessId: number,
    params: { itemId?: number; limit?: number } = {},
  ): Promise<StockMovement[]> {
    const res = await foroApiClient.get<StockMovement[]>('/api/v1/inventory/movements', {
      businessId,
      ...params,
    });
    return res.data ?? [];
  }
}

export default InventoryService;

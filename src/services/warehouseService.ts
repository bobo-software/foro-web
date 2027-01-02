import { foroApiClient } from '../backend';
import type { StockLevel, Warehouse, WarehouseInput } from '../types/warehouse';

const BASE = '/api/v1/warehouses';

interface ApiWarehouseRow {
  id: number;
  businessId: number;
  name: string;
  code: string | null;
  address: string | null;
  isDefault: boolean;
  isActive: boolean;
}

interface ApiStockLevelRow {
  id: number;
  businessId: number;
  warehouseId: number;
  stockItemId: number;
  quantity: number;
  reorderLevel: number;
  warehouseName?: string;
  itemName?: string;
}

function fromApiWarehouse(row: ApiWarehouseRow): Warehouse {
  return {
    id: row.id,
    business_id: row.businessId,
    name: row.name,
    code: row.code,
    address: row.address,
    is_default: row.isDefault,
    is_active: row.isActive,
  };
}

function fromApiStockLevel(row: ApiStockLevelRow): StockLevel {
  return {
    id: row.id,
    business_id: row.businessId,
    warehouse_id: row.warehouseId,
    stock_item_id: row.stockItemId,
    quantity: row.quantity,
    reorder_level: row.reorderLevel,
    warehouse_name: row.warehouseName,
    item_name: row.itemName,
  };
}

export class WarehouseService {
  static async list(businessId: number): Promise<Warehouse[]> {
    const response = await foroApiClient.get<ApiWarehouseRow[]>(BASE, { businessId });
    return (response.data ?? []).map(fromApiWarehouse);
  }

  static async create(input: WarehouseInput): Promise<Warehouse> {
    const response = await foroApiClient.post<ApiWarehouseRow>(BASE, {
      businessId: input.business_id,
      name: input.name,
      code: input.code ?? undefined,
      address: input.address ?? undefined,
    });
    return fromApiWarehouse(response.data);
  }

  static async update(
    id: number,
    input: Partial<WarehouseInput> & { business_id: number; is_active?: boolean }
  ): Promise<Warehouse> {
    const response = await foroApiClient.put<ApiWarehouseRow>(`${BASE}/${id}`, {
      businessId: input.business_id,
      ...(input.name !== undefined && { name: input.name }),
      ...(input.code !== undefined && { code: input.code }),
      ...(input.address !== undefined && { address: input.address }),
      ...(input.is_active !== undefined && { isActive: input.is_active }),
    });
    return fromApiWarehouse(response.data);
  }

  static async remove(id: number, businessId: number): Promise<void> {
    await foroApiClient.delete(`${BASE}/${id}?businessId=${businessId}`);
  }

  static async listStockLevels(
    businessId: number,
    filters?: { warehouseId?: number; stockItemId?: number }
  ): Promise<StockLevel[]> {
    const response = await foroApiClient.get<ApiStockLevelRow[]>(`${BASE}/stock-levels`, {
      businessId,
      ...(filters?.warehouseId != null && { warehouseId: filters.warehouseId }),
      ...(filters?.stockItemId != null && { stockItemId: filters.stockItemId }),
    });
    return (response.data ?? []).map(fromApiStockLevel);
  }

  static async setStockLevel(
    warehouseId: number,
    stockItemId: number,
    input: { business_id: number; quantity: number; reorder_level?: number }
  ): Promise<{ warehouseId: number; stockItemId: number; quantity: number; totalQuantity: number }> {
    const response = await foroApiClient.put<{
      warehouseId: number;
      stockItemId: number;
      quantity: number;
      totalQuantity: number;
    }>(`${BASE}/${warehouseId}/stock-levels/${stockItemId}`, {
      businessId: input.business_id,
      quantity: input.quantity,
      ...(input.reorder_level !== undefined && { reorderLevel: input.reorder_level }),
    });
    return response.data;
  }
}

export default WarehouseService;

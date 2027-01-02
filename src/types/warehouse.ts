export interface Warehouse {
  id: number;
  business_id: number;
  name: string;
  code?: string | null;
  address?: string | null;
  is_default: boolean;
  is_active: boolean;
}

export interface StockLevel {
  id: number;
  business_id: number;
  warehouse_id: number;
  stock_item_id: number;
  quantity: number;
  reorder_level: number;
  warehouse_name?: string;
  item_name?: string;
}

export interface WarehouseInput {
  business_id: number;
  name: string;
  code?: string | null;
  address?: string | null;
}

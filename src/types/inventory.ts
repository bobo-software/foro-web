export interface InventoryValuationItem {
  id: number;
  name: string;
  sku: string | null;
  quantity: number;
  costPrice: number;
  unitPrice: number;
  reorderLevel: number;
  value: number;
  lowStock: boolean;
  outOfStock: boolean;
  itemType: string;
}

export interface InventoryValuationReport {
  businessId: number;
  generatedAt: string;
  items: InventoryValuationItem[];
  lowStock: InventoryValuationItem[];
  totals: {
    itemCount: number;
    totalQuantity: number;
    totalValue: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
}

export interface StockMovement {
  id: number;
  stockItemId: number;
  itemName: string;
  itemSku: string | null;
  date: string;
  movementType:
    | 'purchase_receipt'
    | 'invoice_issue'
    | 'invoice_reverse'
    | 'credit_note_restore'
    | 'credit_note_reverse'
    | 'assembly_consume'
    | 'assembly_produce'
    | 'disassembly_consume'
    | 'disassembly_produce';
  quantity: number;
  unitCost: string | null;
  value: string | null;
  referenceType: string | null;
  referenceId: number | null;
  notes: string | null;
  createdAt: string | null;
}


export interface AssemblyComponentPreview {
  componentItemId: number;
  name: string;
  sku: string | null;
  quantityPer: number;
  scrapPercent: number;
  requiredQuantity: number;
  availableQuantity: number;
  unitCost: number;
  lineCost: number;
  sufficient: boolean;
  shortage: number;
}

export interface AssemblyPreview {
  businessId: number;
  parentItem: {
    id: number;
    name: string;
    sku: string | null;
    quantity: number;
    costPrice: number;
    itemType: string;
  };
  quantity: number;
  components: AssemblyComponentPreview[];
  totalEstimatedCost: number;
  estimatedUnitCost: number;
  canAssemble: boolean;
  warnings: string[];
}

export interface AssemblyLineView {
  id: number;
  componentItemId: number;
  componentName: string;
  componentSku: string | null;
  quantityPer: number;
  scrapPercent: number;
  quantity: number;
  unitCost: number;
  value: number;
}

export interface StockAssembly {
  id: number;
  businessId: number;
  parentItemId: number;
  parentName: string;
  parentSku: string | null;
  quantity: number;
  disassembledQuantity: number;
  remainingQuantity: number;
  unitCost: number;
  totalCost: number;
  date: string;
  reference: string | null;
  notes: string | null;
  createdByUserId: number | null;
  createdAt: string | null;
  updatedAt: string | null;
  lines: AssemblyLineView[];
}

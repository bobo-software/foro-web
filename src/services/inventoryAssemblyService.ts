import { foroApiClient } from '../backend';
import type { AssemblyPreview, StockAssembly } from '../types/inventory';

const BASE = '/api/v1/inventory';

class InventoryAssemblyService {
  static async preview(
    businessId: number,
    parentItemId: number,
    quantity: number,
  ): Promise<AssemblyPreview> {
    const res = await foroApiClient.get<AssemblyPreview>(`${BASE}/assembly-preview`, {
      businessId,
      parentItemId,
      quantity,
    });
    return res.data;
  }

  static async list(businessId: number, parentItemId?: number): Promise<StockAssembly[]> {
    const res = await foroApiClient.get<StockAssembly[]>(`${BASE}/assemblies`, {
      businessId,
      ...(parentItemId != null ? { parentItemId } : {}),
    });
    return res.data ?? [];
  }

  static async assemble(input: {
    businessId: number;
    parentItemId: number;
    quantity: number;
    date?: string | null;
    reference?: string | null;
    notes?: string | null;
  }): Promise<StockAssembly> {
    const res = await foroApiClient.post<StockAssembly>(`${BASE}/assemblies`, input);
    return res.data;
  }

  static async disassemble(
    assemblyId: number,
    input: { businessId: number; quantity: number; date?: string | null; notes?: string | null },
  ): Promise<StockAssembly> {
    const res = await foroApiClient.post<StockAssembly>(
      `${BASE}/assemblies/${assemblyId}/disassemble`,
      input,
    );
    return res.data;
  }
}

export default InventoryAssemblyService;

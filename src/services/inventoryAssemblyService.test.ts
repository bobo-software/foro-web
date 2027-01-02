import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend', () => ({
  foroApiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

import { foroApiClient } from '../backend';
import InventoryAssemblyService from './inventoryAssemblyService';

const get = vi.mocked(foroApiClient.get);
const post = vi.mocked(foroApiClient.post);

describe('InventoryAssemblyService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('previews assembly requirements and availability', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: {
        businessId: 42,
        parentItem: { id: 1, name: 'Gift Box', quantity: 0, costPrice: 0, itemType: 'manufactured' },
        quantity: 2,
        components: [],
        totalEstimatedCost: 58,
        estimatedUnitCost: 29,
        canAssemble: true,
        warnings: [],
      },
    });
    const preview = await InventoryAssemblyService.preview(42, 1, 2);
    expect(get).toHaveBeenCalledWith('/api/v1/inventory/assembly-preview', {
      businessId: 42,
      parentItemId: 1,
      quantity: 2,
    });
    expect(preview).toMatchObject({ canAssemble: true, estimatedUnitCost: 29 });
  });

  it('assembles, lists and disassembles stock items', async () => {
    post.mockResolvedValueOnce({
      success: true,
      data: { id: 900, parentName: 'Gift Box', quantity: 2, unitCost: 29, totalCost: 58, lines: [] },
    });
    const assembled = await InventoryAssemblyService.assemble({
      businessId: 42,
      parentItemId: 1,
      quantity: 2,
      date: '2026-12-31',
      notes: 'Batch',
    });
    expect(post).toHaveBeenCalledWith('/api/v1/inventory/assemblies', {
      businessId: 42,
      parentItemId: 1,
      quantity: 2,
      date: '2026-12-31',
      notes: 'Batch',
    });
    expect(assembled).toMatchObject({ id: 900, unitCost: 29 });

    get.mockResolvedValueOnce({ success: true, data: [{ id: 900, remainingQuantity: 2 }] });
    const assemblies = await InventoryAssemblyService.list(42, 1);
    expect(get).toHaveBeenCalledWith('/api/v1/inventory/assemblies', {
      businessId: 42,
      parentItemId: 1,
    });
    expect(assemblies).toHaveLength(1);

    post.mockResolvedValueOnce({
      success: true,
      data: { id: 900, disassembledQuantity: 1, remainingQuantity: 1 },
    });
    const disassembled = await InventoryAssemblyService.disassemble(900, {
      businessId: 42,
      quantity: 1,
      date: '2027-01-02',
    });
    expect(post).toHaveBeenCalledWith('/api/v1/inventory/assemblies/900/disassemble', {
      businessId: 42,
      quantity: 1,
      date: '2027-01-02',
    });
    expect(disassembled).toMatchObject({ disassembledQuantity: 1, remainingQuantity: 1 });
  });
});

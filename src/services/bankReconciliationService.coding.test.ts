import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend', () => ({
  foroApiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

import { foroApiClient } from '../backend';
import BankReconciliationService from './bankReconciliationService';

const get = vi.mocked(foroApiClient.get);
const post = vi.mocked(foroApiClient.post);
const put = vi.mocked(foroApiClient.put);
const del = vi.mocked(foroApiClient.delete);

describe('BankReconciliationService coding rules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists and mutates bank coding rules', async () => {
    get.mockResolvedValueOnce({ success: true, data: [{ id: 1, name: 'Rule' }] });
    expect(await BankReconciliationService.listCodingRules(42)).toHaveLength(1);
    expect(get).toHaveBeenCalledWith('/api/v1/bank-reconciliation/coding-rules', {
      businessId: 42,
    });

    post.mockResolvedValueOnce({ success: true, data: { id: 2, name: 'Mill' } });
    await BankReconciliationService.createCodingRule({
      businessId: 42,
      name: 'Mill',
      pattern: 'mill',
      counterAccountId: 5,
    });
    expect(post).toHaveBeenCalledWith('/api/v1/bank-reconciliation/coding-rules', {
      businessId: 42,
      name: 'Mill',
      pattern: 'mill',
      counterAccountId: 5,
    });

    put.mockResolvedValueOnce({ success: true, data: { id: 2, name: 'Mill updated' } });
    await BankReconciliationService.updateCodingRule(2, { businessId: 42, autoApply: false });
    expect(put).toHaveBeenCalledWith('/api/v1/bank-reconciliation/coding-rules/2', {
      businessId: 42,
      autoApply: false,
    });

    del.mockResolvedValueOnce({ success: true });
    await BankReconciliationService.deleteCodingRule(2, 42);
    expect(del).toHaveBeenCalledWith('/api/v1/bank-reconciliation/coding-rules/2', {
      businessId: 42,
    });
  });

  it('applies a rule to a line and bulk-applies rules to an import', async () => {
    post.mockResolvedValueOnce({
      success: true,
      data: { journalEntryId: 77, ruleId: 2, summary: {} },
    });
    await BankReconciliationService.applyRule(10, { businessId: 42, ruleId: 2 });
    expect(post).toHaveBeenCalledWith(
      '/api/v1/bank-reconciliation/transactions/10/apply-rule',
      { businessId: 42, ruleId: 2 },
    );

    post.mockResolvedValueOnce({
      success: true,
      data: { importId: 5, appliedCount: 2, skippedCount: 1, failedCount: 0, results: [] },
    });
    const bulk = await BankReconciliationService.applyRules(5, { businessId: 42 });
    expect(post).toHaveBeenCalledWith('/api/v1/bank-reconciliation/imports/5/apply-rules', {
      businessId: 42,
    });
    expect(bulk).toMatchObject({ appliedCount: 2, skippedCount: 1 });
  });
});

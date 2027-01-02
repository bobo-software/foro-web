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
import BankFeedService from './bankFeedService';

const get = vi.mocked(foroApiClient.get);
const post = vi.mocked(foroApiClient.post);

describe('BankFeedService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads the bank feed overview for a business', async () => {
    const overview = { provider: 'stitch', configured: true, bankAccounts: [], connections: [] };
    get.mockResolvedValueOnce({ success: true, data: overview });
    const result = await BankFeedService.getOverview(42);
    expect(get).toHaveBeenCalledWith('/api/v1/bank-feeds/overview', { businessId: 42 });
    expect(result).toEqual(overview);
  });

  it('starts a consent flow for a bank account', async () => {
    post.mockResolvedValueOnce({
      success: true,
      data: { connectionId: 3, provider: 'stitch', consentUrl: 'https://consent.test' },
    });
    const result = await BankFeedService.startConnect({ businessId: 42, bankingDetailsId: 7 });
    expect(post).toHaveBeenCalledWith('/api/v1/bank-feeds/connections', {
      businessId: 42,
      bankingDetailsId: 7,
    });
    expect(result.consentUrl).toBe('https://consent.test');
  });

  it('syncs and disconnects a connection', async () => {
    post
      .mockResolvedValueOnce({
        success: true,
        data: { connectionId: 3, importedCount: 2, duplicateCount: 1, importId: 9 },
      })
      .mockResolvedValueOnce({ success: true, data: { id: 3, status: 'disconnected' } });
    const synced = await BankFeedService.sync(3, 42);
    expect(post).toHaveBeenNthCalledWith(1, '/api/v1/bank-feeds/connections/3/sync', {
      businessId: 42,
    });
    expect(synced.importedCount).toBe(2);
    const disconnected = await BankFeedService.disconnect(3, 42);
    expect(post).toHaveBeenNthCalledWith(2, '/api/v1/bank-feeds/connections/3/disconnect', {
      businessId: 42,
    });
    expect(disconnected).toMatchObject({ status: 'disconnected' });
  });
});

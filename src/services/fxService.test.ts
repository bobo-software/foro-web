import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend', () => ({
  foroApiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

import { foroApiClient } from '../backend';
import FxService from './fxService';

const get = vi.mocked(foroApiClient.get);
const post = vi.mocked(foroApiClient.post);
const put = vi.mocked(foroApiClient.put);

describe('FxService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reads and updates base currency settings', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: { businessId: 42, baseCurrency: 'ZAR', currencies: ['USD', 'ZAR'], rateCount: 1, latestRateDate: '2026-12-31' },
    });
    const settings = await FxService.getSettings(42);
    expect(get).toHaveBeenCalledWith('/api/v1/fx/settings', { businessId: 42 });
    expect(settings.baseCurrency).toBe('ZAR');

    put.mockResolvedValueOnce({
      success: true,
      data: { businessId: 42, baseCurrency: 'USD', currencies: ['USD'], rateCount: 0, latestRateDate: null },
    });
    const updated = await FxService.setBaseCurrency(42, 'USD');
    expect(put).toHaveBeenCalledWith('/api/v1/fx/settings', { businessId: 42, baseCurrency: 'USD' });
    expect(updated.baseCurrency).toBe('USD');
  });

  it('lists and saves FX rates', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: [{ id: 61, fromCurrency: 'USD', toCurrency: 'ZAR', rate: 18.5, rateDate: '2026-12-31' }],
    });
    const rows = await FxService.listRates(42, { fromCurrency: 'USD', toCurrency: 'ZAR' });
    expect(get).toHaveBeenCalledWith('/api/v1/fx/rates', {
      businessId: 42,
      fromCurrency: 'USD',
      toCurrency: 'ZAR',
    });
    expect(rows[0].rate).toBe(18.5);

    post.mockResolvedValueOnce({
      success: true,
      data: { id: 61, fromCurrency: 'USD', toCurrency: 'ZAR', rate: 18.5, rateDate: '2026-12-31' },
    });
    const saved = await FxService.saveRate({
      businessId: 42,
      fromCurrency: 'USD',
      toCurrency: 'ZAR',
      rate: '18.5',
      rateDate: '2026-12-31',
    });
    expect(post).toHaveBeenCalledWith('/api/v1/fx/rates', {
      businessId: 42,
      fromCurrency: 'USD',
      toCurrency: 'ZAR',
      rate: '18.5',
      rateDate: '2026-12-31',
    });
    expect(saved.id).toBe(61);
  });

  it('previews and posts period-end revaluation', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: { businessId: 42, asOf: '2026-12-31', baseCurrency: 'ZAR', exposures: [], totals: {}, journalLines: [], warnings: [] },
    });
    const preview = await FxService.previewRevaluation(42, '2026-12-31');
    expect(get).toHaveBeenCalledWith('/api/v1/fx/revaluation/preview', {
      businessId: 42,
      asOf: '2026-12-31',
    });
    expect(preview.asOf).toBe('2026-12-31');

    post.mockResolvedValueOnce({
      success: true,
      data: { asOf: '2026-12-31', baseCurrency: 'ZAR', preview: {}, journal: null, removed: false },
    });
    const posted = await FxService.postRevaluation(42, '2026-12-31');
    expect(post).toHaveBeenCalledWith('/api/v1/fx/revaluation', {
      businessId: 42,
      asOf: '2026-12-31',
    });
    expect(posted.journal).toBeNull();
  });
});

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
import cashFlowForecastService from './cashFlowForecastService';

const get = vi.mocked(foroApiClient.get);

describe('cashFlowForecastService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requests the forecast with only provided query parameters', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: { businessId: 42, scenario: 'worst', weeks: [] },
    });
    const result = await cashFlowForecastService.getForecast(42, {
      startDate: '2026-01-05',
      weeks: 13,
      scenario: 'worst',
      collectionDelayDays: 5,
    });
    expect(get).toHaveBeenCalledWith('/api/v1/reports/cash-flow-forecast', {
      businessId: 42,
      startDate: '2026-01-05',
      weeks: 13,
      scenario: 'worst',
      collectionDelayDays: 5,
    });
    expect(result).toMatchObject({ scenario: 'worst' });
  });

  it('defaults to just the business id', async () => {
    get.mockResolvedValueOnce({ success: true, data: { businessId: 42 } });
    await cashFlowForecastService.getForecast(42);
    expect(get).toHaveBeenCalledWith('/api/v1/reports/cash-flow-forecast', { businessId: 42 });
  });
});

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
import projectProfitabilityService from './projectProfitabilityService';

const get = vi.mocked(foroApiClient.get);

describe('projectProfitabilityService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requests project profitability with period and project filters', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: { businessId: 42, projects: [], unassigned: {}, totals: {} },
    });
    await projectProfitabilityService.getReport(42, {
      periodStart: '2026-01-01',
      periodEnd: '2026-01-31',
      projectId: 7,
    });
    expect(get).toHaveBeenCalledWith('/api/v1/reports/project-profitability', {
      businessId: 42,
      periodStart: '2026-01-01',
      periodEnd: '2026-01-31',
      projectId: 7,
    });
  });

  it('omits unset filters', async () => {
    get.mockResolvedValueOnce({ success: true, data: { businessId: 42 } });
    await projectProfitabilityService.getReport(42);
    expect(get).toHaveBeenCalledWith('/api/v1/reports/project-profitability', {
      businessId: 42,
    });
  });
});

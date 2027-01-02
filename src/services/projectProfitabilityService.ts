import { foroApiClient } from '../backend';
import type { ProjectProfitabilityReport } from '../types/projectProfitability';

const BASE = '/api/v1/reports/project-profitability';

class ProjectProfitabilityService {
  async getReport(
    businessId: number,
    params: { periodStart?: string; periodEnd?: string; projectId?: number | null } = {},
  ): Promise<ProjectProfitabilityReport> {
    const query: Record<string, string | number> = { businessId };
    if (params.periodStart) query.periodStart = params.periodStart;
    if (params.periodEnd) query.periodEnd = params.periodEnd;
    if (params.projectId != null) query.projectId = params.projectId;
    const response = await foroApiClient.get<ProjectProfitabilityReport>(BASE, query);
    return response.data;
  }
}

export const projectProfitabilityService = new ProjectProfitabilityService();
export default projectProfitabilityService;

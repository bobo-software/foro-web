import { foroApiClient } from '../backend';
import type { AgedReport } from '../types/agedReport';
import type { AllocationAuditReport } from '../types/allocationAudit';

const BASE = '/api/v1/reports/aged';
const AUDIT = '/api/v1/reports/allocation-audit';

class AgedReportService {
  async getReport(businessId: number, asOf?: string): Promise<AgedReport> {
    const response = await foroApiClient.get<AgedReport>(BASE, {
      businessId,
      ...(asOf ? { asOf } : {}),
    });
    return response.data;
  }

  async getAllocationAudit(businessId: number): Promise<AllocationAuditReport> {
    const response = await foroApiClient.get<AllocationAuditReport>(AUDIT, { businessId });
    return response.data;
  }

  async sendStatementPack(input: {
    businessId: number;
    asOf?: string;
    to?: string | null;
    message?: string | null;
  }): Promise<{ to: string; sentAt: string; attachments: Array<{ filename: string; size: number }> }> {
    const response = await foroApiClient.post<{
      to: string;
      sentAt: string;
      attachments: Array<{ filename: string; size: number }>;
    }>('/api/v1/reports/statements/send', input);
    return response.data;
  }
}

export const agedReportService = new AgedReportService();
export default agedReportService;

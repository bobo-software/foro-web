import { foroApiClient } from '../backend';
import type { VatReport } from '../types/vatReport';

const BASE = '/api/v1/reports/vat';

class VatReportService {
  async getReport(businessId: number, periodStart: string, periodEnd: string): Promise<VatReport> {
    const response = await foroApiClient.get<VatReport>(BASE, {
      businessId,
      periodStart,
      periodEnd,
    });
    return response.data;
  }

  async sendPack(input: {
    businessId: number;
    periodStart: string;
    periodEnd: string;
    to?: string | null;
    message?: string | null;
  }): Promise<{ to: string; sentAt: string; attachments: Array<{ filename: string; size: number }> }> {
    const response = await foroApiClient.post<{
      to: string;
      sentAt: string;
      attachments: Array<{ filename: string; size: number }>;
    }>('/api/v1/reports/vat/send', input);
    return response.data;
  }
}

export const vatReportService = new VatReportService();
export default vatReportService;

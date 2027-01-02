import { foroApiClient } from '../backend';
import type {
  PortalDocumentRequest,
  PortalPackType,
  PortalReportShare,
} from '../types/clientPortal';

const BASE = '/api/v1/client-portal';

export interface CreateReportShareInput {
  businessId: number;
  companyId: number;
  contactEmail?: string | null;
  packType: PortalPackType;
  title?: string | null;
  asOf?: string | null;
  periodStart?: string | null;
  periodEnd?: string | null;
  expiresAt?: string | null;
}

class ClientPortalService {
  static async listReportShares(businessId: number, companyId?: number): Promise<PortalReportShare[]> {
    const res = await foroApiClient.get<PortalReportShare[]>(`${BASE}/report-shares`, {
      businessId,
      ...(companyId != null ? { companyId } : {}),
    });
    return res.data ?? [];
  }

  static async createReportShare(input: CreateReportShareInput): Promise<PortalReportShare> {
    const res = await foroApiClient.post<PortalReportShare>(`${BASE}/report-shares`, input);
    return res.data;
  }

  static async updateReportShare(
    shareId: number,
    input: { businessId: number; title?: string; expiresAt?: string | null },
  ): Promise<PortalReportShare> {
    const res = await foroApiClient.patch<PortalReportShare>(
      `${BASE}/report-shares/${shareId}`,
      input,
    );
    return res.data;
  }

  static async revokeReportShare(shareId: number, businessId: number): Promise<PortalReportShare> {
    const res = await foroApiClient.post<PortalReportShare>(
      `${BASE}/report-shares/${shareId}/revoke`,
      { businessId },
    );
    return res.data;
  }

  static async listDocumentRequests(
    businessId: number,
    companyId?: number,
  ): Promise<PortalDocumentRequest[]> {
    const res = await foroApiClient.get<PortalDocumentRequest[]>(`${BASE}/document-requests`, {
      businessId,
      ...(companyId != null ? { companyId } : {}),
    });
    return res.data ?? [];
  }

  static async createDocumentRequest(input: {
    businessId: number;
    companyId: number;
    contactEmail?: string | null;
    title: string;
    description?: string | null;
    dueDate?: string | null;
    expiresAt?: string | null;
  }): Promise<PortalDocumentRequest> {
    const res = await foroApiClient.post<PortalDocumentRequest>(
      `${BASE}/document-requests`,
      input,
    );
    return res.data;
  }

  static async resendDocumentRequest(
    requestId: number,
    businessId: number,
  ): Promise<PortalDocumentRequest> {
    const res = await foroApiClient.post<PortalDocumentRequest>(
      `${BASE}/document-requests/${requestId}/resend`,
      { businessId },
    );
    return res.data;
  }

  static async cancelDocumentRequest(
    requestId: number,
    businessId: number,
  ): Promise<PortalDocumentRequest> {
    const res = await foroApiClient.post<PortalDocumentRequest>(
      `${BASE}/document-requests/${requestId}/cancel`,
      { businessId },
    );
    return res.data;
  }

  static async getDocumentRequestDownloadUrl(
    requestId: number,
    businessId: number,
  ): Promise<{ url: string; fileName: string | null; contentType: string | null }> {
    const res = await foroApiClient.get<{
      url: string;
      fileName: string | null;
      contentType: string | null;
    }>(`${BASE}/document-requests/${requestId}/download`, { businessId });
    return res.data;
  }
}

export default ClientPortalService;

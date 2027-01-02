import { foroApiClient } from '../backend';
import type {
  CloseChecklistResponse,
  CloseChecklistStatus,
  DocumentRequestPortalPreview,
  PracticeClient,
  PracticeDocumentRequest,
  PracticeJournalReviewsResponse,
} from '../types/practice';

const BASE = '/api/v1/practice';

class PracticeService {
  static async listClients(): Promise<PracticeClient[]> {
    const res = await foroApiClient.get<PracticeClient[]>(`${BASE}/clients`);
    return res.data ?? [];
  }

  static async getClient(businessId: number): Promise<PracticeClient> {
    const res = await foroApiClient.get<PracticeClient>(`${BASE}/clients/${businessId}`);
    return res.data;
  }

  static async getCloseChecklist(
    businessId: number,
    periodMonth: string,
  ): Promise<CloseChecklistResponse> {
    const res = await foroApiClient.get<CloseChecklistResponse>(
      `${BASE}/clients/${businessId}/close-checklist`,
      { periodMonth },
    );
    return res.data;
  }

  static async updateCloseChecklistItem(
    businessId: number,
    itemKey: string,
    input: { periodMonth: string; status: CloseChecklistStatus; notes?: string | null },
  ): Promise<{ item: CloseChecklistResponse['items'][number]; periodMonth: string }> {
    const res = await foroApiClient.patch<{
      item: CloseChecklistResponse['items'][number];
      periodMonth: string;
    }>(`${BASE}/clients/${businessId}/close-checklist/${itemKey}`, input);
    return res.data;
  }

  static async listJournalReviews(
    businessId: number,
    status: 'pending' | 'approved' | 'rejected' | 'all' = 'pending',
  ): Promise<PracticeJournalReviewsResponse> {
    const res = await foroApiClient.get<PracticeJournalReviewsResponse>(
      `${BASE}/clients/${businessId}/journal-reviews`,
      { status },
    );
    return res.data;
  }

  static async reviewJournalEntry(
    businessId: number,
    entryId: number,
    input: { decision: 'approve' | 'reject'; note?: string | null },
  ): Promise<{
    id: number;
    reviewStatus: 'approved' | 'rejected';
    reviewedByUserId: number;
    reviewedAt: string;
    reviewNote: string | null;
  }> {
    const res = await foroApiClient.post<{
      id: number;
      reviewStatus: 'approved' | 'rejected';
      reviewedByUserId: number;
      reviewedAt: string;
      reviewNote: string | null;
    }>(`${BASE}/clients/${businessId}/journal-entries/${entryId}/review`, input);
    return res.data;
  }

  static async listDocumentRequests(businessId: number): Promise<PracticeDocumentRequest[]> {
    const res = await foroApiClient.get<PracticeDocumentRequest[]>(
      `${BASE}/clients/${businessId}/document-requests`,
    );
    return res.data ?? [];
  }

  static async createDocumentRequest(
    businessId: number,
    input: { title: string; description?: string | null; dueDate?: string | null },
  ): Promise<PracticeDocumentRequest> {
    const res = await foroApiClient.post<PracticeDocumentRequest>(
      `${BASE}/clients/${businessId}/document-requests`,
      input,
    );
    return res.data;
  }

  static async resendDocumentRequest(
    businessId: number,
    requestId: number,
  ): Promise<PracticeDocumentRequest> {
    const res = await foroApiClient.post<PracticeDocumentRequest>(
      `${BASE}/clients/${businessId}/document-requests/${requestId}/resend`,
      {},
    );
    return res.data;
  }

  static async cancelDocumentRequest(
    businessId: number,
    requestId: number,
  ): Promise<PracticeDocumentRequest> {
    const res = await foroApiClient.post<PracticeDocumentRequest>(
      `${BASE}/clients/${businessId}/document-requests/${requestId}/cancel`,
      {},
    );
    return res.data;
  }

  static async getDocumentRequestDownloadUrl(
    businessId: number,
    requestId: number,
  ): Promise<{ url: string; fileName: string | null }> {
    const res = await foroApiClient.get<{ url: string; fileName: string | null }>(
      `${BASE}/clients/${businessId}/document-requests/${requestId}/download`,
    );
    return res.data;
  }

  static async getDocumentPortalPreview(token: string): Promise<DocumentRequestPortalPreview> {
    const res = await foroApiClient.get<DocumentRequestPortalPreview>(
      `${BASE}/document-portal/${token}`,
    );
    return res.data;
  }

  static async uploadDocumentPortalFile(
    token: string,
    input: { file: File; note?: string | null },
  ): Promise<DocumentRequestPortalPreview> {
    const form = new FormData();
    form.append('file', input.file);
    if (input.note) form.append('note', input.note);
    const res = await foroApiClient.postFormData<DocumentRequestPortalPreview>(
      `${BASE}/document-portal/${token}/upload`,
      form,
    );
    return res.data;
  }
}

export default PracticeService;

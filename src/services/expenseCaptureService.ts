import { foroApiClient } from '../backend';
import type {
  ExpenseCaptureConfirmInput,
  ExpenseCaptureDraft,
} from '../types/expenseCapture';

const BASE = '/api/v1/expense-captures';

class ExpenseCaptureService {
  static async list(
    businessId: number,
    params: { status?: string; lowConfidence?: boolean } = {},
  ): Promise<ExpenseCaptureDraft[]> {
    const query: Record<string, string | number | boolean> = { businessId };
    if (params.status) query.status = params.status;
    if (params.lowConfidence) query.lowConfidence = true;
    const res = await foroApiClient.get<ExpenseCaptureDraft[]>(BASE, query);
    return res.data ?? [];
  }

  static async getAttachmentUrl(
    draftId: number,
    businessId: number,
  ): Promise<{ url: string; fileName: string; contentType: string | null }> {
    const res = await foroApiClient.get<{
      url: string;
      fileName: string;
      contentType: string | null;
    }>(`${BASE}/${draftId}/attachment`, { businessId });
    return res.data;
  }

  static async retryExtraction(draftId: number, businessId: number): Promise<ExpenseCaptureDraft> {
    const res = await foroApiClient.post<ExpenseCaptureDraft>(
      `${BASE}/${draftId}/extract`,
      { businessId },
    );
    return res.data;
  }

  static async confirm(
    draftId: number,
    input: ExpenseCaptureConfirmInput,
  ): Promise<{ draft: ExpenseCaptureDraft; expense: Record<string, unknown> | null; bill: Record<string, unknown> | null }> {
    const res = await foroApiClient.post<{
      draft: ExpenseCaptureDraft;
      expense: Record<string, unknown> | null;
      bill: Record<string, unknown> | null;
    }>(`${BASE}/${draftId}/confirm`, input);
    return res.data;
  }

  static async discard(draftId: number, businessId: number): Promise<ExpenseCaptureDraft> {
    const res = await foroApiClient.post<ExpenseCaptureDraft>(
      `${BASE}/${draftId}/discard`,
      { businessId },
    );
    return res.data;
  }
}

export default ExpenseCaptureService;

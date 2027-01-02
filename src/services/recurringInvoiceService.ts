import { foroApiClient } from '../backend';
import type {
  CreateRecurringFromInvoiceInput,
  RecurringInvoice,
  RecurringInvoiceDetail,
  UpdateRecurringInvoiceInput,
} from '../types/recurringInvoice';

const BASE = '/api/v1/recurring-invoices';

class RecurringInvoiceService {
  async list(businessId: number, status?: string): Promise<RecurringInvoice[]> {
    const response = await foroApiClient.get<RecurringInvoice[]>(BASE, {
      businessId,
      ...(status && status !== 'all' ? { status } : {}),
    });
    return response.data ?? [];
  }

  async get(id: number): Promise<RecurringInvoiceDetail> {
    const response = await foroApiClient.get<RecurringInvoiceDetail>(`${BASE}/${id}`);
    return response.data;
  }

  async createFromInvoice(
    invoiceId: number,
    input: CreateRecurringFromInvoiceInput,
  ): Promise<RecurringInvoiceDetail> {
    const response = await foroApiClient.post<RecurringInvoiceDetail>(
      `${BASE}/from-invoice/${invoiceId}`,
      input,
    );
    return response.data;
  }

  async update(id: number, input: UpdateRecurringInvoiceInput): Promise<RecurringInvoiceDetail> {
    const response = await foroApiClient.put<RecurringInvoiceDetail>(`${BASE}/${id}`, input);
    return response.data;
  }
}

export const recurringInvoiceService = new RecurringInvoiceService();
export default recurringInvoiceService;

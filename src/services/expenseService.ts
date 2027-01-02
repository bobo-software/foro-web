import { foroApiClient } from '../backend';
import type { CreateExpenseDto, Expense, ExpenseCategory } from '../types/expense';
import { EXPENSE_CATEGORIES } from '../types/expense';
import { toCalendarDate } from '../utils/recurrence';

const BASE = '/api/v1/expenses';

interface ApiExpenseRow {
  id: number;
  businessId: number;
  date: string;
  amount: string | number;
  currency: string | null;
  category: string;
  taxCode: string | null;
  payee: string | null;
  paymentMethod: string | null;
  reference: string | null;
  notes: string | null;
  receiptPath: string | null;
  invoicePath: string | null;
  accountId: number | null;
  ledgerAccountId: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

function isCategory(value: string): value is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(value);
}

function fromApi(row: ApiExpenseRow): Expense {
  const amount = Number(row.amount);
  return {
    id: row.id,
    business_id: row.businessId,
    date: toCalendarDate(row.date) ?? row.date,
    amount: Number.isFinite(amount) ? amount : 0,
    currency: row.currency ?? undefined,
    category: isCategory(row.category) ? row.category : 'other',
    tax_code: (row.taxCode as Expense['tax_code']) ?? undefined,
    payee: row.payee,
    payment_method: row.paymentMethod ?? undefined,
    reference: row.reference,
    notes: row.notes,
    receipt_path: row.receiptPath ?? null,
    invoice_path: row.invoicePath ?? null,
    account_id: row.accountId ?? null,
    ledger_account_id: row.ledgerAccountId ?? null,
    created_at: row.createdAt ?? undefined,
    updated_at: row.updatedAt ?? undefined,
  };
}

function toApiBody(data: Partial<CreateExpenseDto>): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (data.business_id !== undefined) body.businessId = data.business_id;
  if (data.date !== undefined) body.date = data.date;
  if (data.amount !== undefined) body.amount = data.amount;
  if (data.currency !== undefined) body.currency = data.currency;
  if (data.category !== undefined) body.category = data.category;
  if (data.tax_code !== undefined) body.taxCode = data.tax_code;
  if (data.payee !== undefined) body.payee = data.payee;
  if (data.payment_method !== undefined) body.paymentMethod = data.payment_method;
  if (data.reference !== undefined) body.reference = data.reference;
  if (data.notes !== undefined) body.notes = data.notes;
  if (data.receipt_path !== undefined) body.receiptPath = data.receipt_path ?? '';
  if (data.invoice_path !== undefined) body.invoicePath = data.invoice_path ?? '';
  if (data.account_id !== undefined) body.accountId = data.account_id;
  if (data.ledger_account_id !== undefined) body.ledgerAccountId = data.ledger_account_id;
  return body;
}

const API_MAX_PAGE_SIZE = 200;

export class ExpenseService {
  private static async fetchPage(
    where: Record<string, unknown>,
    limit: number,
    offset: number,
  ): Promise<Expense[]> {
    const response = await foroApiClient.get<ApiExpenseRow[]>(BASE, {
      limit,
      offset,
      ...((where.business_id ?? where.businessId) !== undefined && {
        businessId: where.business_id ?? where.businessId,
      }),
      ...((where.category) !== undefined && { category: where.category }),
      ...((where.payment_method ?? where.paymentMethod) !== undefined && {
        paymentMethod: where.payment_method ?? where.paymentMethod,
      }),
    });
    return (response.data ?? []).map(fromApi);
  }

  static async findAll(params?: {
    where?: Record<string, unknown>;
    limit?: number;
    offset?: number;
  }): Promise<Expense[]> {
    const where = (params?.where ?? {}) as Record<string, unknown>;
    if (params?.limit != null) {
      return ExpenseService.fetchPage(where, params.limit, params.offset ?? 0);
    }
    const all: Expense[] = [];
    let offset = params?.offset ?? 0;
    for (let page = 0; page < 100; page += 1) {
      const rows = await ExpenseService.fetchPage(where, API_MAX_PAGE_SIZE, offset);
      all.push(...rows);
      if (rows.length < API_MAX_PAGE_SIZE) break;
      offset += rows.length;
    }
    return all;
  }

  static async findById(id: number): Promise<Expense | null> {
    try {
      const response = await foroApiClient.get<ApiExpenseRow>(`${BASE}/${id}`);
      return response.data ? fromApi(response.data) : null;
    } catch (err: unknown) {
      if ((err as { status?: number }).status === 404) return null;
      throw err;
    }
  }

  static async create(data: CreateExpenseDto): Promise<Expense> {
    const response = await foroApiClient.post<ApiExpenseRow>(BASE, toApiBody(data));
    return fromApi(response.data);
  }

  static async update(id: number, data: Partial<CreateExpenseDto>): Promise<Expense> {
    const response = await foroApiClient.put<ApiExpenseRow>(`${BASE}/${id}`, toApiBody(data));
    return fromApi(response.data);
  }

  static async delete(id: number): Promise<void> {
    await foroApiClient.delete(`${BASE}/${id}`);
  }
}

export default ExpenseService;

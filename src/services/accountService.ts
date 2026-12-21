import { foroApiClient } from '@/backend';
import type { Account, AccountTransaction, CreateAccountInput, UpdateAccountInput } from '@/types/account';

const BASE = '/api/v1/accounts';

interface ApiAccountRow {
  id: number;
  businessId: number;
  name: string;
  type: string;
  currency: string;
  openingBalance: string | number;
  balance: string | number;
  notes: string | null;
  sortOrder: number;
  isArchived: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

interface ApiAccountTransactionRow {
  id: number;
  businessId: number;
  accountId: number;
  expenseId: number | null;
  kind: string;
  amount: string | number;
  date: string;
  reference: string | null;
  notes: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  expensePayee: string | null;
  expenseReference: string | null;
  expenseCategory: string | null;
}

function fromApi(row: ApiAccountRow): Account {
  return {
    id: row.id,
    businessId: row.businessId,
    name: row.name,
    type: row.type,
    currency: row.currency,
    openingBalance: Number(row.openingBalance) || 0,
    balance: Number(row.balance) || 0,
    notes: row.notes,
    sortOrder: row.sortOrder,
    isArchived: Boolean(row.isArchived),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function fromTransactionApi(row: ApiAccountTransactionRow): AccountTransaction {
  return {
    ...row,
    amount: Number(row.amount) || 0,
  };
}

class AccountService {
  async findAll(businessId: number): Promise<Account[]> {
    const response = await foroApiClient.get<ApiAccountRow[]>(BASE, { businessId, limit: 200 });
    return (response.data ?? []).map(fromApi);
  }

  async create(input: CreateAccountInput): Promise<Account> {
    const response = await foroApiClient.post<ApiAccountRow>(BASE, input);
    return fromApi(response.data);
  }

  async update(id: number, input: UpdateAccountInput): Promise<Account> {
    const response = await foroApiClient.put<ApiAccountRow>(`${BASE}/${id}`, input);
    return fromApi(response.data);
  }

  async delete(id: number): Promise<void> {
    await foroApiClient.delete(`${BASE}/${id}`);
  }

  async getTransactions(id: number): Promise<AccountTransaction[]> {
    const response = await foroApiClient.get<ApiAccountTransactionRow[]>(`${BASE}/${id}/transactions`, {
      limit: 100,
    });
    return (response.data ?? []).map(fromTransactionApi);
  }
}

export const accountService = new AccountService();
export default accountService;

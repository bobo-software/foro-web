import { foroApiClient } from '@/backend';
import type { Account, AccountPayPlanResponse, AccountTransaction, CreateAccountInput, UpdateAccountInput } from '@/types/account';

const BASE = '/api/v1/accounts';

interface ApiAccountRow {
  id: number;
  businessId: number;
  name: string;
  type: string;
  currency: string;
  supplierId: number | null;
  openingBalance: string | number;
  balance: string | number;
  creditLimit: string | number | null;
  monthlyPayment: string | number | null;
  paymentDay: number | null;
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
    supplierId: row.supplierId ?? null,
    openingBalance: Number(row.openingBalance) || 0,
    balance: Number(row.balance) || 0,
    creditLimit: row.creditLimit != null ? Number(row.creditLimit) : null,
    monthlyPayment: row.monthlyPayment != null ? Number(row.monthlyPayment) : null,
    paymentDay: row.paymentDay ?? null,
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

  async getPayPlan(businessId: number): Promise<AccountPayPlanResponse> {
    const response = await foroApiClient.get<{
      month: string;
      asOf: string;
      accounts: Array<Omit<AccountPayPlanResponse['accounts'][number], 'balance' | 'monthlyPayment' | 'suggestedPayment' | 'paidThisMonth' | 'remainingThisMonth'> & {
        balance: string | number;
        monthlyPayment: string | number | null;
        suggestedPayment: string | number;
        paidThisMonth: string | number;
        remainingThisMonth: string | number;
      }>;
    }>(`${BASE}/pay-plan`, { businessId });
    return {
      month: response.data.month,
      asOf: response.data.asOf,
      accounts: response.data.accounts.map((row) => ({
        ...row,
        balance: Number(row.balance) || 0,
        monthlyPayment: row.monthlyPayment != null ? Number(row.monthlyPayment) : null,
        suggestedPayment: Number(row.suggestedPayment) || 0,
        paidThisMonth: Number(row.paidThisMonth) || 0,
        remainingThisMonth: Number(row.remainingThisMonth) || 0,
      })),
    };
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

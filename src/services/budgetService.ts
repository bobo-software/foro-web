import { foroApiClient } from '@/backend';
import type {
  Budget,
  BudgetCategory,
  BudgetConfig,
  BudgetFull,
  BudgetLine,
  BudgetMonthlyVariance,
  BudgetProjectRollup,
  BudgetVariance,
  BudgetBalance,
  CreateBudgetCategoryInput,
  CreateBudgetInput,
  SaveBudgetBalanceInput,
  SaveBudgetLineInput,
  UpdateBudgetInput,
} from '@/types/budget';

const BASE = '/api/v1/budgets';
const CATEGORIES = '/api/v1/budget-categories';

class BudgetService {
  async getConfig(businessId: number): Promise<BudgetConfig> {
    const response = await foroApiClient.get<BudgetConfig>(`${BASE}/config`, { businessId });
    return response.data;
  }

  async listBudgets(businessId: number): Promise<Budget[]> {
    const response = await foroApiClient.get<Budget[]>(BASE, { businessId, limit: 200 });
    return response.data;
  }

  async createBudget(input: CreateBudgetInput): Promise<Budget> {
    const response = await foroApiClient.post<Budget>(BASE, input);
    return response.data;
  }

  async updateBudget(id: number, input: UpdateBudgetInput): Promise<Budget> {
    const response = await foroApiClient.put<Budget>(`${BASE}/${id}`, input);
    return response.data;
  }

  async deleteBudget(id: number): Promise<void> {
    await foroApiClient.delete(`${BASE}/${id}`);
  }

  async getFull(id: number): Promise<BudgetFull> {
    const response = await foroApiClient.get<BudgetFull>(`${BASE}/${id}/full`);
    return response.data;
  }

  async saveLines(id: number, lines: SaveBudgetLineInput[]): Promise<BudgetLine[]> {
    const response = await foroApiClient.put<BudgetLine[]>(`${BASE}/${id}/lines`, { lines });
    return response.data;
  }

  async saveBalances(id: number, balances: SaveBudgetBalanceInput[]): Promise<BudgetBalance[]> {
    const response = await foroApiClient.put<BudgetBalance[]>(`${BASE}/${id}/balances`, { balances });
    return response.data;
  }

  async getVariance(
    id: number,
    options: { mode: 'annual' | 'ytd'; asOf?: string },
  ): Promise<BudgetVariance> {
    const response = await foroApiClient.get<BudgetVariance>(`${BASE}/${id}/variance`, {
      mode: options.mode,
      ...(options.asOf ? { asOf: options.asOf } : {}),
    });
    return response.data;
  }

  async getMonthlyVariance(
    id: number,
    options: { mode: 'annual' | 'ytd'; asOf?: string },
  ): Promise<BudgetMonthlyVariance> {
    const response = await foroApiClient.get<BudgetMonthlyVariance>(
      `${BASE}/${id}/variance/monthly`,
      {
        mode: options.mode,
        ...(options.asOf ? { asOf: options.asOf } : {}),
      },
    );
    return response.data;
  }

  async getProjectRollup(id: number): Promise<BudgetProjectRollup[]> {
    const response = await foroApiClient.get<BudgetProjectRollup[]>(`${BASE}/${id}/projects`);
    return response.data;
  }

  async listCategories(businessId: number): Promise<BudgetCategory[]> {
    const response = await foroApiClient.get<BudgetCategory[]>(CATEGORIES, {
      businessId,
      limit: 200,
    });
    return response.data;
  }

  async createCategory(input: CreateBudgetCategoryInput): Promise<BudgetCategory> {
    const response = await foroApiClient.post<BudgetCategory>(CATEGORIES, input);
    return response.data;
  }

  async updateCategory(id: number, input: Partial<CreateBudgetCategoryInput>): Promise<BudgetCategory> {
    const response = await foroApiClient.put<BudgetCategory>(`${CATEGORIES}/${id}`, input);
    return response.data;
  }

  async deactivateCategory(id: number): Promise<void> {
    await foroApiClient.delete(`${CATEGORIES}/${id}`);
  }
}

export const budgetService = new BudgetService();
export default budgetService;

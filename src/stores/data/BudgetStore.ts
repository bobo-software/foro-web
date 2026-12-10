import { create } from 'zustand';
import { budgetService } from '@/services/budgetService';
import { useBusinessStore } from './BusinessStore';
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

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

/** Guards against an older variance request overwriting a newer one. */
let varianceRequestId = 0;

function requiredBusinessId(): number {
  const businessId = useBusinessStore.getState().currentBusiness?.id;
  if (businessId == null) throw new Error('Select a business first');
  return businessId;
}

interface BudgetState {
  config: BudgetConfig | null;
  budgets: Budget[];
  categories: BudgetCategory[];
  currentBudget: Budget | null;
  currentCategories: BudgetCategory[];
  currentLines: BudgetLine[];
  currentBalances: BudgetBalance[];
  variance: BudgetVariance | null;
  monthlyVariance: BudgetMonthlyVariance | null;
  projectRollup: BudgetProjectRollup[];
  loading: boolean;
  loadingVariance: boolean;
  saving: boolean;
  error: string | null;
  fetchConfig: () => Promise<BudgetConfig | null>;
  fetchBudgets: () => Promise<void>;
  fetchCategories: () => Promise<void>;
  fetchFull: (id: number) => Promise<BudgetFull>;
  fetchVariance: (id: number, options: { mode: 'annual' | 'ytd'; asOf?: string }) => Promise<void>;
  fetchProjectRollup: (id: number) => Promise<void>;
  createBudget: (input: Omit<CreateBudgetInput, 'businessId'>) => Promise<Budget>;
  updateBudget: (id: number, input: UpdateBudgetInput) => Promise<Budget>;
  deleteBudget: (id: number) => Promise<void>;
  saveLines: (id: number, lines: SaveBudgetLineInput[]) => Promise<BudgetLine[]>;
  saveBalances: (id: number, balances: SaveBudgetBalanceInput[]) => Promise<BudgetBalance[]>;
  createCategory: (input: Omit<CreateBudgetCategoryInput, 'businessId'>) => Promise<BudgetCategory>;
  updateCategory: (id: number, input: Partial<CreateBudgetCategoryInput>) => Promise<BudgetCategory>;
  deactivateCategory: (id: number) => Promise<void>;
  clearError: () => void;
}

export const useBudgetStore = create<BudgetState>((set) => ({
  config: null,
  budgets: [],
  categories: [],
  currentBudget: null,
  currentCategories: [],
  currentLines: [],
  currentBalances: [],
  variance: null,
  monthlyVariance: null,
  projectRollup: [],
  loading: false,
  loadingVariance: false,
  saving: false,
  error: null,

  async fetchConfig() {
    set({ error: null });
    try {
      const config = await budgetService.getConfig(requiredBusinessId());
      set({ config });
      return config;
    } catch (err) {
      set({ config: null, error: errorMessage(err, 'Failed to load budget settings') });
      return null;
    }
  },

  async fetchBudgets() {
    set({ loading: true, error: null });
    try {
      const budgets = await budgetService.listBudgets(requiredBusinessId());
      set({ budgets, loading: false });
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to load budgets'), loading: false, budgets: [] });
    }
  },

  async fetchCategories() {
    set({ error: null });
    try {
      const categories = await budgetService.listCategories(requiredBusinessId());
      set({ categories });
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to load budget categories'), categories: [] });
    }
  },

  async fetchFull(id) {
    set({ loading: true, error: null });
    try {
      const full = await budgetService.getFull(id);
      set({
        currentBudget: full.budget,
        currentCategories: full.categories,
        currentLines: full.lines,
        currentBalances: full.balances ?? [],
        loading: false,
      });
      return full;
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to load budget'), loading: false });
      throw err;
    }
  },

  async fetchVariance(id, options) {
    const requestId = ++varianceRequestId;
    set({ loadingVariance: true, error: null });
    try {
      const [variance, monthlyVariance] = await Promise.all([
        budgetService.getVariance(id, options),
        budgetService.getMonthlyVariance(id, options),
      ]);
      if (requestId !== varianceRequestId) return;
      set({ variance, monthlyVariance, loadingVariance: false });
    } catch (err) {
      if (requestId !== varianceRequestId) return;
      set({
        error: errorMessage(err, 'Failed to load budget variance'),
        loadingVariance: false,
        variance: null,
        monthlyVariance: null,
      });
    }
  },

  async fetchProjectRollup(id) {
    try {
      const projectRollup = await budgetService.getProjectRollup(id);
      set({ projectRollup });
    } catch {
      set({ projectRollup: [] });
    }
  },

  async createBudget(input) {
    set({ saving: true, error: null });
    try {
      const budget = await budgetService.createBudget({
        ...input,
        businessId: requiredBusinessId(),
      });
      set((state) => ({ budgets: [budget, ...state.budgets], saving: false }));
      return budget;
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to create budget'), saving: false });
      throw err;
    }
  },

  async updateBudget(id, input) {
    set({ saving: true, error: null });
    try {
      const budget = await budgetService.updateBudget(id, input);
      set((state) => ({
        budgets: state.budgets.map((item) => (item.id === id ? budget : item)),
        currentBudget: state.currentBudget?.id === id ? budget : state.currentBudget,
        saving: false,
      }));
      return budget;
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to update budget'), saving: false });
      throw err;
    }
  },

  async deleteBudget(id) {
    set({ saving: true, error: null });
    try {
      await budgetService.deleteBudget(id);
      set((state) => ({
        budgets: state.budgets.filter((item) => item.id !== id),
        currentBudget: state.currentBudget?.id === id ? null : state.currentBudget,
        saving: false,
      }));
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to delete budget'), saving: false });
      throw err;
    }
  },

  async saveLines(id, lines) {
    set({ saving: true, error: null });
    try {
      const saved = await budgetService.saveLines(id, lines);
      set({ currentLines: saved, saving: false });
      return saved;
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to save budget lines'), saving: false });
      throw err;
    }
  },

  async saveBalances(id, balances) {
    set({ saving: true, error: null });
    try {
      const saved = await budgetService.saveBalances(id, balances);
      set({ currentBalances: saved, saving: false });
      return saved;
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to save budget balances'), saving: false });
      throw err;
    }
  },

  async createCategory(input) {
    set({ saving: true, error: null });
    try {
      const category = await budgetService.createCategory({
        ...input,
        businessId: requiredBusinessId(),
      });
      set((state) => ({ categories: [...state.categories, category], saving: false }));
      return category;
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to create category'), saving: false });
      throw err;
    }
  },

  async updateCategory(id, input) {
    set({ saving: true, error: null });
    try {
      const category = await budgetService.updateCategory(id, input);
      set((state) => ({
        categories: state.categories.map((item) => (item.id === id ? category : item)),
        currentCategories: state.currentCategories.map((item) => (item.id === id ? category : item)),
        saving: false,
      }));
      return category;
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to update category'), saving: false });
      throw err;
    }
  },

  async deactivateCategory(id) {
    set({ saving: true, error: null });
    try {
      await budgetService.deactivateCategory(id);
      set((state) => ({
        categories: state.categories.map((item) =>
          item.id === id ? { ...item, isActive: false } : item,
        ),
        currentCategories: state.currentCategories.map((item) =>
          item.id === id ? { ...item, isActive: false } : item,
        ),
        saving: false,
      }));
    } catch (err) {
      set({ error: errorMessage(err, 'Failed to deactivate category'), saving: false });
      throw err;
    }
  },

  clearError() {
    set({ error: null });
  },
}));

export default useBudgetStore;

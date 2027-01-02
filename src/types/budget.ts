export type BudgetStatus = 'draft' | 'active' | 'closed' | 'archived';
export type BudgetBasis = 'accrual' | 'cash';
export type BudgetCategoryKind = 'income' | 'expense';
export type BudgetCategorySection = 'income' | 'expense' | 'other_spend';
export type BudgetCategorySource =
  | 'sales'
  | 'bills'
  | 'expense_category'
  | 'payroll'
  | 'tax'
  | 'manual';

export interface Budget {
  id: number;
  businessId: number;
  name: string;
  periodStart: string;
  periodEnd: string;
  status: BudgetStatus;
  currency: string;
  basis: BudgetBasis;
  createdByUserId: number | null;
  notes: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  deletedAt: string | null;
}

export interface BudgetCategory {
  id: number;
  businessId: number;
  name: string;
  kind: BudgetCategoryKind;
  section: BudgetCategorySection;
  source: BudgetCategorySource;
  sourceKey: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetLine {
  id: number;
  budgetId: number;
  categoryId: number;
  periodMonth: string;
  amount: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetFull {
  budget: Budget;
  categories: BudgetCategory[];
  lines: BudgetLine[];
  balances: BudgetBalance[];
}

export interface BudgetBalance {
  id: number;
  budgetId?: number;
  businessId?: number;
  name: string;
  type?: string;
  currency?: string;
  openingBalance?: string;
  balance: string;
  sortOrder: number;
  notes: string | null;
  isArchived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetFinancialYear {
  code: string;
  startsOn: string;
  endsOn: string;
}

export interface BudgetConfig {
  businessId: number;
  vatRegistered: boolean;
  profileMissing: boolean;
  financialYearEndMonth: number;
  financialYears: BudgetFinancialYear[];
  defaultCurrency: string;
  basis: BudgetBasis;
}

export interface VarianceTotals {
  budget: number;
  actual: number;
  variance: number;
  variancePct: number | null;
  favourable: boolean;
}

export interface BudgetVarianceLine extends VarianceTotals {
  id: number;
  categoryId: number;
  name: string;
  kind: BudgetCategoryKind;
  section: BudgetCategorySection;
  source: BudgetCategorySource;
  sourceKey: string;
  hasBudget: boolean;
  budgetByMonth: Record<string, number>;
  actualByMonth: Record<string, number>;
}

export interface BudgetVarianceMonth {
  month: string;
  income: VarianceTotals;
  expense: VarianceTotals;
  net: VarianceTotals;
}

export type BudgetActualsBasis = 'documents' | 'ledger';

export interface BudgetVariance {
  budgetId: number;
  businessId: number;
  currency: string;
  periodStart: string;
  periodEnd: string;
  mode: 'annual' | 'ytd';
  basis?: BudgetActualsBasis;
  asOf: string;
  vatRegistered: boolean;
  months: string[];
  income: VarianceTotals;
  expense: VarianceTotals;
  net: VarianceTotals;
  lines: BudgetVarianceLine[];
  monthly: BudgetVarianceMonth[];
}

export interface BudgetMonthlyVariance {
  budgetId: number;
  mode: 'annual' | 'ytd';
  asOf: string;
  months: string[];
  income: VarianceTotals;
  expense: VarianceTotals;
  net: VarianceTotals;
  monthly: BudgetVarianceMonth[];
}

export interface SaveBudgetLineInput {
  categoryId: number;
  periodMonth: string;
  amount: number | string;
  notes?: string | null;
}

export interface SaveBudgetBalanceInput {
  name: string;
  balance: number | string;
  sortOrder?: number;
  notes?: string | null;
}

export interface CreateBudgetInput {
  businessId: number;
  name: string;
  periodStart: string;
  periodEnd: string;
  status?: BudgetStatus;
  currency?: string;
  basis?: BudgetBasis;
  notes?: string | null;
}

export interface UpdateBudgetInput {
  name?: string;
  periodStart?: string;
  periodEnd?: string;
  status?: BudgetStatus;
  currency?: string;
  basis?: BudgetBasis;
  notes?: string | null;
}

export interface CreateBudgetCategoryInput {
  businessId: number;
  name: string;
  kind: BudgetCategoryKind;
  section?: BudgetCategorySection;
  source: BudgetCategorySource;
  sourceKey?: string;
  sortOrder?: number;
  isActive?: boolean;
}

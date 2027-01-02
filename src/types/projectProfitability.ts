export interface ProjectProfitabilityAccountLine {
  accountId: number;
  code: string;
  name: string;
  type: string;
  amount: number;
}

export interface ProjectProfitabilityRow {
  projectId: number | null;
  companyId: number | null;
  name: string;
  code: string | null;
  status: string | null;
  revenue: number;
  cogs: number;
  directCosts: number;
  totalCosts: number;
  grossProfit: number;
  grossMarginPct: number | null;
  hours: number;
  billableHours: number;
  effectiveHourlyRate: number | null;
  budgetHours: number | null;
  budgetAmount: number | null;
  budgetUtilisationPct: number | null;
  wip: number;
  accounts: ProjectProfitabilityAccountLine[];
}

export interface ProjectProfitabilityTotals {
  revenue: number;
  cogs: number;
  directCosts: number;
  totalCosts: number;
  grossProfit: number;
  grossMarginPct: number | null;
  hours: number;
  billableHours: number;
  effectiveHourlyRate: number | null;
  wip: number;
}

export interface ProjectProfitabilityReport {
  businessId: number;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  currency: string;
  selectedProjectId: number | null;
  selected: ProjectProfitabilityRow | null;
  projects: ProjectProfitabilityRow[];
  unassigned: ProjectProfitabilityRow;
  totals: ProjectProfitabilityTotals;
  reconciliation: {
    ledgerRevenue: number;
    ledgerCosts: number;
    projectsRevenue: number;
    projectsCosts: number;
    unassignedRevenue: number;
    unassignedCosts: number;
    revenueVariance: number;
    costVariance: number;
  };
  notes: string[];
}

export interface CockpitAlert {
  key: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  link: string;
}

export interface OwnerCockpit {
  businessId: number;
  asOf: string;
  generatedAt: string;
  cashPosition: {
    total: number;
    accounts: Array<{ accountId: number; code: string; name: string; balance: number }>;
  };
  receivables: { total: number; overdue: number; current: number };
  payables: { total: number; overdue: number; current: number };
  vat: {
    periodStart: string;
    periodEnd: string;
    vatRegistered: boolean;
    totalOutputVat: number;
    totalInputVat: number;
    vatPayable: number;
  };
  bankReconciliation: {
    mappedAccounts: number;
    unreconciledStatementCount: number;
    lastImportAt: string | null;
  };
  alerts: CockpitAlert[];
}

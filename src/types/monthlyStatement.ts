export interface MonthlyStatementSettings {
  businessId: number;
  isEnabled: boolean;
  sendDay: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface UpdateMonthlyStatementSettingsInput {
  businessId: number;
  isEnabled: boolean;
  sendDay: number;
}

export interface MonthlyStatementDelivery {
  id: number;
  businessId: number;
  companyId: number;
  companyName?: string | null;
  periodMonth: string;
  kind: 'statement' | 'settled';
  recipientEmail: string;
  status: 'pending' | 'sent' | 'failed';
  balances: Record<string, number> | null;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string | null;
}

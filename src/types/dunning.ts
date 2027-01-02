export interface DunningSettings {
  businessId: number;
  isEnabled: boolean;
  scheduleDays: number[];
  defaultScheduleDays: number[];
  maxStages: number;
  maxDay: number;
  pausedByAutomation: boolean;
}

export interface UpdateDunningSettingsInput {
  businessId: number;
  isEnabled: boolean;
  scheduleDays: number[];
}

export interface DunningReminder {
  id: number;
  businessId: number;
  companyId: number | null;
  invoiceId: number;
  invoiceNumber: string;
  customerName: string;
  recipientEmail: string;
  recipientName: string | null;
  stageDays: number;
  daysOverdue: number;
  amount: string;
  currency: string;
  status: 'pending' | 'sent' | 'failed';
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

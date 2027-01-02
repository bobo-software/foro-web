export type RecurringInterval = 'weekly' | 'monthly' | 'yearly';
export type RecurringStatus = 'active' | 'paused' | 'completed' | 'cancelled';
export type RecurringIssueMode = 'draft' | 'sent';

export interface RecurringInvoice {
  id: number;
  businessId: number;
  companyId: number | null;
  projectId: number | null;
  customerName: string;
  customerEmail: string | null;
  customerAddress: string | null;
  customerVatNumber: string | null;
  deliveryAddress: string | null;
  deliveryConditions: string | null;
  orderNumber: string | null;
  terms: string | null;
  currency: string | null;
  taxRate: string | null;
  discountPercent: string | null;
  notes: string | null;
  dueInDays: number;
  intervalType: RecurringInterval;
  nextRunDate: string;
  endsOn: string | null;
  status: RecurringStatus;
  issueMode: RecurringIssueMode;
  lastRunAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface RecurringInvoiceItem {
  id: number;
  recurringInvoiceId: number;
  itemId: number | null;
  description: string;
  quantity: number;
  unitPrice: string;
  total: string;
  sku: string | null;
  unitType: string;
  discountPercent: string | null;
}

export interface RecurringInvoiceTotals {
  linesSubtotal: number;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  total: number;
}

export interface GeneratedRecurringInvoice {
  id: number;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  status: string;
  total: string;
  currency: string | null;
}

export interface RecurringInvoiceDetail extends RecurringInvoice {
  items: RecurringInvoiceItem[];
  totals: RecurringInvoiceTotals;
  generatedInvoices: GeneratedRecurringInvoice[];
}

export interface CreateRecurringFromInvoiceInput {
  intervalType: RecurringInterval;
  nextRunDate: string;
  dueInDays?: number;
  endsOn?: string | null;
  issueMode?: RecurringIssueMode;
  status?: 'active' | 'paused';
}

export interface UpdateRecurringInvoiceInput {
  intervalType?: RecurringInterval;
  nextRunDate?: string;
  dueInDays?: number;
  endsOn?: string | null;
  issueMode?: RecurringIssueMode;
  status?: 'active' | 'paused' | 'cancelled';
  customerName?: string;
  customerEmail?: string | null;
  notes?: string | null;
}

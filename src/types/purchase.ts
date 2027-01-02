import type { TaxCode } from './taxCodes';

export type PurchaseOrderStatus = 'draft' | 'sent' | 'received' | 'cancelled';
export type BillStatus = 'unpaid' | 'partially_paid' | 'paid' | 'cancelled';
export type PurchaseOrderApprovalStatus = 'not_required' | 'pending' | 'approved';

export interface PurchaseOrder {
  id?: number;
  company_id?: number | null;
  supplier_id?: number | null;
  business_id?: number | null;
  project_id?: number | null;
  po_number: string;
  status: PurchaseOrderStatus;
  quote_reference?: string;
  approval_status?: PurchaseOrderApprovalStatus;
  issue_date: string;
  expected_delivery_date?: string;
  subtotal: number;
  tax_rate?: number;
  tax_amount?: number;
  total: number;
  currency?: string;
  discount_percent?: number;
  notes?: string;
  received_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PurchaseOrderItem {
  id?: number;
  purchase_order_id: number;
  item_id?: number | null;
  supplier_item_id?: number | null;
  description: string;
  quantity: number;
  unit_cost: number;
  total: number;
  sku?: string;
  unit_type?: 'qty' | 'hrs';
  discount_percent?: number;
}

export interface CreatePurchaseOrderDto {
  company_id?: number;
  supplier_id?: number;
  business_id: number;
  project_id?: number;
  status: PurchaseOrderStatus;
  quote_reference?: string;
  approval_status?: PurchaseOrderApprovalStatus;
  issue_date: string;
  expected_delivery_date?: string;
  subtotal: number;
  tax_rate?: number;
  tax_amount?: number;
  total: number;
  currency?: string;
  discount_percent?: number;
  notes?: string;
}

export interface Bill {
  id?: number;
  company_id?: number | null;
  supplier_id?: number | null;
  business_id?: number | null;
  purchase_order_id?: number | null;
  bill_number: string;
  status: BillStatus;
  issue_date: string;
  due_date?: string;
  subtotal: number;
  tax_rate?: number;
  tax_code?: TaxCode;
  tax_amount?: number;
  total: number;
  currency?: string;
  notes?: string;
  /** Optional GL expense account (chart_of_accounts) for the P&L posting. */
  ledger_account_id?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface BillAccountLine {
  ledger_account_id: number;
  amount: number;
  description?: string;
}

export interface BillPayment {
  id?: number;
  bill_id: number;
  business_id?: number | null;
  amount: number;
  currency?: string;
  date: string;
  reference?: string;
  payment_method?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CreateBillPaymentDto {
  bill_id: number;
  business_id: number;
  amount: number;
  currency?: string;
  date: string;
  reference?: string;
  payment_method?: string;
}

export interface RecordExpenseDto {
  business_id: number;
  supplier_id: number;
  supplier_item_id?: number;
  amount: number;
  date: string;
  currency?: string;
  tax_code?: TaxCode;
  payment_method?: string;
  reference?: string;
  notes?: string;
  recurrence_interval?: 'weekly' | 'monthly' | 'yearly' | null;
  next_expected_payment_date?: string | null;
  /** Optional GL expense account for a single-account bill. */
  ledger_account_id?: number | null;
  /** Optional net (ex-VAT) splits across expense accounts. */
  lines?: BillAccountLine[];
}

export interface RecordExpenseResult {
  bill: Bill;
  payment: BillPayment;
}

export interface PurchaseApprovalSetting {
  id?: number;
  business_id: number;
  auto_approve_threshold?: number | null;
  currency?: string;
}

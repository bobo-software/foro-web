export type AllocationAuditIssueType =
  | 'payment_without_allocation'
  | 'payment_unallocated'
  | 'payment_overallocated'
  | 'allocation_invalid_payment'
  | 'allocation_invalid_invoice'
  | 'credit_note_unlinked'
  | 'credit_note_invalid_link'
  | 'credit_note_overapplied'
  | 'bill_payment_invalid_bill'
  | 'bill_overpaid'
  | 'bill_status_mismatch';

export interface AllocationAuditIssue {
  type: AllocationAuditIssueType;
  severity: 'error' | 'warning';
  entityType: 'payment' | 'payment_allocation' | 'invoice' | 'bill' | 'bill_payment';
  entityId: number;
  reference: string | null;
  message: string;
  amount?: number;
}

export interface AllocationAuditSummary {
  invoices: number;
  payments: number;
  allocations: number;
  bills: number;
  billPayments: number;
  creditNotes: number;
  issues: number;
  errors: number;
  warnings: number;
}

export interface AllocationAuditReport {
  businessId: number;
  generatedAt: string;
  ok: boolean;
  summary: AllocationAuditSummary;
  issues: AllocationAuditIssue[];
}

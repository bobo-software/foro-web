export type ExpenseCaptureStatus = 'draft' | 'needs_review' | 'failed' | 'posted' | 'discarded';
export type ExpenseCaptureTargetKind = 'expense' | 'bill';

export interface ExpenseCaptureDraft {
  id: number;
  businessId: number;
  createdByUserId: number | null;
  targetKind: ExpenseCaptureTargetKind;
  status: ExpenseCaptureStatus;
  clientCaptureId: string | null;
  attachmentPath: string;
  fileName: string;
  contentType: string | null;
  fileSize: number;
  extracted: Record<string, unknown> | null;
  supplierName: string | null;
  documentDate: string | null;
  subtotal: number | null;
  vatAmount: number | null;
  total: number | null;
  currency: string;
  category: string;
  lineItems: Array<{
    description?: string;
    quantity?: number | null;
    unitPrice?: number | null;
    total?: number | null;
  }>;
  confidence: number | null;
  lowConfidence: boolean;
  warnings: string[];
  errorMessage: string | null;
  notes: string | null;
  expenseId: number | null;
  billId: number | null;
  postedAt: string | null;
  reviewedByUserId: number | null;
  reviewedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ExpenseCaptureConfirmInput {
  businessId: number;
  targetKind?: ExpenseCaptureTargetKind;
  supplierName?: string | null;
  supplierId?: number;
  documentDate?: string;
  total?: number | string;
  vatAmount?: number | string;
  currency?: string;
  category?: string;
  paymentMethod?: string;
  reference?: string | null;
  notes?: string | null;
}

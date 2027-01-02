import { formatCurrency } from '../../utils/currency';
import type { AssistantAction, AssistantActionKind, AssistantTier } from '../../types/assistant';

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const cleaned = value.trim().replace(/[R,\s]/g, '');
    if (cleaned === '') return fallback;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function asString(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return fallback;
}

export function asIsoDateInput(value: unknown): string {
  const raw = asString(value);
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw);
  if (match) return match[1];
  return new Date().toISOString().slice(0, 10);
}

export function formatMoney(value: unknown, currency?: string): string {
  return formatCurrency(asNumber(value), currency || 'ZAR');
}

export interface PreviewLineInput {
  quantity: number;
  unitPrice: number;
  discountPercent?: number;
}

export interface PreviewTotals {
  linesSubtotal: number;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  total: number;
}

export function computePreviewLineTotal(line: PreviewLineInput): number {
  const gross = line.quantity * line.unitPrice;
  return round2(gross * (1 - (line.discountPercent ?? 0) / 100));
}

/** Mirrors the server's computeDocumentTotals so the preview matches on confirm. */
export function computePreviewTotals(
  lines: PreviewLineInput[],
  taxRate: number,
  discountPercent: number,
): PreviewTotals {
  const linesSubtotal = round2(
    lines.reduce(
      (sum, line) => sum + computePreviewLineTotal({ ...line, discountPercent: line.discountPercent ?? 0 }),
      0,
    ),
  );
  const discountAmount = round2(linesSubtotal * ((discountPercent || 0) / 100));
  const subtotal = round2(linesSubtotal - discountAmount);
  const taxAmount = round2(subtotal * ((taxRate || 0) / 100));
  const total = round2(subtotal + taxAmount);
  return { linesSubtotal, discountAmount, subtotal, taxAmount, total };
}

export function extractionConfidenceInfo(
  value: unknown,
): { label: string; tone: 'high' | 'medium' | 'low' } | null {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(n) || n < 0 || n > 1) return null;
  const percent = Math.round(n * 100);
  if (n >= 0.85) return { label: `High extraction confidence (${percent}%)`, tone: 'high' };
  if (n >= 0.65) return { label: `Medium extraction confidence (${percent}%)`, tone: 'medium' };
  return {
    label: `Low extraction confidence (${percent}%) — check the amounts carefully`,
    tone: 'low',
  };
}

export function actionKindLabel(kind: AssistantActionKind): string {
  switch (kind) {
    case 'invoice_draft':
      return 'Invoice draft';
    case 'quotation_draft':
      return 'Quotation draft';
    case 'expense':
      return 'Expense';
    case 'bill':
      return 'Supplier bill';
    case 'mark_invoice_paid':
      return 'Invoice payment';
    case 'credit_note':
      return 'Credit note';
    case 'purchase_order':
      return 'Purchase order';
    case 'invoice_update':
      return 'Invoice update';
    case 'quotation_update':
      return 'Quotation update';
    case 'account_update':
      return 'Account update';
    case 'bank_action':
      return 'Bank reconciliation';
    default:
      return 'Draft';
  }
}

export function deriveActionLink(action: AssistantAction): string | null {
  if (action.status !== 'confirmed' || action.resultEntityId == null) return null;
  if (action.resultEntityType === 'invoice') return `/app/invoices/${action.resultEntityId}`;
  if (action.resultEntityType === 'quotation') return `/app/quotations/${action.resultEntityId}`;
  if (action.resultEntityType === 'expense') return '/app/finance/expenses';
  if (action.resultEntityType === 'bill') return '/app/finance/expenses';
  if (action.resultEntityType === 'purchase_order') {
    return `/app/documents/purchase-orders/${action.resultEntityId}`;
  }
  if (action.resultEntityType === 'account' || action.kind === 'account_update') {
    return `/app/finance/expenses/accounts/${action.resultEntityId}`;
  }
  if (action.kind === 'bank_action') return '/app/accounting?tab=bank';
  if (action.kind === 'invoice_draft' || action.kind === 'credit_note' || action.kind === 'invoice_update') {
    return `/app/invoices/${action.resultEntityId}`;
  }
  if (action.kind === 'quotation_draft' || action.kind === 'quotation_update') {
    return `/app/quotations/${action.resultEntityId}`;
  }
  if (action.kind === 'purchase_order') {
    return `/app/documents/purchase-orders/${action.resultEntityId}`;
  }
  return null;
}

export function actionLinkLabel(action: AssistantAction): string {
  if (
    action.resultEntityType === 'quotation' ||
    action.kind === 'quotation_draft' ||
    action.kind === 'quotation_update'
  ) {
    return 'Open quotation';
  }
  if (action.resultEntityType === 'expense' || action.kind === 'expense') return 'Open expenses';
  if (action.resultEntityType === 'bill' || action.kind === 'bill') return 'Open supplier bills';
  if (action.resultEntityType === 'purchase_order' || action.kind === 'purchase_order') {
    return 'Open purchase order';
  }
  if (action.resultEntityType === 'account' || action.kind === 'account_update') {
    return 'Open account';
  }
  if (action.kind === 'mark_invoice_paid') return 'Open invoice';
  if (action.kind === 'credit_note') return 'Open credit note';
  if (action.kind === 'invoice_update') return 'Open invoice';
  if (action.kind === 'bank_action') return 'Open bank reconciliation';
  return 'Open invoice';
}

export function formatWhen(value: string | null): string {
  if (!value) return '';
  const normalized = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(value)
    ? value
    : `${value.includes('T') ? value : value.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' });
}

export function errorMessageFrom(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export const ASSISTANT_TIER_LABELS: Record<AssistantTier, string> = {
  free: 'Free',
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
};

export function assistantTierLabel(tier: AssistantTier | null | undefined): string {
  return tier ? ASSISTANT_TIER_LABELS[tier] ?? 'Free' : 'Free';
}

export function nextAssistantTier(tier: AssistantTier | null | undefined): 'bronze' | 'silver' | 'gold' | null {
  if (tier === 'free') return 'bronze';
  if (tier === 'bronze') return 'silver';
  if (tier === 'silver') return 'gold';
  return null;
}

export function nextTierLabel(tier: AssistantTier | null | undefined): string | null {
  const next = nextAssistantTier(tier);
  return next ? ASSISTANT_TIER_LABELS[next] : null;
}

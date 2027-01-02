export type AssistantTier = 'free' | 'bronze' | 'silver' | 'gold';

export interface AssistantUsageCounter {
  used: number;
  limit: number;
  percent: number;
}

export interface AssistantUsageSummary {
  periodStart: string;
  turns: AssistantUsageCounter;
  pages: AssistantUsageCounter;
  voiceSeconds: AssistantUsageCounter & { limitMinutes: number };
  warnRatio: number;
}

export const ASSISTANT_QUICK_SURFACES = [
  'dashboard',
  'companies',
  'invoices',
  'quotations',
  'credit_notes',
  'purchasing',
  'purchase_orders',
  'suppliers',
  'bills',
  'expenses',
  'payments',
  'stock',
  'projects',
  'tasks',
  'payroll',
  'tax',
  'budgeting',
] as const;
export type AssistantQuickSurface = (typeof ASSISTANT_QUICK_SURFACES)[number];

export interface AssistantAccessState {
  locked: boolean;
  enabled: boolean;
  tier: AssistantTier;
  role: string;
  usage: AssistantUsageSummary;
}

export interface AssistantConversation {
  id: number;
  businessId: number;
  userId: number;
  title: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AssistantMessage {
  id: number;
  conversationId: number;
  role: 'user' | 'assistant';
  content: string;
  metadata: Record<string, unknown> | null;
  createdAt: string | null;
  feedback?: { rating: 'up' | 'down'; comment?: string | null } | null;
}

export type AssistantActionKind =
  | 'invoice_draft'
  | 'quotation_draft'
  | 'expense'
  | 'bill'
  | 'mark_invoice_paid'
  | 'credit_note'
  | 'purchase_order'
  | 'invoice_update'
  | 'quotation_update'
  | 'account_update'
  | 'bank_action';

export type AssistantActionStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired';

export interface AssistantAction {
  id: number;
  conversationId: number;
  messageId: number | null;
  kind: AssistantActionKind;
  payload: Record<string, unknown>;
  status: AssistantActionStatus;
  resultEntityType: string | null;
  resultEntityId: number | null;
  expiresAt: string;
  createdAt: string | null;
}

export interface AssistantAttachmentMeta {
  id: number;
  originalFilename: string;
  mimeType: string;
  kind: string;
  status: string;
  sizeBytes: number;
  pageCount: number;
}

export interface StagedAttachment {
  localId: string;
  attachmentId?: number;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  kind?: 'image' | 'pdf';
  uploading: boolean;
  error?: string;
}

export interface AssistantSsePreviewEvent {
  type: 'preview';
  actionId: number;
  kind: AssistantActionKind;
  payload: Record<string, unknown>;
}

export type AssistantSseEvent =
  | { type: 'status'; label: string }
  | { type: 'text_delta'; delta: string }
  | AssistantSsePreviewEvent
  | {
      type: 'done';
      conversationId: number;
      userMessageId: number;
      assistantMessageId: number;
      actions: Array<{ actionId: number; kind: AssistantActionKind }>;
      usage: AssistantUsageSummary;
    }
  | { type: 'error'; code: string; message: string };

export type AssistantDashboardSseEvent =
  | { type: 'status'; label: string }
  | { type: 'text_delta'; delta: string }
  | { type: 'done'; usage: AssistantUsageSummary }
  | { type: 'error'; code: string; message: string };

export interface AssistantStreamError {
  code: string;
  message: string;
}

export interface ConfirmActionResult {
  actionId: number;
  kind: AssistantActionKind;
  resultEntityType: 'invoice' | 'quotation' | 'expense' | 'bill' | 'purchase_order' | 'account';
  resultEntityId: number;
  link: string;
  payload: Record<string, unknown>;
  wasEdited?: boolean;
}

export interface TranscribeResult {
  text: string;
  durationMs: number;
  usage: { voiceSeconds: number; remainingSeconds: number };
}

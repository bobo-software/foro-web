import type { JournalEntryDetail } from './ledger';

export interface PracticeClientHealth {
  periodMonth: string;
  periodStatus: 'open' | 'closed';
  lastClosedPeriod: string | null;
  unreconciledBankLines: number;
  vatRegistered: boolean;
  vatPayable: number;
  overdueReceivables: number;
  overduePayables: number;
  ledgerOutOfSync: boolean;
  ledgerPendingCount: number;
  pendingJournalReviews: number;
  closeChecklistDone: number;
  closeChecklistTotal: number;
}

export interface PracticeClient {
  businessId: number;
  name: string;
  role: string;
  health: PracticeClientHealth;
}

export type CloseChecklistStatus = 'pending' | 'in_progress' | 'done' | 'blocked';

export interface CloseChecklistItem {
  key: string;
  title: string;
  description: string;
  status: CloseChecklistStatus;
  notes: string | null;
  completedByUserId: number | null;
  completedAt: string | null;
  updatedAt: string | null;
}

export interface CloseChecklistResponse {
  businessId: number;
  periodMonth: string;
  items: CloseChecklistItem[];
  progress: { done: number; inProgress: number; blocked: number; total: number };
}

export interface PracticeJournalReviewEntry extends JournalEntryDetail {
  preparedBy: { id: number; name: string | null; email: string | null } | null;
  reviewedBy: { id: number; name: string | null; email: string | null } | null;
}

export interface PracticeJournalReviewsResponse {
  businessId: number;
  counts: { pending: number; approved: number; rejected: number };
  entries: PracticeJournalReviewEntry[];
}

export type DocumentRequestStatus = 'pending' | 'received' | 'cancelled';

export interface PracticeDocumentRequest {
  id: number;
  businessId: number;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: DocumentRequestStatus;
  requestedByUserId: number | null;
  fileName: string | null;
  contentType: string | null;
  fileSize: number | null;
  uploadedAt: string | null;
  uploaderNote: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  portalToken?: string;
  portalUrl?: string;
}

export interface DocumentRequestPortalPreview {
  id: number;
  businessName: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: DocumentRequestStatus;
  fileName: string | null;
  fileSize: number | null;
  uploadedAt: string | null;
  canUpload: boolean;
}

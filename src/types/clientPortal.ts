import type { StatementRow } from './statementPortal';
import type { VatReport } from './vatReport';

export type PortalPackType = 'statement' | 'vat' | 'aged';
export type PortalShareStatus = 'active' | 'expired' | 'revoked';
export type PortalDocumentRequestStatus = 'pending' | 'received' | 'cancelled';

export interface PortalReportShare {
  id: number;
  businessId: number;
  companyId: number;
  contactEmail: string;
  packType: PortalPackType;
  title: string;
  asOf: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  status: PortalShareStatus;
  createdByUserId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface PortalAgedRow {
  key: string;
  partyId: number | null;
  name: string;
  currency: string;
  current: number;
  d1_30: number;
  d31_60: number;
  d61_90: number;
  d90_plus: number;
  total: number;
  documents: Array<{
    id: number;
    documentNumber: string;
    issueDate: string;
    dueDate: string;
    total: number;
    paid: number;
    credited: number;
    remaining: number;
    daysOverdue: number;
    bucket: string;
  }>;
}

export interface PortalAgedCurrencyTotal {
  currency: string;
  current: number;
  d1_30: number;
  d31_60: number;
  d61_90: number;
  d90_plus: number;
  total: number;
}

export type PortalPackData =
  | { asOf: string | null; rows: StatementRow[]; balances: Record<string, number> }
  | { asOf: string; rows: PortalAgedRow[]; currencyTotals: PortalAgedCurrencyTotal[] }
  | { report: VatReport };

export interface ContactPortalPack {
  share: PortalReportShare;
  data: PortalPackData;
}

export interface PortalDocumentRequest {
  id: number;
  businessId: number;
  companyId: number;
  contactEmail: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  expiresAt: string | null;
  status: PortalDocumentRequestStatus;
  requestedByUserId: number | null;
  fileName: string | null;
  contentType: string | null;
  fileSize: number | null;
  uploadedAt: string | null;
  uploaderNote: string | null;
  createdAt: string;
  updatedAt: string;
  expired: boolean;
  canUpload: boolean;
  portalUrl?: string;
}

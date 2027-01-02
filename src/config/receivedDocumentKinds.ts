/**
 * Single source of truth for the kinds of documents a linked Foro business can
 * send the current business (FORO-7). API kind, URL segment, labels and display
 * capabilities live here so adding a kind does not mean editing every view.
 */

export type ReceivedDocumentKind = 'quotation' | 'invoice' | 'signing';

interface ReceivedDocumentBase {
  id: number;
  issueDate: string;
  status: string;
  /** The current business's company row for the sender. */
  companyId: number;
  senderName: string;
}

export interface ReceivedAmountDocumentSummary extends ReceivedDocumentBase {
  kind: 'quotation' | 'invoice';
  number: string;
  /** Invoice, credit note or pro forma kind when the row came from the invoices table. */
  documentKind?: string | null;
  /** Invoice due date or quotation valid-until date. */
  dueDate: string | null;
  total: string;
  currency: string;
}

export interface ReceivedSigningDocumentSummary extends ReceivedDocumentBase {
  kind: 'signing';
  title: string;
}

/** One row of `GET /api/v1/received-documents` — discriminated by `kind` (FORO-8). */
export type ReceivedDocumentSummary =
  | ReceivedAmountDocumentSummary
  | ReceivedSigningDocumentSummary;

export interface ReceivedDocumentKindMeta {
  kind: ReceivedDocumentKind;
  /** URL segment used under `/received/:segment` and the company received tab id suffix. */
  segment: string;
  /** Filter option label. */
  filterLabel: string;
  /** Short type label shown in tables (e.g. "Signed"). */
  typeLabel: string;
  /** Singular noun for copy (e.g. "quotation"). */
  labelSingular: string;
  /** Plural noun for headings/empty states (e.g. "quotations"). */
  nounPlural: string;
  /** Header for the number/title column. */
  numberHeader: string;
  /** Header for the due/valid-until column. */
  dueHeader: string;
  /** Description shown above the per-company received table. */
  collectionDescription: string;
  hasAmount: boolean;
  hasNumber: boolean;
  hasDueDate: boolean;
}

export const RECEIVED_DOCUMENT_KINDS: Record<ReceivedDocumentKind, ReceivedDocumentKindMeta> = {
  quotation: {
    kind: 'quotation',
    segment: 'quotations',
    filterLabel: 'Quotations',
    typeLabel: 'Quotation',
    labelSingular: 'quotation',
    nounPlural: 'quotations',
    numberHeader: 'Quotation',
    dueHeader: 'Valid until',
    collectionDescription: 'Quotations',
    hasAmount: true,
    hasNumber: true,
    hasDueDate: true,
  },
  invoice: {
    kind: 'invoice',
    segment: 'invoices',
    filterLabel: 'Invoices',
    typeLabel: 'Invoice',
    labelSingular: 'invoice',
    nounPlural: 'invoices',
    numberHeader: 'Invoice',
    dueHeader: 'Due',
    collectionDescription: 'Invoices and credit notes',
    hasAmount: true,
    hasNumber: true,
    hasDueDate: true,
  },
  signing: {
    kind: 'signing',
    segment: 'signing-documents',
    filterLabel: 'Signing documents',
    typeLabel: 'Signed',
    labelSingular: 'signed document',
    nounPlural: 'signed documents',
    numberHeader: 'Document',
    dueHeader: 'Due',
    collectionDescription: 'Documents you signed',
    hasAmount: false,
    hasNumber: false,
    hasDueDate: false,
  },
};

export const RECEIVED_DOCUMENT_KIND_LIST: ReceivedDocumentKindMeta[] = Object.values(
  RECEIVED_DOCUMENT_KINDS,
);

export function receivedKindForSegment(segment: string | undefined): ReceivedDocumentKind | null {
  if (!segment) return null;
  const meta = RECEIVED_DOCUMENT_KIND_LIST.find((entry) => entry.segment === segment);
  return meta?.kind ?? null;
}

export type AttachmentEntityType = 'invoice' | 'bill';

export interface DocumentAttachment {
  id: number;
  businessId: number;
  entityType: AttachmentEntityType;
  entityId: number;
  fileName: string;
  contentType: string | null;
  fileSize: number;
  uploadedByUserId: number | null;
  createdAt: string | null;
  updatedAt: string | null;
}

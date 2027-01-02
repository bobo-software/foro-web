import { foroApiClient } from '../backend';
import type { AttachmentEntityType, DocumentAttachment } from '../types/attachment';

const BASE = '/api/v1/attachments';

class AttachmentService {
  static async list(
    businessId: number,
    entityType: AttachmentEntityType,
    entityId: number,
  ): Promise<DocumentAttachment[]> {
    const res = await foroApiClient.get<DocumentAttachment[]>(BASE, {
      businessId,
      entityType,
      entityId,
    });
    return res.data ?? [];
  }

  static async upload(
    businessId: number,
    entityType: AttachmentEntityType,
    entityId: number,
    file: File,
  ): Promise<DocumentAttachment> {
    const form = new FormData();
    form.append('businessId', String(businessId));
    form.append('entityType', entityType);
    form.append('entityId', String(entityId));
    form.append('file', file);
    const res = await foroApiClient.postFormData<DocumentAttachment>(BASE, form);
    return res.data;
  }

  static async getDownloadUrl(
    businessId: number,
    attachmentId: number,
  ): Promise<{ url: string; fileName: string; contentType: string | null }> {
    const res = await foroApiClient.get<{ url: string; fileName: string; contentType: string | null }>(
      `${BASE}/${attachmentId}/download`,
      { businessId },
    );
    return res.data;
  }

  static async remove(businessId: number, attachmentId: number): Promise<void> {
    await foroApiClient.delete(`${BASE}/${attachmentId}?businessId=${businessId}`);
  }
}

export default AttachmentService;

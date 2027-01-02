import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend', () => ({
  foroApiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    postFormData: vi.fn(),
  },
}));

import { foroApiClient } from '../backend';
import PracticeService from './practiceService';

const get = vi.mocked(foroApiClient.get);
const post = vi.mocked(foroApiClient.post);
const patch = vi.mocked(foroApiClient.patch);
const postFormData = vi.mocked(foroApiClient.postFormData);

describe('PracticeService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists clients and reads/updates close checklists', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: [{ businessId: 42, name: 'Client Co', role: 'accountant', health: {} }],
    });
    expect(await PracticeService.listClients()).toHaveLength(1);
    expect(get).toHaveBeenCalledWith('/api/v1/practice/clients');

    get.mockResolvedValueOnce({ success: true, data: { items: [], progress: {} } });
    await PracticeService.getCloseChecklist(42, '2026-12');
    expect(get).toHaveBeenCalledWith('/api/v1/practice/clients/42/close-checklist', {
      periodMonth: '2026-12',
    });

    patch.mockResolvedValueOnce({
      success: true,
      data: { item: { key: 'journals_review', status: 'done' }, periodMonth: '2026-12' },
    });
    const updated = await PracticeService.updateCloseChecklistItem(42, 'journals_review', {
      periodMonth: '2026-12',
      status: 'done',
      notes: 'Reviewed',
    });
    expect(patch).toHaveBeenCalledWith(
      '/api/v1/practice/clients/42/close-checklist/journals_review',
      { periodMonth: '2026-12', status: 'done', notes: 'Reviewed' },
    );
    expect(updated.item.status).toBe('done');
  });

  it('lists and reviews journals', async () => {
    get.mockResolvedValueOnce({ success: true, data: { counts: {}, entries: [] } });
    await PracticeService.listJournalReviews(42, 'pending');
    expect(get).toHaveBeenCalledWith('/api/v1/practice/clients/42/journal-reviews', {
      status: 'pending',
    });

    post.mockResolvedValueOnce({
      success: true,
      data: { id: 5, reviewStatus: 'approved', reviewedByUserId: 9, reviewedAt: '', reviewNote: 'ok' },
    });
    await PracticeService.reviewJournalEntry(42, 5, { decision: 'approve', note: 'ok' });
    expect(post).toHaveBeenCalledWith(
      '/api/v1/practice/clients/42/journal-entries/5/review',
      { decision: 'approve', note: 'ok' },
    );
  });

  it('manages document requests and uploads through the portal', async () => {
    post.mockResolvedValueOnce({
      success: true,
      data: { id: 1, title: 'Bank statement', portalUrl: 'https://x/document-request/tok' },
    });
    const created = await PracticeService.createDocumentRequest(42, {
      title: 'Bank statement',
      dueDate: '2026-12-31',
    });
    expect(post).toHaveBeenCalledWith('/api/v1/practice/clients/42/document-requests', {
      title: 'Bank statement',
      dueDate: '2026-12-31',
    });
    expect(created.portalUrl).toContain('/document-request/');

    post.mockResolvedValueOnce({ success: true, data: { id: 1, status: 'cancelled' } });
    await PracticeService.cancelDocumentRequest(42, 1);
    expect(post).toHaveBeenCalledWith(
      '/api/v1/practice/clients/42/document-requests/1/cancel',
      {},
    );

    get.mockResolvedValueOnce({ success: true, data: { id: 1, title: 'Bank statement' } });
    await PracticeService.getDocumentPortalPreview('tok');
    expect(get).toHaveBeenCalledWith('/api/v1/practice/document-portal/tok');

    postFormData.mockResolvedValueOnce({ success: true, data: { id: 1, status: 'received' } });
    const file = new File(['hello'], 'statement.pdf', { type: 'application/pdf' });
    await PracticeService.uploadDocumentPortalFile('tok', { file, note: 'December' });
    expect(postFormData).toHaveBeenCalledWith(
      '/api/v1/practice/document-portal/tok/upload',
      expect.any(FormData),
    );
  });
});

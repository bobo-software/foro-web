import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend', () => ({
  foroApiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import { foroApiClient } from '../backend';
import ExpenseCaptureService from './expenseCaptureService';

const get = vi.mocked(foroApiClient.get);
const post = vi.mocked(foroApiClient.post);

describe('ExpenseCaptureService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists review queue captures with filters', async () => {
    get.mockResolvedValueOnce({ success: true, data: [{ id: 77, status: 'needs_review' }] });
    const rows = await ExpenseCaptureService.list(42, { status: 'review', lowConfidence: true });
    expect(get).toHaveBeenCalledWith('/api/v1/expense-captures', {
      businessId: 42,
      status: 'review',
      lowConfidence: true,
    });
    expect(rows).toHaveLength(1);
  });

  it('fetches the signed receipt image, retries OCR, confirms and discards', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: { url: 'https://signed/receipt.jpg', fileName: 'receipt.jpg', contentType: 'image/jpeg' },
    });
    expect((await ExpenseCaptureService.getAttachmentUrl(77, 42)).url).toBe(
      'https://signed/receipt.jpg',
    );

    post.mockResolvedValueOnce({ success: true, data: { id: 77, status: 'draft' } });
    await ExpenseCaptureService.retryExtraction(77, 42);
    expect(post).toHaveBeenCalledWith('/api/v1/expense-captures/77/extract', { businessId: 42 });

    post.mockResolvedValueOnce({
      success: true,
      data: { draft: { id: 77, status: 'posted', expenseId: 501 }, expense: { id: 501 }, bill: null },
    });
    const posted = await ExpenseCaptureService.confirm(77, {
      businessId: 42,
      supplierName: 'Engen N1',
      documentDate: '2026-12-31',
      total: 115,
      vatAmount: 15,
      category: 'fuel',
      paymentMethod: 'card',
    });
    expect(post).toHaveBeenCalledWith('/api/v1/expense-captures/77/confirm', {
      businessId: 42,
      supplierName: 'Engen N1',
      documentDate: '2026-12-31',
      total: 115,
      vatAmount: 15,
      category: 'fuel',
      paymentMethod: 'card',
    });
    expect(posted.draft).toMatchObject({ status: 'posted', expenseId: 501 });

    post.mockResolvedValueOnce({ success: true, data: { id: 77, status: 'discarded' } });
    await ExpenseCaptureService.discard(77, 42);
    expect(post).toHaveBeenCalledWith('/api/v1/expense-captures/77/discard', {
      businessId: 42,
    });
  });
});

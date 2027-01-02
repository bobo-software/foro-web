import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend', () => ({
  foroApiClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

import { foroApiClient } from '../backend';
import ClientPortalService from './clientPortalService';

const get = vi.mocked(foroApiClient.get);
const post = vi.mocked(foroApiClient.post);
const patch = vi.mocked(foroApiClient.patch);

describe('ClientPortalService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists, creates, updates and revokes report shares', async () => {
    get.mockResolvedValueOnce({ success: true, data: [{ id: 55, status: 'active' }] });
    const shares = await ClientPortalService.listReportShares(42, 9);
    expect(get).toHaveBeenCalledWith('/api/v1/client-portal/report-shares', {
      businessId: 42,
      companyId: 9,
    });
    expect(shares).toHaveLength(1);

    post.mockResolvedValueOnce({ success: true, data: { id: 55, status: 'active' } });
    await ClientPortalService.createReportShare({
      businessId: 42,
      companyId: 9,
      packType: 'statement',
      asOf: '2026-12-31',
      expiresAt: '2027-01-31T10:00:00.000Z',
    });
    expect(post).toHaveBeenCalledWith('/api/v1/client-portal/report-shares', {
      businessId: 42,
      companyId: 9,
      packType: 'statement',
      asOf: '2026-12-31',
      expiresAt: '2027-01-31T10:00:00.000Z',
    });

    patch.mockResolvedValueOnce({ success: true, data: { id: 55, expiresAt: null } });
    await ClientPortalService.updateReportShare(55, { businessId: 42, expiresAt: null });
    expect(patch).toHaveBeenCalledWith('/api/v1/client-portal/report-shares/55', {
      businessId: 42,
      expiresAt: null,
    });

    post.mockResolvedValueOnce({ success: true, data: { id: 55, status: 'revoked' } });
    await ClientPortalService.revokeReportShare(55, 42);
    expect(post).toHaveBeenCalledWith('/api/v1/client-portal/report-shares/55/revoke', {
      businessId: 42,
    });
  });

  it('manages document requests and fetches signed download URLs', async () => {
    get.mockResolvedValueOnce({ success: true, data: [{ id: 88, status: 'pending' }] });
    await ClientPortalService.listDocumentRequests(42, 9);
    expect(get).toHaveBeenCalledWith('/api/v1/client-portal/document-requests', {
      businessId: 42,
      companyId: 9,
    });

    post.mockResolvedValueOnce({ success: true, data: { id: 88, status: 'pending' } });
    await ClientPortalService.createDocumentRequest({
      businessId: 42,
      companyId: 9,
      title: 'Bank statement December',
      dueDate: '2027-01-15',
    });
    expect(post).toHaveBeenCalledWith('/api/v1/client-portal/document-requests', {
      businessId: 42,
      companyId: 9,
      title: 'Bank statement December',
      dueDate: '2027-01-15',
    });

    post.mockResolvedValueOnce({ success: true, data: { id: 88, status: 'pending' } });
    await ClientPortalService.resendDocumentRequest(88, 42);
    expect(post).toHaveBeenCalledWith('/api/v1/client-portal/document-requests/88/resend', {
      businessId: 42,
    });

    post.mockResolvedValueOnce({ success: true, data: { id: 88, status: 'cancelled' } });
    await ClientPortalService.cancelDocumentRequest(88, 42);
    expect(post).toHaveBeenCalledWith('/api/v1/client-portal/document-requests/88/cancel', {
      businessId: 42,
    });

    get.mockResolvedValueOnce({
      success: true,
      data: { url: 'https://signed/doc.pdf', fileName: 'doc.pdf', contentType: 'application/pdf' },
    });
    const download = await ClientPortalService.getDocumentRequestDownloadUrl(88, 42);
    expect(get).toHaveBeenCalledWith('/api/v1/client-portal/document-requests/88/download', {
      businessId: 42,
    });
    expect(download.url).toBe('https://signed/doc.pdf');
  });
});

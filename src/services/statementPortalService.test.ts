import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend/client/StatementPortalApiClient', () => ({
  statementPortalApiClient: {
    get: vi.fn(),
    post: vi.fn(),
    postFormData: vi.fn(),
    hasSession: vi.fn(),
    clearToken: vi.fn(),
  },
}));

import { statementPortalApiClient } from '../backend/client/StatementPortalApiClient';
import StatementPortalService from './statementPortalService';

const get = vi.mocked(statementPortalApiClient.get);
const postFormData = vi.mocked(statementPortalApiClient.postFormData);

describe('StatementPortalService shared packs and document uploads', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists shared packs and reads/downloads one pack', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: [{ id: 55, packType: 'statement', title: 'Statement' }],
    });
    const packs = await StatementPortalService.listPacks(9);
    expect(get).toHaveBeenCalledWith('/api/v1/statement-portal/companies/9/packs');
    expect(packs[0]).toMatchObject({ id: 55, packType: 'statement' });

    get.mockResolvedValueOnce({
      success: true,
      data: {
        share: { id: 55, packType: 'statement', title: 'Statement' },
        data: { asOf: '2026-12-31', rows: [], balances: {} },
      },
    });
    const pack = await StatementPortalService.getPack(9, 55);
    expect(get).toHaveBeenCalledWith('/api/v1/statement-portal/companies/9/packs/55');
    expect(pack.data).toMatchObject({ asOf: '2026-12-31' });

    get.mockResolvedValueOnce({
      success: true,
      data: { fileName: 'statement.csv', content: 'Date,Type\n', contentType: 'text/csv' },
    });
    const csv = await StatementPortalService.downloadPack(9, 55);
    expect(get).toHaveBeenCalledWith('/api/v1/statement-portal/companies/9/packs/55/download');
    expect(csv.fileName).toBe('statement.csv');
  });

  it('lists requested documents and uploads a multipart file', async () => {
    get.mockResolvedValueOnce({
      success: true,
      data: [{ id: 88, title: 'Bank statement', status: 'pending', canUpload: true }],
    });
    const requests = await StatementPortalService.listDocumentRequests(9);
    expect(get).toHaveBeenCalledWith('/api/v1/statement-portal/companies/9/document-requests');
    expect(requests[0]).toMatchObject({ id: 88, canUpload: true });

    postFormData.mockResolvedValueOnce({
      success: true,
      data: { id: 88, status: 'received', fileName: 'statement.pdf' },
    });
    const file = new File(['pdf'], 'statement.pdf', { type: 'application/pdf' });
    const uploaded = await StatementPortalService.uploadDocumentRequest(9, 88, {
      file,
      note: 'December',
    });
    expect(postFormData).toHaveBeenCalledWith(
      '/api/v1/statement-portal/companies/9/document-requests/88/upload',
      expect.any(FormData),
    );
    const form = postFormData.mock.calls[0][1] as FormData;
    expect(form.get('note')).toBe('December');
    expect(uploaded).toMatchObject({ status: 'received', fileName: 'statement.pdf' });
  });
});

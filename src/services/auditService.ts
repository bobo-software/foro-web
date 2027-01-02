import { foroApiClient } from '../backend';
import { TokenManager } from './TokenManager';

export interface AuditLogRow {
  id: number;
  createdAt: string | null;
  businessId: number | null;
  userId: number | null;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: number | null;
  beforeData: unknown;
  afterData: unknown;
}

export interface AuditLogListResponse {
  rows: AuditLogRow[];
  total: number;
  limit: number;
  offset: number;
}

export interface AuditLogQuery {
  businessId: number;
  action?: string;
  entityType?: string;
  entityId?: number;
  userId?: number;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}

function toParams(query: AuditLogQuery): Record<string, unknown> {
  const params: Record<string, unknown> = { businessId: query.businessId };
  if (query.action) params.action = query.action;
  if (query.entityType) params.entityType = query.entityType;
  if (query.entityId != null) params.entityId = query.entityId;
  if (query.userId != null) params.userId = query.userId;
  if (query.from) params.from = query.from;
  if (query.to) params.to = query.to;
  if (query.limit != null) params.limit = query.limit;
  if (query.offset != null) params.offset = query.offset;
  return params;
}

class AuditService {
  static async list(query: AuditLogQuery): Promise<AuditLogListResponse> {
    const res = await foroApiClient.get<AuditLogListResponse>(
      '/api/v1/audit-logs',
      toParams(query),
    );
    return res.data;
  }

  static async exportCsv(query: AuditLogQuery): Promise<void> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(toParams(query))) {
      if (key === 'limit' || key === 'offset') continue;
      if (value != null) params.set(key, String(value));
    }
    const token = TokenManager.getAccessToken();
    const response = await fetch(
      `${foroApiClient.getApiUrl()}/api/v1/audit-logs/export?${params.toString()}`,
      {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      },
    );
    if (!response.ok) {
      let message = `Export failed (${response.status})`;
      try {
        const body = (await response.json()) as { message?: string };
        if (body.message) message = body.message;
      } catch {
        // non-JSON error body
      }
      throw new Error(message);
    }
    const blob = await response.blob();
    const disposition = response.headers.get('content-disposition') ?? '';
    const filename =
      /filename="?([^";]+)"?/i.exec(disposition)?.[1] ??
      `foro-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}

export default AuditService;

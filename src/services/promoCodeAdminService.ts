import { foroApiClient } from '../backend';

export interface AdminPromoCode {
  id: number;
  code: string;
  tier: 'bronze' | 'silver' | 'gold';
  durationDays: number;
  status: 'active' | 'redeemed' | 'revoked' | 'expired';
  businessId: number | null;
  businessName: string | null;
  email: string | null;
  notes: string | null;
  redemptionDeadline: string | null;
  redeemedAt: string | null;
  createdAt: string | null;
  redemptionStatus: 'active' | 'expired' | 'cancelled' | null;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  fallbackTier: string | null;
}

export interface AdminPromoCodeList {
  rows: AdminPromoCode[];
  total: number;
}

export interface AdminBusiness {
  id: number;
  name: string;
  email: string | null;
  userId: number | null;
}

export interface CreatePromoCodePayload {
  businessId: number;
  tier: 'bronze' | 'silver' | 'gold';
  durationDays: number;
  notes?: string;
  redemptionDeadline?: string;
}

export class PromoCodeAdminService {
  static async list(filters?: {
    status?: string;
    query?: string;
    businessId?: number;
  }): Promise<AdminPromoCodeList> {
    const response = await foroApiClient.get<AdminPromoCodeList>('/api/v1/superadmin/promo-codes', {
      ...(filters?.status && { status: filters.status }),
      ...(filters?.query && { query: filters.query }),
      ...(filters?.businessId && { businessId: filters.businessId }),
    });
    return response.data ?? { rows: [], total: 0 };
  }

  static async create(payload: CreatePromoCodePayload): Promise<AdminPromoCode> {
    const response = await foroApiClient.post<AdminPromoCode>(
      '/api/v1/superadmin/promo-codes',
      payload
    );
    return response.data;
  }

  static async revoke(id: number): Promise<void> {
    await foroApiClient.post(`/api/v1/superadmin/promo-codes/${id}/revoke`, {});
  }

  static async searchBusinesses(query: string): Promise<AdminBusiness[]> {
    const response = await foroApiClient.get<AdminBusiness[]>(
      '/api/v1/superadmin/businesses',
      { query, limit: 20 }
    );
    return response.data ?? [];
  }
}

export default PromoCodeAdminService;

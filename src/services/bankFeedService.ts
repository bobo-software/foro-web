import { foroApiClient } from '../backend';
import type {
  BankFeedConnectStartResult,
  BankFeedConnection,
  BankFeedOverview,
  BankFeedSyncResult,
} from '../types/bankFeed';

const BASE = '/api/v1/bank-feeds';

class BankFeedService {
  static async getOverview(businessId: number): Promise<BankFeedOverview> {
    const res = await foroApiClient.get<BankFeedOverview>(`${BASE}/overview`, { businessId });
    return res.data;
  }

  static async startConnect(input: {
    businessId: number;
    bankingDetailsId: number;
  }): Promise<BankFeedConnectStartResult> {
    const res = await foroApiClient.post<BankFeedConnectStartResult>(
      `${BASE}/connections`,
      input,
    );
    return res.data;
  }

  static async sync(connectionId: number, businessId: number): Promise<BankFeedSyncResult> {
    const res = await foroApiClient.post<BankFeedSyncResult>(
      `${BASE}/connections/${connectionId}/sync`,
      { businessId },
    );
    return res.data;
  }

  static async disconnect(connectionId: number, businessId: number): Promise<BankFeedConnection> {
    const res = await foroApiClient.post<BankFeedConnection>(
      `${BASE}/connections/${connectionId}/disconnect`,
      { businessId },
    );
    return res.data;
  }
}

export default BankFeedService;

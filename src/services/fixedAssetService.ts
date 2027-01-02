import { foroApiClient } from '../backend';
import type {
  CreateFixedAssetInput,
  DepreciationRunResult,
  DisposeFixedAssetResult,
  FixedAssetCategory,
  FixedAssetDetail,
  FixedAssetsListResponse,
} from '../types/fixedAsset';

const BASE = '/api/v1';

class FixedAssetService {
  static async listCategories(businessId: number): Promise<FixedAssetCategory[]> {
    const res = await foroApiClient.get<FixedAssetCategory[]>(`${BASE}/fixed-asset-categories`, {
      businessId,
    });
    return res.data ?? [];
  }

  static async list(businessId: number, asOf?: string): Promise<FixedAssetsListResponse> {
    const res = await foroApiClient.get<FixedAssetsListResponse>(`${BASE}/fixed-assets`, {
      businessId,
      ...(asOf ? { asOf } : {}),
    });
    return res.data;
  }

  static async getDetail(businessId: number, id: number): Promise<FixedAssetDetail> {
    const res = await foroApiClient.get<FixedAssetDetail>(`${BASE}/fixed-assets/${id}`, {
      businessId,
    });
    return res.data;
  }

  static async create(input: CreateFixedAssetInput): Promise<FixedAssetDetail> {
    const res = await foroApiClient.post<FixedAssetDetail>(`${BASE}/fixed-assets`, input);
    return res.data;
  }

  static async runDepreciation(
    businessId: number,
    throughMonth: string,
  ): Promise<DepreciationRunResult> {
    const res = await foroApiClient.post<DepreciationRunResult>(
      `${BASE}/fixed-assets/depreciation-run`,
      { businessId, throughMonth },
    );
    return res.data;
  }

  static async dispose(
    id: number,
    input: { businessId: number; disposalDate: string; proceeds?: number },
  ): Promise<DisposeFixedAssetResult> {
    const res = await foroApiClient.post<DisposeFixedAssetResult>(
      `${BASE}/fixed-assets/${id}/dispose`,
      input,
    );
    return res.data;
  }
}

export default FixedAssetService;

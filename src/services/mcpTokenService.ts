import { foroApiClient } from '@/backend';
import type {
  CreateMcpTokenInput,
  McpBusinessOption,
  McpToken,
  McpTokenConfig,
  McpTokenWithSecret,
  UpdateMcpTokenInput,
} from '@/types/mcpToken';

const BASE = '/api/v1/mcp-tokens';

class McpTokenService {
  async getConfig(): Promise<McpTokenConfig> {
    const response = await foroApiClient.get<McpTokenConfig>(`${BASE}/config`);
    return response.data;
  }

  async listBusinesses(): Promise<McpBusinessOption[]> {
    const response = await foroApiClient.get<McpBusinessOption[]>(`${BASE}/businesses`);
    return response.data;
  }

  async listTokens(): Promise<McpToken[]> {
    const response = await foroApiClient.get<McpToken[]>(BASE);
    return response.data;
  }

  async create(input: CreateMcpTokenInput): Promise<McpTokenWithSecret> {
    const response = await foroApiClient.post<McpTokenWithSecret>(BASE, input);
    return response.data;
  }

  async update(id: number, input: UpdateMcpTokenInput): Promise<McpToken> {
    const response = await foroApiClient.patch<McpToken>(`${BASE}/${id}`, input);
    return response.data;
  }

  async revoke(id: number): Promise<void> {
    await foroApiClient.delete(`${BASE}/${id}`);
  }
}

export const mcpTokenService = new McpTokenService();
export default mcpTokenService;

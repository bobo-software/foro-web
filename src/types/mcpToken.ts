export interface McpTokenBusiness {
  id: number;
  name: string;
  /** Current role on the business; `none` when the membership has since been removed. */
  roleKey: string;
}

export interface McpToken {
  id: number;
  name: string;
  tokenPrefix: string;
  expiresAt: string | null;
  revokedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  businesses: McpTokenBusiness[];
}

export interface McpTokenWithSecret extends McpToken {
  /** Plaintext token — returned once, at creation time. */
  token: string;
}

export interface McpTokenConfig {
  endpoint: string;
  canManage: boolean;
}

export interface McpBusinessOption {
  id: number;
  name: string;
  roleKey: string;
}

export interface CreateMcpTokenInput {
  name: string;
  businessIds: number[];
  expiresAt?: string | null;
}

export interface UpdateMcpTokenInput {
  name?: string;
  businessIds?: number[];
  expiresAt?: string | null;
}

import { foroApiClient } from '../backend';

const BASE = '/api/v1/superadmin/assistant-metrics';

export interface AssistantMetrics {
  periodDays: number;
  since: string;
  usage: {
    turns: number;
    pages: number;
    voiceSeconds: number;
    estimatedCostUsd: number;
    byModel: Array<{
      model: string;
      events: number;
      inputTokens: number;
      outputTokens: number;
      estimatedCostUsd: number;
    }>;
    byBusiness: Array<{
      businessId: number;
      turns: number;
      pages: number;
      voiceSeconds: number;
      estimatedCostUsd: number;
    }>;
  };
  modelCalls: {
    total: number;
    failures: number;
    failureRate: number | null;
    avgLatencyMs: number;
    maxLatencyMs: number;
    promptTokens: number;
    completionTokens: number;
    cacheHitTokens: number;
    estimatedCostUsd: number;
    byModel: Array<{
      model: string;
      calls: number;
      failures: number;
      avgLatencyMs: number;
      maxLatencyMs: number;
      estimatedCostUsd: number;
    }>;
  };
  toolCalls: {
    total: number;
    failures: number;
    failureRate: number | null;
    avgLatencyMs: number;
    maxLatencyMs: number;
    byTool: Array<{
      name: string;
      calls: number;
      failures: number;
      avgLatencyMs: number;
      maxLatencyMs: number;
    }>;
  };
  feedback: {
    up: number;
    down: number;
    total: number;
    positiveRate: number | null;
    recentDown: Array<{
      messageId: number;
      comment: string | null;
      businessId: number;
      createdAt: string | null;
    }>;
  };
  previews: {
    confirmed: number;
    edited: number;
    editedRate: number | null;
    byKind: Array<{ kind: string; confirmed: number; edited: number }>;
  };
}

export class AssistantMetricsService {
  static async fetch(days = 30): Promise<AssistantMetrics> {
    const response = await foroApiClient.get<AssistantMetrics>(BASE, { days });
    return response.data;
  }
}

export default AssistantMetricsService;

import { foroApiClient } from '../backend';
import { API_CONFIG } from '../config/api.config';
import { TokenManager } from './TokenManager';
import type {
  AssistantAccessState,
  AssistantAction,
  AssistantDashboardSseEvent,
  AssistantQuickSurface,
  AssistantActionKind,
  AssistantAttachmentMeta,
  AssistantConversation,
  AssistantMessage,
  AssistantSseEvent,
  AssistantUsageSummary,
  ConfirmActionResult,
  TranscribeResult,
} from '../types/assistant';

const BASE = '/api/v1/assistant';

export interface ConversationDetail {
  conversation: AssistantConversation;
  messages: AssistantMessage[];
  actions: AssistantAction[];
  attachments: AssistantAttachmentMeta[];
}

export interface UploadedAttachment {
  id: number;
  originalFilename: string;
  mimeType: string;
  kind: 'image' | 'pdf';
  sizeBytes: number;
  pageCount: number;
  status: string;
}

export interface SseParser {
  push(chunk: string): void;
  flush(): void;
}

/** Incremental parser for `data: ...\n\n` SSE frames. */
export function createSseParser(onData: (data: string) => void): SseParser {
  let buffer = '';
  let dataLines: string[] = [];

  const processLine = (rawLine: string): void => {
    const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
    if (line === '') {
      if (dataLines.length > 0) {
        const payload = dataLines.join('\n');
        dataLines = [];
        onData(payload);
      }
      return;
    }
    if (line.startsWith(':')) return;
    if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).replace(/^ /, ''));
    }
  };

  return {
    push(chunk: string): void {
      buffer += chunk;
      let newlineIndex = buffer.indexOf('\n');
      while (newlineIndex >= 0) {
        const line = buffer.slice(0, newlineIndex);
        buffer = buffer.slice(newlineIndex + 1);
        processLine(line);
        newlineIndex = buffer.indexOf('\n');
      }
    },
    flush(): void {
      if (buffer) {
        processLine(buffer);
        buffer = '';
      }
      if (dataLines.length > 0) {
        const payload = dataLines.join('\n');
        dataLines = [];
        onData(payload);
      }
    },
  };
}

async function refreshAuthToken(): Promise<boolean> {
  const legacyRefreshToken = TokenManager.getRefreshToken();
  try {
    const response = await fetch(`${API_CONFIG.apiUrl}${API_CONFIG.endpoints.refresh}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Foro-Client': 'web',
      },
      body: JSON.stringify(legacyRefreshToken ? { refreshToken: legacyRefreshToken } : {}),
    });
    if (!response.ok) return false;
    const body = await response.json();
    if (body?.success && body.data?.accessToken) {
      TokenManager.setAccessToken(body.data.accessToken);
      TokenManager.clearRefreshToken();
      return true;
    }
  } catch {
    // network failure — fall through to original 401
  }
  return false;
}

export class AssistantService {
  static async getAccess(businessId: number): Promise<AssistantAccessState> {
    const response = await foroApiClient.get<AssistantAccessState>(`${BASE}/access`, { businessId });
    return response.data;
  }

  static async listConversations(businessId: number): Promise<AssistantConversation[]> {
    const response = await foroApiClient.get<AssistantConversation[]>(`${BASE}/conversations`, {
      businessId,
    });
    return response.data ?? [];
  }

  static async createConversation(
    businessId: number,
    title?: string,
  ): Promise<AssistantConversation> {
    const body: Record<string, unknown> = { businessId };
    if (title?.trim()) body.title = title.trim();
    const response = await foroApiClient.post<AssistantConversation>(`${BASE}/conversations`, body);
    return response.data;
  }

  static async getConversation(
    conversationId: number,
    businessId: number,
  ): Promise<ConversationDetail> {
    const response = await foroApiClient.get<ConversationDetail>(
      `${BASE}/conversations/${conversationId}`,
      { businessId },
    );
    return response.data;
  }

  static async renameConversation(
    conversationId: number,
    businessId: number,
    title: string,
  ): Promise<AssistantConversation> {
    const response = await foroApiClient.patch<AssistantConversation>(
      `${BASE}/conversations/${conversationId}`,
      { businessId, title },
    );
    return response.data;
  }

  static async deleteConversation(conversationId: number, businessId: number): Promise<void> {
    await foroApiClient.delete(
      `${BASE}/conversations/${conversationId}?businessId=${encodeURIComponent(String(businessId))}`,
    );
  }

  static async uploadAttachment(
    file: File,
    businessId: number,
    conversationId?: number | null,
  ): Promise<UploadedAttachment> {
    const form = new FormData();
    form.append('file', file);
    form.append('businessId', String(businessId));
    if (conversationId != null) form.append('conversationId', String(conversationId));
    const response = await foroApiClient.postFormData<UploadedAttachment>(
      `${BASE}/attachments`,
      form,
    );
    return response.data;
  }

  static async getAttachmentDownloadUrl(
    attachmentId: number,
    businessId: number,
  ): Promise<string> {
    const response = await foroApiClient.get<{ url: string }>(
      `${BASE}/attachments/${attachmentId}/download-url`,
      { businessId },
    );
    return response.data.url;
  }

  static async submitMessageFeedback(
    messageId: number,
    businessId: number,
    rating: 'up' | 'down',
    comment?: string,
  ): Promise<{ messageId: number; rating: 'up' | 'down'; comment: string | null }> {
    const response = await foroApiClient.post<{
      messageId: number;
      rating: 'up' | 'down';
      comment: string | null;
    }>(`${BASE}/messages/${messageId}/feedback`, {
      businessId,
      rating,
      ...(comment?.trim() ? { comment: comment.trim() } : {}),
    });
    return response.data;
  }

  static async confirmAction(
    actionId: number,
    payload?: Record<string, unknown>,
  ): Promise<ConfirmActionResult> {
    const response = await foroApiClient.post<ConfirmActionResult>(
      `${BASE}/actions/${actionId}/confirm`,
      payload ? { payload } : {},
    );
    return response.data;
  }

  static async cancelAction(actionId: number): Promise<void> {
    await foroApiClient.post(`${BASE}/actions/${actionId}/cancel`, {});
  }

  static async transcribeAudio(blob: Blob, businessId: number): Promise<TranscribeResult> {
    const form = new FormData();
    form.append('file', blob, 'voice.wav');
    form.append('businessId', String(businessId));
    const response = await foroApiClient.postFormData<TranscribeResult>(
      `${BASE}/transcriptions`,
      form,
    );
    return response.data;
  }

  /**
   * POSTs a chat message and consumes the SSE response. Uses raw fetch because
   * foroApiClient buffers JSON responses; still mirrors its 401 refresh-and-retry.
   */
  private static async streamSse<TEvent>(
    url: string,
    body: unknown,
    options: { signal?: AbortSignal; onEvent: (event: TEvent) => void },
  ): Promise<void> {
    let attempt = 0;

    for (;;) {
      const token = TokenManager.getAccessToken();
      let response: Response;
      try {
        response = await fetch(url, {
          method: 'POST',
          credentials: 'include',
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
            'X-Foro-Client': 'web',
          },
          body: JSON.stringify(body),
          signal: options.signal,
        });
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') throw error;
        throw new Error('Could not reach the assistant. Check your connection and try again.');
      }

      if (response.status === 401 && attempt === 0) {
        if (await refreshAuthToken()) {
          attempt += 1;
          continue;
        }
      }

      if (!response.ok) {
        let message = `Request failed (${response.status})`;
        let code = 'REQUEST_FAILED';
        try {
          const data = await response.json();
          if (data?.message) message = data.message;
          if (data?.error) code = data.error;
        } catch {
          // non-JSON error body
        }
        const error = new Error(message) as Error & { status?: number; code?: string };
        error.status = response.status;
        error.code = code;
        throw error;
      }

      if (!response.body) {
        throw new Error('The assistant returned an empty response.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const parser = createSseParser((data) => {
        try {
          const event = JSON.parse(data) as TEvent;
          if (event && typeof event === 'object' && 'type' in event) options.onEvent(event);
        } catch {
          // ignore malformed frames
        }
      });

      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          parser.push(decoder.decode(value, { stream: true }));
        }
        parser.push(decoder.decode());
        parser.flush();
      } finally {
        try {
          await reader.cancel();
        } catch {
          // stream already closed
        }
      }
      return;
    }
  }

  static async streamMessage(
    conversationId: number,
    body: {
      businessId: number;
      content?: string;
      attachmentIds?: number[];
      regenerate?: boolean;
      editMessageId?: number;
    },
    options: {
      signal?: AbortSignal;
      onEvent: (event: AssistantSseEvent) => void;
    },
  ): Promise<void> {
    await AssistantService.streamSse(
      `${API_CONFIG.apiUrl}${BASE}/conversations/${conversationId}/messages`,
      body,
      options,
    );
  }

  /** One-off read-only dashboard question/summary (not persisted as a conversation). */
  static async streamDashboardAsk(
    businessId: number,
    prompt: string,
    surface: AssistantQuickSurface,
    options: {
      signal?: AbortSignal;
      onEvent: (event: AssistantDashboardSseEvent) => void;
    },
  ): Promise<void> {
    await AssistantService.streamSse(
      `${API_CONFIG.apiUrl}${BASE}/dashboard/ask`,
      { businessId, prompt, surface },
      options,
    );
  }
}

export type { AssistantUsageSummary, AssistantActionKind };

export default AssistantService;

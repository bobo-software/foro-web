import { create } from 'zustand';
import AssistantService from '../../services/assistantService';
import type {
  AssistantAccessState,
  AssistantAction,
  AssistantAttachmentMeta,
  AssistantConversation,
  AssistantMessage,
  AssistantSseEvent,
  AssistantStreamError,
  ConfirmActionResult,
  StagedAttachment,
} from '../../types/assistant';

const MAX_STAGED_ATTACHMENTS = 3;
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
];
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'pdf'];

function isAllowedAttachmentFile(file: File): boolean {
  if (ALLOWED_MIME_TYPES.includes(file.type)) return true;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  // Browsers often report an empty/octet-stream MIME for HEIC/HEIF photos.
  return ext !== '' && ALLOWED_EXTENSIONS.includes(ext);
}

function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function errorCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code ? code : 'REQUEST_FAILED';
}

function localId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export interface AssistantState {
  businessId: number | null;
  access: AssistantAccessState | null;
  accessLoading: boolean;
  accessError: string | null;
  conversations: AssistantConversation[];
  conversationsLoadedFor: number | null;
  activeConversationId: number | null;
  messages: AssistantMessage[];
  actions: AssistantAction[];
  attachments: AssistantAttachmentMeta[];
  loadingConversation: boolean;
  streaming: boolean;
  streamingAssistantText: string;
  statusLabel: string;
  streamError: AssistantStreamError | null;
  draft: string;
  stagedAttachments: StagedAttachment[];
  stagedError: string | null;
  abortController: AbortController | null;
  panelOpen: boolean;

  setPanelOpen: (open: boolean) => void;
  setDraft: (text: string) => void;
  appendDraft: (text: string) => void;
  clearStreamError: () => void;
  clearStagedError: () => void;

  loadForBusiness: (businessId: number) => Promise<void>;
  fetchAccess: (businessId: number) => Promise<void>;
  fetchConversations: (businessId: number) => Promise<void>;
  newConversation: (businessId: number) => Promise<void>;
  selectConversation: (conversationId: number, businessId: number) => Promise<void>;
  deleteConversation: (conversationId: number, businessId: number) => Promise<void>;
  stageFiles: (files: File[], businessId: number) => Promise<void>;
  removeStagedAttachment: (stagedId: string) => void;
  sendMessage: (businessId: number, content?: string) => Promise<void>;
  regenerateLast: (businessId: number) => Promise<void>;
  editAndResend: (businessId: number, messageId: number, content: string) => Promise<void>;
  stopStreaming: () => void;
  confirmAction: (
    actionId: number,
    payload: Record<string, unknown>,
  ) => Promise<ConfirmActionResult>;
  cancelAction: (actionId: number) => Promise<void>;
  submitFeedback: (
    messageId: number,
    businessId: number,
    rating: 'up' | 'down',
    comment?: string,
  ) => Promise<void>;
  applyVoiceRemaining: (remainingSeconds: number) => void;
  reset: () => void;
}

const initialState = {
  businessId: null as number | null,
  access: null as AssistantAccessState | null,
  accessLoading: false,
  accessError: null as string | null,
  conversations: [] as AssistantConversation[],
  conversationsLoadedFor: null as number | null,
  activeConversationId: null as number | null,
  messages: [] as AssistantMessage[],
  actions: [] as AssistantAction[],
  attachments: [] as AssistantAttachmentMeta[],
  loadingConversation: false,
  streaming: false,
  streamingAssistantText: '',
  statusLabel: '',
  streamError: null as AssistantStreamError | null,
  draft: '',
  stagedAttachments: [] as StagedAttachment[],
  stagedError: null as string | null,
  abortController: null as AbortController | null,
  panelOpen: false,
};

type StoreSet = (
  partial: Partial<AssistantState> | ((state: AssistantState) => Partial<AssistantState>),
) => void;

function createStreamEventHandler(opts: {
  get: () => AssistantState;
  set: StoreSet;
  businessId: number;
  conversationId: number;
  optimisticUserId?: number;
}): (event: AssistantSseEvent) => void {
  const { get, set, businessId, conversationId, optimisticUserId } = opts;
  return (event: AssistantSseEvent) => {
    if (event.type === 'status') {
      set({ statusLabel: event.label });
      return;
    }
    if (event.type === 'text_delta') {
      set((s) => ({
        streamingAssistantText: s.streamingAssistantText + event.delta,
        statusLabel: '',
      }));
      return;
    }
    if (event.type === 'preview') {
      set((s) => ({
        actions: [
          ...s.actions.filter((action) => action.id !== event.actionId),
          {
            id: event.actionId,
            conversationId,
            messageId: null,
            kind: event.kind,
            payload: event.payload,
            status: 'pending',
            resultEntityType: null,
            resultEntityId: null,
            expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
            createdAt: new Date().toISOString(),
          },
        ],
      }));
      return;
    }
    if (event.type === 'done') {
      const finalText = get().streamingAssistantText;
      set((s) => {
        const withUserId =
          optimisticUserId != null
            ? s.messages.map((message) =>
                message.id === optimisticUserId ? { ...message, id: event.userMessageId } : message,
              )
            : s.messages;
        const assistantMessage: AssistantMessage = {
          id: event.assistantMessageId,
          conversationId,
          role: 'assistant',
          content: finalText,
          metadata: { actionIds: event.actions.map((action) => action.actionId) },
          createdAt: new Date().toISOString(),
        };
        return {
          messages: [...withUserId, assistantMessage],
          actions: s.actions.map((action) =>
            action.messageId == null ? { ...action, messageId: event.assistantMessageId } : action,
          ),
          streamingAssistantText: '',
          statusLabel: '',
          access: s.access ? { ...s.access, usage: event.usage } : s.access,
        };
      });
      return;
    }
    if (event.type === 'error') {
      set({ streamError: { code: event.code, message: event.message }, statusLabel: '' });
    }
    void businessId;
  };
}

function finishStreamError(
  get: () => AssistantState,
  set: StoreSet,
  businessId: number,
  error: unknown,
): void {
  if (error instanceof Error && error.name === 'AbortError') return;
  const code = errorCode(error);
  set({ streamError: { code, message: errorMessage(error) } });
  if (code === 'USAGE_LIMIT_REACHED' || code === 'FEATURE_LOCKED') {
    void get().fetchAccess(businessId);
  }
}

function finishStreamingState(
  get: () => AssistantState,
  set: StoreSet,
  conversationId: number,
): void {
  set((s) => {
    let messages = s.messages;
    const leftover = s.streamingAssistantText.trim();
    if (leftover) {
      const partial: AssistantMessage = {
        id: -Date.now() - 1,
        conversationId,
        role: 'assistant',
        content: s.streamingAssistantText,
        metadata: { partial: true },
        createdAt: new Date().toISOString(),
      };
      messages = [...s.messages, partial];
    }
    return {
      messages,
      streaming: false,
      abortController: null,
      statusLabel: '',
      streamingAssistantText: '',
    };
  });
  const state = get();
  if (state.businessId != null && state.access && !state.access.locked) {
    void state.fetchConversations(state.businessId);
  }
}

export const useAssistantStore = create<AssistantState>((set, get) => ({
  ...initialState,

  setPanelOpen: (open) => set({ panelOpen: open }),
  setDraft: (text) => set({ draft: text }),
  appendDraft: (text) => {
    const current = get().draft;
    if (!text) return;
    const separator = current && !/\s$/.test(current) ? ' ' : '';
    set({ draft: `${current}${separator}${text}` });
  },
  clearStreamError: () => set({ streamError: null }),
  clearStagedError: () => set({ stagedError: null }),

  loadForBusiness: async (businessId) => {
    const current = get();
    if (current.businessId !== businessId) {
      current.abortController?.abort();
      set({
        ...initialState,
        panelOpen: current.panelOpen,
        businessId,
      });
    }
    await get().fetchAccess(businessId);
    const access = get().access;
    if (access && !access.locked && access.enabled) {
      if (get().conversationsLoadedFor !== businessId) {
        await get().fetchConversations(businessId);
      }
    }
  },

  fetchAccess: async (businessId) => {
    set({ accessLoading: get().access == null, accessError: null });
    try {
      const access = await AssistantService.getAccess(businessId);
      if (get().businessId !== businessId && get().businessId != null) return;
      if (access.locked || !access.enabled) {
        set({
          access,
          accessLoading: false,
          conversations: [],
          conversationsLoadedFor: null,
          activeConversationId: null,
          messages: [],
          actions: [],
          attachments: [],
        });
      } else {
        set({ access, accessLoading: false });
      }
    } catch (error) {
      set({ accessLoading: false, accessError: errorMessage(error) });
    }
  },

  fetchConversations: async (businessId) => {
    try {
      const conversations = await AssistantService.listConversations(businessId);
      if (get().businessId !== businessId) return;
      set({ conversations, conversationsLoadedFor: businessId });
    } catch (error) {
      if (get().businessId !== businessId) return;
      const code = errorCode(error);
      if (code === 'FEATURE_LOCKED') {
        void get().fetchAccess(businessId);
      }
    }
  },

  newConversation: async (businessId) => {
    if (get().streaming) get().stopStreaming();
    try {
      const conversation = await AssistantService.createConversation(businessId);
      set((s) => ({
        conversations: [conversation, ...s.conversations.filter((c) => c.id !== conversation.id)],
        activeConversationId: conversation.id,
        messages: [],
        actions: [],
        attachments: [],
        draft: '',
        stagedAttachments: [],
        stagedError: null,
        streamError: null,
        statusLabel: '',
        streamingAssistantText: '',
      }));
    } catch (error) {
      set({ streamError: { code: errorCode(error), message: errorMessage(error) } });
    }
  },

  selectConversation: async (conversationId, businessId) => {
    const state = get();
    if (state.streaming) state.stopStreaming();
    set({
      activeConversationId: conversationId,
      loadingConversation: true,
      streamError: null,
      statusLabel: '',
      draft: '',
      stagedAttachments: [],
      stagedError: null,
      messages: [],
      actions: [],
      attachments: [],
    });
    try {
      const detail = await AssistantService.getConversation(conversationId, businessId);
      if (get().businessId !== businessId) return;
      set({
        activeConversationId: detail.conversation.id,
        messages: detail.messages,
        actions: detail.actions,
        attachments: detail.attachments,
        loadingConversation: false,
      });
    } catch (error) {
      set({
        loadingConversation: false,
        streamError: { code: errorCode(error), message: errorMessage(error) },
      });
    }
  },

  deleteConversation: async (conversationId, businessId) => {
    try {
      await AssistantService.deleteConversation(conversationId, businessId);
      set((s) => {
        const wasActive = s.activeConversationId === conversationId;
        return {
          conversations: s.conversations.filter((c) => c.id !== conversationId),
          ...(wasActive
            ? {
                activeConversationId: null,
                messages: [],
                actions: [],
                attachments: [],
                stagedAttachments: [],
                draft: '',
                streamError: null,
              }
            : {}),
        };
      });
    } catch (error) {
      set({ streamError: { code: errorCode(error), message: errorMessage(error) } });
    }
  },

  stageFiles: async (files, businessId) => {
    if (files.length === 0) return;
    const state = get();
    const existing = state.stagedAttachments;
    const slots = MAX_STAGED_ATTACHMENTS - existing.length;
    set({ stagedError: null });
    if (slots <= 0) {
      set({ stagedError: `You can attach up to ${MAX_STAGED_ATTACHMENTS} documents to one message.` });
      return;
    }
    const selected = files.slice(0, slots);
    if (files.length > slots) {
      set({ stagedError: `Only ${slots} more attachment${slots === 1 ? '' : 's'} can be added (max ${MAX_STAGED_ATTACHMENTS}).` });
    }

    const prepared: StagedAttachment[] = selected.map((file) => {
      const base: StagedAttachment = {
        localId: localId(),
        filename: file.name || 'document',
        mimeType: file.type,
        sizeBytes: file.size,
        uploading: false,
      };
      if (!isAllowedAttachmentFile(file)) {
        return {
          ...base,
          error: 'Unsupported file type. Use a JPG, PNG, WebP or HEIC/HEIF photo, or a PDF.',
        };
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        return { ...base, error: 'File is too large (maximum 15 MB).' };
      }
      if (file.size === 0) {
        return { ...base, error: 'That file is empty.' };
      }
      return { ...base, uploading: true };
    });

    set((s) => ({ stagedAttachments: [...s.stagedAttachments, ...prepared] }));

    for (let i = 0; i < selected.length; i++) {
      const file = selected[i];
      const entry = prepared[i];
      if (!entry.uploading) continue;
      try {
        const uploaded = await AssistantService.uploadAttachment(
          file,
          businessId,
          get().activeConversationId,
        );
        if (get().businessId !== businessId) return;
        set((s) => ({
          stagedAttachments: s.stagedAttachments.map((item) =>
            item.localId === entry.localId
              ? {
                  ...item,
                  uploading: false,
                  attachmentId: uploaded.id,
                  kind: uploaded.kind,
                  mimeType: uploaded.mimeType,
                  filename: uploaded.originalFilename || item.filename,
                }
              : item,
          ),
        }));
      } catch (error) {
        if (get().businessId !== businessId) return;
        set((s) => ({
          stagedAttachments: s.stagedAttachments.map((item) =>
            item.localId === entry.localId
              ? { ...item, uploading: false, error: errorMessage(error, 'Upload failed.') }
              : item,
          ),
        }));
      }
    }
  },

  removeStagedAttachment: (stagedId) => {
    set((s) => ({
      stagedAttachments: s.stagedAttachments.filter((item) => item.localId !== stagedId),
    }));
  },

  sendMessage: async (businessId, content) => {
    const state = get();
    if (state.streaming || !state.access || state.access.locked || !state.access.enabled) return;
    if (state.stagedAttachments.some((item) => item.uploading)) return;
    const readyAttachments = state.stagedAttachments.filter(
      (item) => item.attachmentId != null && !item.error,
    );
    const attachmentIds = readyAttachments.map((item) => item.attachmentId as number);
    const text = (content ?? state.draft).trim();
    if (!text && attachmentIds.length === 0) return;

    let conversationId = state.activeConversationId;
    if (conversationId == null) {
      try {
        const conversation = await AssistantService.createConversation(businessId);
        conversationId = conversation.id;
        set((s) => ({
          activeConversationId: conversation.id,
          conversations: [conversation, ...s.conversations.filter((c) => c.id !== conversation.id)],
        }));
      } catch (error) {
        set({ streamError: { code: errorCode(error), message: errorMessage(error) } });
        return;
      }
    }

    const controller = new AbortController();
    const optimisticId = -Date.now();
    const optimisticMessage: AssistantMessage = {
      id: optimisticId,
      conversationId,
      role: 'user',
      content: text,
      metadata: attachmentIds.length > 0 ? { attachmentIds } : null,
      createdAt: new Date().toISOString(),
    };
    const optimisticAttachmentMeta: AssistantAttachmentMeta[] = readyAttachments.map((item) => ({
      id: item.attachmentId as number,
      originalFilename: item.filename,
      mimeType: item.mimeType,
      kind: item.kind ?? (item.mimeType === 'application/pdf' ? 'pdf' : 'image'),
      status: 'uploaded',
      sizeBytes: item.sizeBytes,
      pageCount: 1,
    }));

    set((s) => ({
      messages: [...s.messages, optimisticMessage],
      attachments: [
        ...s.attachments.filter((a) => !optimisticAttachmentMeta.some((meta) => meta.id === a.id)),
        ...optimisticAttachmentMeta,
      ],
      stagedAttachments: s.stagedAttachments.filter((item) => item.attachmentId == null),
      stagedError: null,
      draft: '',
      streaming: true,
      streamingAssistantText: '',
      statusLabel: '',
      streamError: null,
      abortController: controller,
    }));

    const handleEvent = (event: AssistantSseEvent): void => {
      if (event.type === 'status') {
        set({ statusLabel: event.label });
        return;
      }
      if (event.type === 'text_delta') {
        set((s) => ({
          streamingAssistantText: s.streamingAssistantText + event.delta,
          statusLabel: '',
        }));
        return;
      }
      if (event.type === 'preview') {
        set((s) => ({
          actions: [
            ...s.actions.filter((action) => action.id !== event.actionId),
            {
              id: event.actionId,
              conversationId,
              messageId: null,
              kind: event.kind,
              payload: event.payload,
              status: 'pending',
              resultEntityType: null,
              resultEntityId: null,
              expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
              createdAt: new Date().toISOString(),
            },
          ],
        }));
        return;
      }
      if (event.type === 'done') {
        const finalText = get().streamingAssistantText;
        set((s) => {
          const withUserId = s.messages.map((message) =>
            message.id === optimisticId ? { ...message, id: event.userMessageId } : message,
          );
          const assistantMessage: AssistantMessage = {
            id: event.assistantMessageId,
            conversationId,
            role: 'assistant',
            content: finalText,
            metadata: { actionIds: event.actions.map((action) => action.actionId) },
            createdAt: new Date().toISOString(),
          };
          return {
            messages: [...withUserId, assistantMessage],
            actions: s.actions.map((action) =>
              action.messageId == null ? { ...action, messageId: event.assistantMessageId } : action,
            ),
            streamingAssistantText: '',
            statusLabel: '',
            access: s.access ? { ...s.access, usage: event.usage } : s.access,
          };
        });
        return;
      }
      if (event.type === 'error') {
        set({ streamError: { code: event.code, message: event.message }, statusLabel: '' });
      }
    };

    try {
      await AssistantService.streamMessage(
        conversationId,
        {
          businessId,
          content: text,
          ...(attachmentIds.length > 0 ? { attachmentIds } : {}),
        },
        { signal: controller.signal, onEvent: handleEvent },
      );
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        const code = errorCode(error);
        set({ streamError: { code, message: errorMessage(error) } });
        if (code === 'USAGE_LIMIT_REACHED' || code === 'FEATURE_LOCKED') {
          void get().fetchAccess(businessId);
        }
      }
    } finally {
      set((s) => {
        let messages = s.messages;
        const leftover = s.streamingAssistantText.trim();
        if (leftover) {
          const partial: AssistantMessage = {
            id: -Date.now() - 1,
            conversationId,
            role: 'assistant',
            content: s.streamingAssistantText,
            metadata: { partial: true },
            createdAt: new Date().toISOString(),
          };
          messages = [...s.messages, partial];
        }
        return {
          messages,
          streaming: false,
          abortController: null,
          statusLabel: '',
          streamingAssistantText: '',
        };
      });
      if (get().businessId === businessId && get().access && !get().access?.locked) {
        void get().fetchConversations(businessId);
      }
    }
  },

  stopStreaming: () => {
    get().abortController?.abort();
  },

  regenerateLast: async (businessId) => {
    const state = get();
    if (state.streaming || !state.access || state.access.locked || !state.access.enabled) return;
    const conversationId = state.activeConversationId;
    if (conversationId == null) return;
    const last = state.messages[state.messages.length - 1];
    if (!last) return;
    if (last.role === 'assistant') {
      if (state.actions.some((action) => action.messageId === last.id)) {
        set({
          streamError: {
            code: 'HAS_ACTIONS',
            message: 'This reply created a preview, so it cannot be regenerated. Send a new message instead.',
          },
        });
        return;
      }
      set((s) => ({ messages: s.messages.filter((message) => message.id !== last.id) }));
    }
    const controller = new AbortController();
    set({
      streaming: true,
      streamingAssistantText: '',
      statusLabel: '',
      streamError: null,
      abortController: controller,
    });
    const handleEvent = createStreamEventHandler({ get, set, businessId, conversationId });
    let failed = false;
    try {
      await AssistantService.streamMessage(
        conversationId,
        { businessId, regenerate: true },
        { signal: controller.signal, onEvent: handleEvent },
      );
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        failed = true;
        finishStreamError(get, set, businessId, error);
        const savedError = get().streamError;
        await get().selectConversation(conversationId, businessId);
        if (savedError) set({ streamError: savedError });
      }
    } finally {
      if (!failed) finishStreamingState(get, set, conversationId);
    }
  },

  editAndResend: async (businessId, messageId, content) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const state = get();
    if (state.streaming || !state.access || state.access.locked || !state.access.enabled) return;
    const conversationId = state.activeConversationId;
    if (conversationId == null) return;
    if (!state.messages.some((message) => message.id === messageId && message.role === 'user')) return;

    const controller = new AbortController();
    set((s) => ({
      messages: s.messages
        .filter((message) => message.id <= messageId)
        .map((message) =>
          message.id === messageId ? { ...message, content: trimmed } : message,
        ),
      actions: s.actions.filter(
        (action) => action.messageId == null || action.messageId <= messageId,
      ),
      streaming: true,
      streamingAssistantText: '',
      statusLabel: '',
      streamError: null,
      abortController: controller,
    }));
    const handleEvent = createStreamEventHandler({ get, set, businessId, conversationId });
    let failed = false;
    try {
      await AssistantService.streamMessage(
        conversationId,
        { businessId, editMessageId: messageId, content: trimmed },
        { signal: controller.signal, onEvent: handleEvent },
      );
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) {
        failed = true;
        finishStreamError(get, set, businessId, error);
        const savedError = get().streamError;
        await get().selectConversation(conversationId, businessId);
        if (savedError) set({ streamError: savedError });
      }
    } finally {
      if (!failed) finishStreamingState(get, set, conversationId);
    }
  },

  submitFeedback: async (messageId, businessId, rating, comment) => {
    try {
      const saved = await AssistantService.submitMessageFeedback(
        messageId,
        businessId,
        rating,
        comment,
      );
      set((s) => ({
        messages: s.messages.map((message) =>
          message.id === messageId
            ? {
                ...message,
                feedback: { rating: saved.rating, comment: saved.comment ?? null },
              }
            : message,
        ),
      }));
    } catch (error) {
      set({
        streamError: {
          code: errorCode(error),
          message: errorMessage(error, 'Could not save feedback. Please try again.'),
        },
      });
    }
  },

  confirmAction: async (actionId, payload) => {
    const result = await AssistantService.confirmAction(actionId, payload);
    set((s) => ({
      actions: s.actions.map((action) =>
        action.id === actionId
          ? {
              ...action,
              status: 'confirmed',
              resultEntityType: result.resultEntityType,
              resultEntityId: result.resultEntityId,
              payload: result.payload ?? action.payload,
            }
          : action,
      ),
    }));
    return result;
  },

  cancelAction: async (actionId) => {
    await AssistantService.cancelAction(actionId);
    set((s) => ({
      actions: s.actions.map((action) =>
        action.id === actionId ? { ...action, status: 'cancelled' } : action,
      ),
    }));
  },

  applyVoiceRemaining: (remainingSeconds) => {
    set((s) => {
      if (!s.access) return {};
      const limit = s.access.usage.voiceSeconds.limit;
      const used = Math.max(0, limit - Math.max(0, remainingSeconds));
      const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;
      return {
        access: {
          ...s.access,
          usage: {
            ...s.access.usage,
            voiceSeconds: { ...s.access.usage.voiceSeconds, used, percent },
          },
        },
      };
    });
  },

  reset: () => {
    get().abortController?.abort();
    set({ ...initialState });
  },
}));

export { MAX_STAGED_ATTACHMENTS };
export default useAssistantStore;

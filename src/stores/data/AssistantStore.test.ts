import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssistantAccessState, AssistantSseEvent } from '../../types/assistant';

const service = vi.hoisted(() => ({
  getAccess: vi.fn(),
  listConversations: vi.fn(),
  createConversation: vi.fn(),
  getConversation: vi.fn(),
  renameConversation: vi.fn(),
  deleteConversation: vi.fn(),
  uploadAttachment: vi.fn(),
  getAttachmentDownloadUrl: vi.fn(),
  submitMessageFeedback: vi.fn(),
  confirmAction: vi.fn(),
  cancelAction: vi.fn(),
  transcribeAudio: vi.fn(),
  streamMessage: vi.fn(),
}));

vi.mock('../../services/assistantService', () => ({
  default: service,
  AssistantService: service,
}));

import { useAssistantStore } from './AssistantStore';

const usage = {
  periodStart: '2026-12-01T00:00:00.000Z',
  turns: { used: 0, limit: 500, percent: 0 },
  pages: { used: 0, limit: 100, percent: 0 },
  voiceSeconds: { used: 0, limit: 14400, percent: 0, limitMinutes: 240 },
  warnRatio: 0.8,
};

const unlockedAccess: AssistantAccessState = {
  locked: false,
  enabled: true,
  tier: 'gold',
  role: 'owner',
  usage,
};

const conversation = {
  id: 77,
  businessId: 5,
  userId: 1,
  title: 'New chat',
  createdAt: null,
  updatedAt: null,
};

describe('AssistantStore', () => {
  beforeEach(() => {
    useAssistantStore.getState().reset();
    for (const fn of Object.values(service)) fn.mockReset();
  });

  it('does not load conversations when the assistant is disabled', async () => {
    service.getAccess.mockResolvedValue({
      ...unlockedAccess,
      enabled: false,
      locked: true,
      tier: 'free',
    });
    await useAssistantStore.getState().loadForBusiness(5);

    expect(useAssistantStore.getState().access?.enabled).toBe(false);
    expect(useAssistantStore.getState().conversations).toEqual([]);
    expect(service.listConversations).not.toHaveBeenCalled();
  });

  it('loads conversations for a Free-tier business with its low caps', async () => {
    service.getAccess.mockResolvedValue({
      ...unlockedAccess,
      tier: 'free',
      usage: {
        ...usage,
        turns: { used: 0, limit: 10, percent: 0 },
        pages: { used: 0, limit: 3, percent: 0 },
        voiceSeconds: { used: 0, limit: 300, percent: 0, limitMinutes: 5 },
      },
    });
    service.listConversations.mockResolvedValue([conversation]);
    await useAssistantStore.getState().loadForBusiness(5);

    expect(useAssistantStore.getState().access?.locked).toBe(false);
    expect(useAssistantStore.getState().access?.tier).toBe('free');
    expect(useAssistantStore.getState().access?.usage.turns.limit).toBe(10);
    expect(useAssistantStore.getState().conversations).toEqual([conversation]);
    expect(service.listConversations).toHaveBeenCalledWith(5);
  });

  it('loads conversations for an unlocked business', async () => {
    service.getAccess.mockResolvedValue(unlockedAccess);
    service.listConversations.mockResolvedValue([conversation]);
    await useAssistantStore.getState().loadForBusiness(5);

    expect(useAssistantStore.getState().conversations).toEqual([conversation]);
    expect(service.listConversations).toHaveBeenCalledWith(5);
  });

  it('creates a conversation, streams a reply, links previews and refreshes usage', async () => {
    useAssistantStore.setState({ businessId: 5, access: unlockedAccess, conversationsLoadedFor: 5, draft: 'hello' });
    service.createConversation.mockResolvedValue(conversation);
    service.listConversations.mockResolvedValue([{ ...conversation, title: 'hello' }]);
    service.streamMessage.mockImplementation(
      async (_id: number, _body: unknown, opts: { onEvent: (e: AssistantSseEvent) => void }) => {
        opts.onEvent({ type: 'status', label: 'Looking up companies…' });
        opts.onEvent({ type: 'text_delta', delta: 'Hello ' });
        opts.onEvent({
          type: 'preview',
          actionId: 11,
          kind: 'invoice_draft',
          payload: { companyId: 3, total: '115.00', lines: [] },
        });
        opts.onEvent({ type: 'text_delta', delta: 'world' });
        opts.onEvent({
          type: 'done',
          conversationId: 77,
          userMessageId: 501,
          assistantMessageId: 502,
          actions: [{ actionId: 11, kind: 'invoice_draft' }],
          usage: { ...usage, turns: { used: 1, limit: 500, percent: 0 } },
        });
      },
    );

    await useAssistantStore.getState().sendMessage(5, 'hello');

    const state = useAssistantStore.getState();
    expect(state.activeConversationId).toBe(77);
    expect(state.messages).toHaveLength(2);
    expect(state.messages[0]).toMatchObject({ id: 501, role: 'user', content: 'hello' });
    expect(state.messages[1]).toMatchObject({ id: 502, role: 'assistant', content: 'Hello world' });
    expect(state.actions).toHaveLength(1);
    expect(state.actions[0]).toMatchObject({ id: 11, messageId: 502, status: 'pending' });
    expect(state.access?.usage.turns.used).toBe(1);
    expect(state.streaming).toBe(false);
    expect(state.streamingAssistantText).toBe('');
    expect(state.draft).toBe('');
    expect(service.streamMessage).toHaveBeenCalledWith(
      77,
      { businessId: 5, content: 'hello' },
      expect.objectContaining({ onEvent: expect.any(Function) }),
    );
  });

  it('surfaces SSE error events as streamError and clears streaming state', async () => {
    useAssistantStore.setState({
      businessId: 5,
      access: unlockedAccess,
      activeConversationId: 77,
      conversationsLoadedFor: 5,
    });
    service.streamMessage.mockImplementation(
      async (_id: number, _body: unknown, opts: { onEvent: (e: AssistantSseEvent) => void }) => {
        opts.onEvent({ type: 'error', code: 'ASSISTANT_UNAVAILABLE', message: 'The assistant is unavailable.' });
      },
    );

    await useAssistantStore.getState().sendMessage(5, 'hello');

    const state = useAssistantStore.getState();
    expect(state.streamError).toEqual({
      code: 'ASSISTANT_UNAVAILABLE',
      message: 'The assistant is unavailable.',
    });
    expect(state.streaming).toBe(false);
  });

  it('updates an action after confirm and applies voice usage', async () => {
    useAssistantStore.setState({
      businessId: 5,
      access: unlockedAccess,
      actions: [
        {
          id: 11,
          conversationId: 77,
          messageId: 502,
          kind: 'invoice_draft',
          payload: {},
          status: 'pending',
          resultEntityType: null,
          resultEntityId: null,
          expiresAt: '2026-12-19T12:00:00.000Z',
          createdAt: null,
        },
      ],
    });
    service.confirmAction.mockResolvedValue({
      actionId: 11,
      kind: 'invoice_draft',
      resultEntityType: 'invoice',
      resultEntityId: 300,
      link: '/app/invoices/300',
      payload: { total: '115.00' },
    });

    await useAssistantStore.getState().confirmAction(11, { companyId: 3 });
    expect(useAssistantStore.getState().actions[0]).toMatchObject({
      status: 'confirmed',
      resultEntityType: 'invoice',
      resultEntityId: 300,
    });

    useAssistantStore.getState().applyVoiceRemaining(14397);
    expect(useAssistantStore.getState().access?.usage.voiceSeconds.used).toBe(3);
  });

  it('regenerates the last assistant answer and replaces the trailing message', async () => {
    useAssistantStore.setState({
      businessId: 5,
      access: unlockedAccess,
      activeConversationId: 77,
      messages: [
        { id: 1, conversationId: 77, role: 'user', content: 'hi', metadata: null, createdAt: null },
        { id: 2, conversationId: 77, role: 'assistant', content: 'old', metadata: null, createdAt: null },
      ],
    });
    service.streamMessage.mockImplementationOnce(async (_cid, body, opts) => {
      expect(body).toEqual({ businessId: 5, regenerate: true });
      opts.onEvent({ type: 'text_delta', delta: 'new answer' });
      opts.onEvent({
        type: 'done',
        conversationId: 77,
        userMessageId: 1,
        assistantMessageId: 3,
        actions: [],
        usage,
      });
    });

    await useAssistantStore.getState().regenerateLast(5);

    expect(useAssistantStore.getState().messages.map((m) => m.id)).toEqual([1, 3]);
    expect(useAssistantStore.getState().messages[1].content).toBe('new answer');
    expect(useAssistantStore.getState().streaming).toBe(false);
  });

  it('edits and resends a user message, dropping later messages locally', async () => {
    useAssistantStore.setState({
      businessId: 5,
      access: unlockedAccess,
      activeConversationId: 77,
      messages: [
        { id: 1, conversationId: 77, role: 'user', content: 'first', metadata: null, createdAt: null },
        { id: 2, conversationId: 77, role: 'assistant', content: 'reply 1', metadata: null, createdAt: null },
        { id: 3, conversationId: 77, role: 'user', content: 'second', metadata: null, createdAt: null },
        { id: 4, conversationId: 77, role: 'assistant', content: 'reply 2', metadata: null, createdAt: null },
      ],
    });
    service.streamMessage.mockImplementationOnce(async (_cid, body, opts) => {
      expect(body).toEqual({ businessId: 5, editMessageId: 3, content: 'edited second' });
      opts.onEvent({ type: 'text_delta', delta: 'new reply' });
      opts.onEvent({
        type: 'done',
        conversationId: 77,
        userMessageId: 3,
        assistantMessageId: 5,
        actions: [],
        usage,
      });
    });

    await useAssistantStore.getState().editAndResend(5, 3, 'edited second');

    const messages = useAssistantStore.getState().messages;
    expect(messages.map((m) => m.id)).toEqual([1, 2, 3, 5]);
    expect(messages[2].content).toBe('edited second');
    expect(messages[3].content).toBe('new reply');
  });

  it('saves thumbs feedback on an assistant message', async () => {
    useAssistantStore.setState({
      businessId: 5,
      activeConversationId: 77,
      messages: [
        {
          id: 99,
          conversationId: 77,
          role: 'assistant',
          content: 'Answer',
          metadata: null,
          createdAt: null,
        },
      ],
    });
    service.submitMessageFeedback.mockResolvedValueOnce({
      messageId: 99,
      rating: 'down',
      comment: null,
    });

    await useAssistantStore.getState().submitFeedback(99, 5, 'down');

    expect(service.submitMessageFeedback).toHaveBeenCalledWith(99, 5, 'down', undefined);
    expect(useAssistantStore.getState().messages[0].feedback).toEqual({
      rating: 'down',
      comment: null,
    });
  });

  it('rejects unsupported staged files without uploading and accepts HEIC + JPEG uploads', async () => {
    useAssistantStore.setState({ businessId: 5, access: unlockedAccess });
    const gif = new File([new Uint8Array([1, 2, 3])], 'anim.gif', { type: 'image/gif' });
    await useAssistantStore.getState().stageFiles([gif], 5);
    expect(service.uploadAttachment).not.toHaveBeenCalled();
    expect(useAssistantStore.getState().stagedAttachments[0]).toMatchObject({
      filename: 'anim.gif',
      uploading: false,
    });
    expect(useAssistantStore.getState().stagedAttachments[0].error).toContain('Unsupported file type');

    useAssistantStore.getState().removeStagedAttachment(
      useAssistantStore.getState().stagedAttachments[0].localId,
    );
    service.uploadAttachment.mockResolvedValueOnce({
      id: 92,
      originalFilename: 'photo.heic',
      mimeType: 'image/jpeg',
      kind: 'image',
      sizeBytes: 4,
      pageCount: 1,
      status: 'uploaded',
    });
    const heic = new File([new Uint8Array([1, 2, 3])], 'photo.heic', { type: 'image/heic' });
    await useAssistantStore.getState().stageFiles([heic], 5);
    expect(service.uploadAttachment).toHaveBeenCalledTimes(1);
    expect(useAssistantStore.getState().stagedAttachments[0]).toMatchObject({
      attachmentId: 92,
      uploading: false,
      kind: 'image',
      mimeType: 'image/jpeg',
    });

    service.uploadAttachment.mockResolvedValueOnce({
      id: 91,
      originalFilename: 'receipt.jpg',
      mimeType: 'image/jpeg',
      kind: 'image',
      sizeBytes: 4,
      pageCount: 1,
      status: 'uploaded',
    });
    const jpeg = new File([new Uint8Array([0xff, 0xd8, 0xff, 0x00])], 'receipt.jpg', {
      type: 'image/jpeg',
    });
    await useAssistantStore.getState().stageFiles([jpeg], 5);
    const uploaded = useAssistantStore
      .getState()
      .stagedAttachments.find((item) => item.filename === 'receipt.jpg');
    expect(uploaded).toMatchObject({ attachmentId: 91, uploading: false, kind: 'image' });
  });
});

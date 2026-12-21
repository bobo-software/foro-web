import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LuCircleAlert, LuLoaderCircle, LuSparkles, LuX } from 'react-icons/lu';
import { useAssistantStore } from '../../stores/data/AssistantStore';
import { AssistantComposer } from './AssistantComposer';
import { AssistantMessageItem, MessageText } from './AssistantMessageItem';
import { PendingActionCard } from './PendingActionCard';
import { getUsageWarning } from './AssistantUsageMeter';
import { nextTierLabel } from './assistantFormatters';
import { QUICK_ASK_COPY, quickAskSurfaceForPath } from './quickAskConfig';

const SUGGESTIONS = [
  'Create an invoice for Acme for R1,500',
  'What invoices are still unpaid?',
  'Scan a receipt and record the expense',
  'Draft a quotation for a website redesign',
];

export function AssistantWorkspace({ businessId }: { businessId: number; compact?: boolean }) {
  const location = useLocation();
  const messages = useAssistantStore((s) => s.messages);
  const actions = useAssistantStore((s) => s.actions);
  const attachments = useAssistantStore((s) => s.attachments);
  const loadingConversation = useAssistantStore((s) => s.loadingConversation);
  const streaming = useAssistantStore((s) => s.streaming);
  const streamingAssistantText = useAssistantStore((s) => s.streamingAssistantText);
  const statusLabel = useAssistantStore((s) => s.statusLabel);
  const streamError = useAssistantStore((s) => s.streamError);
  const clearStreamError = useAssistantStore((s) => s.clearStreamError);
  const setDraft = useAssistantStore((s) => s.setDraft);
  const access = useAssistantStore((s) => s.access);
  const activeConversationId = useAssistantStore((s) => s.activeConversationId);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [messages.length, actions.length, streamingAssistantText, streaming, statusLabel, streamError]);

  const orphanActions = actions.filter((action) => action.messageId == null);
  const usageWarning = access ? getUsageWarning(access.usage) : null;
  const isEmpty = !loadingConversation && messages.length === 0 && !streaming && !streamError;
  const lastMessage = messages[messages.length - 1] ?? null;
  const lastUserId = [...messages].reverse().find((m) => m.role === 'user' && m.id > 0)?.id ?? null;
  const lastAssistantId =
    lastMessage?.role === 'assistant' && lastMessage.id > 0 ? lastMessage.id : null;

  const surface = quickAskSurfaceForPath(location.pathname);
  const suggestions = Array.from(
    new Set([
      ...(surface ? QUICK_ASK_COPY[surface]?.suggestions ?? [] : []),
      ...SUGGESTIONS,
    ]),
  ).slice(0, 6);

  const handleSuggestion = (text: string) => {
    setDraft(text);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {usageWarning && (
        <div className="mx-3 mt-3 flex items-start gap-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
          <LuCircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {usageWarning}
            {nextTierLabel(access?.tier) && (
              <>
                {' '}
                <Link to="/app/billing" className="font-medium underline">
                  Upgrade to {nextTierLabel(access?.tier)}
                </Link>{' '}
                for a higher allowance.
              </>
            )}
          </span>
        </div>
      )}

      <div
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto bg-slate-50/60 dark:bg-slate-900/30 px-3 py-4"
      >
        {loadingConversation ? (
          <div className="flex h-full items-center justify-center text-slate-400">
            <LuLoaderCircle className="h-5 w-5 animate-spin" />
          </div>
        ) : isEmpty ? (
          <div className="flex h-full flex-col items-center justify-center px-2 text-center">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
              <LuSparkles className="h-5 w-5" />
            </span>
            <h3 className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
              How can I help with your books?
            </h3>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Ask about invoices, customers or expenses, attach a receipt or invoice, or tell me what
              to draft. I&apos;ll always show a preview before anything is saved.
            </p>
            <div className="mt-4 grid w-full max-w-sm grid-cols-1 gap-1.5">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => handleSuggestion(suggestion)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-left text-xs text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-600 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => {
              const messageActions = actions.filter((action) => action.messageId === message.id);
              return (
                <AssistantMessageItem
                  key={`${message.id}-${message.createdAt ?? ''}`}
                  message={message}
                  actions={messageActions}
                  attachments={attachments}
                  businessId={businessId}
                  canEdit={
                    !streaming &&
                    message.role === 'user' &&
                    message.id > 0 &&
                    message.id === lastUserId
                  }
                  canRegenerate={
                    !streaming &&
                    message.role === 'assistant' &&
                    message.id > 0 &&
                    message.id === lastAssistantId &&
                    messageActions.length === 0
                  }
                />
              );
            })}

            {streaming && (
              <div className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
                  <LuSparkles className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0 flex-1 max-w-[92%]">
                  <div className="inline-block max-w-full rounded-2xl rounded-tl-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 shadow-sm">
                    {streamingAssistantText ? (
                      <MessageText content={streamingAssistantText} />
                    ) : (
                      <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        {statusLabel || 'Thinking…'}
                      </span>
                    )}
                    {streamingAssistantText && statusLabel && (
                      <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">{statusLabel}</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {orphanActions.map((action) => (
              <div key={action.id} className="pl-9">
                <PendingActionCard
                  action={action}
                  businessId={businessId}
                  attachments={attachments}
                />
              </div>
            ))}

            {streamError && (
              <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 px-3 py-2.5 text-xs text-red-700 dark:text-red-300">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex items-start gap-1.5">
                    <LuCircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{streamError.message}</span>
                  </span>
                  <button
                    type="button"
                    onClick={clearStreamError}
                    title="Dismiss"
                    className="shrink-0 rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900/40"
                  >
                    <LuX className="h-3.5 w-3.5" />
                  </button>
                </div>
                {(streamError.code === 'USAGE_LIMIT_REACHED' || streamError.code === 'FEATURE_LOCKED') && (
                  <Link
                    to="/app/billing"
                    className="mt-1.5 inline-block font-medium text-red-800 dark:text-red-200 underline"
                  >
                    View plans
                  </Link>
                )}
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <AssistantComposer
        businessId={businessId}
        placeholder={
          activeConversationId
            ? 'Reply or ask a follow-up…'
            : 'Ask about invoices, customers or expenses — or attach a receipt…'
        }
      />
    </div>
  );
}

export default AssistantWorkspace;

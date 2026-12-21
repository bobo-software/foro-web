import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  LuCircleAlert,
  LuLoaderCircle,
  LuPlus,
  LuTrash2,
} from 'react-icons/lu';
import { AssistantLockedTeaser } from '@/components/assistant/AssistantLockedTeaser';
import { AssistantUsageMeter } from '@/components/assistant/AssistantUsageMeter';
import { AssistantWorkspace } from '@/components/assistant/AssistantWorkspace';
import {
  assistantTierLabel,
  formatWhen,
  nextTierLabel,
} from '@/components/assistant/assistantFormatters';
import { useActiveBusinessId, useAssistantBootstrap } from '@/components/assistant/AssistantProvider';
import { useAssistantStore } from '@/stores/data/AssistantStore';

export function AssistantPage() {
  useAssistantBootstrap();
  const businessId = useActiveBusinessId();
  const access = useAssistantStore((s) => s.access);
  const accessLoading = useAssistantStore((s) => s.accessLoading);
  const accessError = useAssistantStore((s) => s.accessError);
  const fetchAccess = useAssistantStore((s) => s.fetchAccess);
  const conversations = useAssistantStore((s) => s.conversations);
  const activeConversationId = useAssistantStore((s) => s.activeConversationId);
  const selectConversation = useAssistantStore((s) => s.selectConversation);
  const deleteConversation = useAssistantStore((s) => s.deleteConversation);
  const newConversation = useAssistantStore((s) => s.newConversation);
  const setDraft = useAssistantStore((s) => s.setDraft);
  const [searchParams, setSearchParams] = useSearchParams();
  const seededHandoffRef = useRef(false);
  const [conversationSearch, setConversationSearch] = useState('');

  const unlocked = Boolean(access && !access.locked && access.enabled);
  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId);
  const filteredConversations = conversationSearch.trim()
    ? conversations.filter((conversation) =>
        (conversation.title || 'Untitled chat')
          .toLowerCase()
          .includes(conversationSearch.trim().toLowerCase()),
      )
    : conversations;

  // Seed the composer once when arriving from a "Continue in Assistant" handoff.
  useEffect(() => {
    if (!unlocked || seededHandoffRef.current) return;
    const ask = searchParams.get('ask');
    if (!ask || !ask.trim()) return;
    seededHandoffRef.current = true;
    setDraft(ask.trim().slice(0, 4000));
    const next = new URLSearchParams(searchParams);
    next.delete('ask');
    setSearchParams(next, { replace: true });
  }, [unlocked, searchParams, setDraft, setSearchParams]);

  const handleDelete = (conversationId: number) => {
    if (businessId == null) return;
    const confirmed = window.confirm(
      'Delete this conversation? Messages and unlinked uploaded files will be removed.',
    );
    if (confirmed) void deleteConversation(conversationId, businessId);
  };

  return (
    <div className="flex h-full min-h-[520px] flex-col gap-4">
      {accessLoading && !access ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-400">
          <LuLoaderCircle className="h-6 w-6 animate-spin" />
        </div>
      ) : !access && accessError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 text-center">
          <LuCircleAlert className="h-6 w-6 text-red-500" />
          <p className="text-sm text-slate-600 dark:text-slate-300">{accessError}</p>
          {businessId != null && (
            <button
              type="button"
              onClick={() => void fetchAccess(businessId)}
              className="rounded-lg border border-slate-200 dark:border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Try again
            </button>
          )}
        </div>
      ) : access && (!access.enabled || access.locked) ? (
        <div className="flex flex-1 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40">
          <AssistantLockedTeaser access={access} />
        </div>
      ) : unlocked && businessId != null ? (
        <div className="flex min-h-0 flex-1 gap-4">
          <aside className="hidden w-64 shrink-0 flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 md:flex">
            <div className="border-b border-slate-200 dark:border-slate-700 px-3 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Conversations
                </p>
                <button
                  type="button"
                  onClick={() => void newConversation(businessId)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white transition-colors hover:bg-indigo-700"
                >
                  <LuPlus className="h-3 w-3" />
                  New chat
                </button>
              </div>
              <input
                type="search"
                value={conversationSearch}
                onChange={(event) => setConversationSearch(event.target.value)}
                placeholder="Search chats…"
                aria-label="Search conversations"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/40 px-2 py-1 text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
              />
            </div>
            <div className="flex-1 overflow-y-auto p-1.5">
              {conversations.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-slate-400 dark:text-slate-500">
                  No conversations yet. Start a new chat to get going.
                </p>
              ) : filteredConversations.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-slate-400 dark:text-slate-500">
                  No chats match “{conversationSearch.trim()}”.
                </p>
              ) : (
                <div className="space-y-1">
                  {filteredConversations.map((conversation) => (
                    <div
                      key={conversation.id}
                      className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 transition-colors ${
                        conversation.id === activeConversationId
                          ? 'bg-indigo-50 dark:bg-indigo-900/30'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void selectConversation(conversation.id, businessId)}
                        className="flex min-w-0 flex-1 flex-col text-left"
                      >
                        <span
                          className={`truncate text-xs font-medium ${
                            conversation.id === activeConversationId
                              ? 'text-indigo-700 dark:text-indigo-300'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {conversation.title || 'Untitled chat'}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500">
                          {formatWhen(conversation.updatedAt)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(conversation.id)}
                        title="Delete conversation"
                        aria-label="Delete conversation"
                        className="shrink-0 rounded p-1 text-slate-400 opacity-0 group-hover:opacity-100 hover:text-red-600 focus:opacity-100"
                      >
                        <LuTrash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {access && (
              <div className="border-t border-slate-200 dark:border-slate-700 p-3">
                <p className="mb-2 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  <span>Monthly usage</span>
                  <span className="normal-case tracking-normal font-medium text-slate-400 dark:text-slate-500">
                    {assistantTierLabel(access.tier)} plan
                  </span>
                </p>
                <AssistantUsageMeter usage={access.usage} />
                {nextTierLabel(access.tier) && (
                  <Link
                    to="/app/billing"
                    className="mt-2 inline-block text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Upgrade to {nextTierLabel(access.tier)} for higher limits
                  </Link>
                )}
              </div>
            )}
          </aside>

          <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 px-4 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {activeConversation?.title || 'New chat'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {assistantTierLabel(access?.tier)} plan · English · previews need your confirmation
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 md:hidden">
                <select
                  className="max-w-[45%] rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-700 dark:text-slate-200"
                  value={activeConversationId ?? ''}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (!value) void newConversation(businessId);
                    else void selectConversation(Number(value), businessId);
                  }}
                  aria-label="Switch conversation"
                >
                  <option value="">New chat</option>
                  {conversations.map((conversation) => (
                    <option key={conversation.id} value={conversation.id}>
                      {conversation.title || 'Untitled chat'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void newConversation(businessId)}
                  title="New chat"
                  aria-label="New chat"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                >
                  <LuPlus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <AssistantWorkspace businessId={businessId} />
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default AssistantPage;

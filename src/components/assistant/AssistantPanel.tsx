import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuCircleAlert,
  LuExternalLink,
  LuHistory,
  LuLoaderCircle,
  LuPlus,
  LuSparkles,
  LuX,
} from 'react-icons/lu';
import { useAssistantStore } from '../../stores/data/AssistantStore';
import { AssistantLockedTeaser } from './AssistantLockedTeaser';
import { AssistantUsageMeter } from './AssistantUsageMeter';
import { AssistantWorkspace } from './AssistantWorkspace';
import { assistantTierLabel, formatWhen, nextTierLabel } from './assistantFormatters';

export function AssistantPanel({ onClose }: { onClose: () => void }) {
  const businessId = useAssistantStore((s) => s.businessId);
  const access = useAssistantStore((s) => s.access);
  const accessLoading = useAssistantStore((s) => s.accessLoading);
  const accessError = useAssistantStore((s) => s.accessError);
  const fetchAccess = useAssistantStore((s) => s.fetchAccess);
  const conversations = useAssistantStore((s) => s.conversations);
  const activeConversationId = useAssistantStore((s) => s.activeConversationId);
  const selectConversation = useAssistantStore((s) => s.selectConversation);
  const newConversation = useAssistantStore((s) => s.newConversation);

  const [showHistory, setShowHistory] = useState(false);
  const historyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showHistory) return;
    const onDocClick = (event: MouseEvent) => {
      if (historyRef.current && !historyRef.current.contains(event.target as Node)) {
        setShowHistory(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [showHistory]);

  const unlocked = Boolean(access && !access.locked && access.enabled);
  const activeConversation = conversations.find((conversation) => conversation.id === activeConversationId);

  return (
    <div className="flex h-[620px] max-h-[calc(100vh-6rem)] w-[380px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xl">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
            <LuSparkles className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight text-slate-800 dark:text-slate-100">
              AI Assistant
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {activeConversation?.title || `${assistantTierLabel(access?.tier)} plan`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {unlocked && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (businessId != null) void newConversation(businessId);
                  setShowHistory(false);
                }}
                title="New chat"
                aria-label="New chat"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-100"
              >
                <LuPlus className="h-4 w-4" />
              </button>
              <div className="relative" ref={historyRef}>
                <button
                  type="button"
                  onClick={() => setShowHistory((open) => !open)}
                  title="Conversation history"
                  aria-label="Conversation history"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-100"
                >
                  <LuHistory className="h-4 w-4" />
                </button>
                {showHistory && businessId != null && (
                  <div className="absolute right-0 top-8 z-20 max-h-72 w-72 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1 shadow-xl">
                    {conversations.length === 0 ? (
                      <p className="px-2 py-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                        No conversations yet.
                      </p>
                    ) : (
                      conversations.map((conversation) => (
                        <button
                          key={conversation.id}
                          type="button"
                          onClick={() => {
                            setShowHistory(false);
                            void selectConversation(conversation.id, businessId);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                            conversation.id === activeConversationId
                              ? 'bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                        >
                          <span className="truncate">{conversation.title || 'Untitled chat'}</span>
                          <span className="shrink-0 text-[10px] text-slate-400">
                            {formatWhen(conversation.updatedAt)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </>
          )}
          <Link
            to="/app/assistant"
            onClick={onClose}
            title="Open full page"
            aria-label="Open full page"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-100"
          >
            <LuExternalLink className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close assistant"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-100"
          >
            <LuX className="h-4 w-4" />
          </button>
        </div>
      </div>

      {accessLoading && !access ? (
        <div className="flex flex-1 items-center justify-center text-slate-400">
          <LuLoaderCircle className="h-5 w-5 animate-spin" />
        </div>
      ) : !access && accessError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center text-xs text-red-600 dark:text-red-400">
          <LuCircleAlert className="h-5 w-5" />
          <p>{accessError}</p>
          {businessId != null && (
            <button
              type="button"
              onClick={() => void fetchAccess(businessId)}
              className="rounded-lg border border-slate-200 dark:border-slate-600 px-3 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Try again
            </button>
          )}
        </div>
      ) : access && !unlocked ? (
        <div className="flex-1 overflow-y-auto">
          <AssistantLockedTeaser access={access} compact onUpgradeClick={onClose} />
        </div>
      ) : businessId != null ? (
        <>
          <AssistantWorkspace businessId={businessId} compact />
          {access && (
            <div className="border-t border-slate-200 dark:border-slate-700 px-3 py-1.5 bg-white dark:bg-slate-800">
              <AssistantUsageMeter usage={access.usage} compact />
              {nextTierLabel(access.tier) && (
                <Link
                  to="/app/billing"
                  onClick={onClose}
                  className="mt-1 inline-block text-[10px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Upgrade to {nextTierLabel(access.tier)} for higher limits
                </Link>
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

export default AssistantPanel;

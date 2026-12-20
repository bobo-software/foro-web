import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuCircleAlert,
  LuLoaderCircle,
  LuSend,
  LuSparkles,
  LuX,
} from 'react-icons/lu';
import AssistantService from '../../services/assistantService';
import { useAssistantStore } from '../../stores/data/AssistantStore';
import type { AssistantQuickSurface } from '../../types/assistant';
import { MessageText } from './AssistantMessageItem';
import { QUICK_ASK_COPY } from './quickAskConfig';

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function errorCode(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code ? code : 'REQUEST_FAILED';
}

interface AssistantAskCardProps {
  businessId: number;
  surface: AssistantQuickSurface;
  className?: string;
}

/**
 * Standalone read-only AI summary + prompt card used on the dashboard and on
 * category list pages. Uses the ask-only endpoint (read tools only, no writes),
 * counts each ask as one monthly assistant message and is not persisted as a
 * conversation.
 */
export function AssistantAskCard({ businessId, surface, className = '' }: AssistantAskCardProps) {
  const copy = QUICK_ASK_COPY[surface] ?? QUICK_ASK_COPY.dashboard;
  const access = useAssistantStore((s) => s.access);
  const fetchAccess = useAssistantStore((s) => s.fetchAccess);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [statusLabel, setStatusLabel] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setQuestion('');
    setAnswer('');
    setStatusLabel('');
    setStreaming(false);
    setError(null);
  }, [businessId, surface]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (access && !access.enabled) return null;

  const runAsk = async (prompt: string) => {
    if (streaming) return;
    const trimmed = prompt.trim();
    setQuestion(trimmed);
    setAnswer('');
    setStatusLabel('');
    setError(null);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await AssistantService.streamDashboardAsk(businessId, trimmed, surface, {
        signal: controller.signal,
        onEvent: (event) => {
          if (event.type === 'status') {
            setStatusLabel(event.label);
          } else if (event.type === 'text_delta') {
            setAnswer((prev) => prev + event.delta);
            setStatusLabel('');
          } else if (event.type === 'done') {
            setStatusLabel('');
            void fetchAccess(businessId);
          } else if (event.type === 'error') {
            setError({ code: event.code, message: event.message });
            setStatusLabel('');
          }
        },
      });
    } catch (caught) {
      if (!(caught instanceof Error && caught.name === 'AbortError')) {
        setError({
          code: errorCode(caught),
          message: errorMessage(caught, 'Could not get an answer. Please try again.'),
        });
      }
    } finally {
      setStreaming(false);
      setStatusLabel('');
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!question.trim() || streaming) return;
    void runAsk(question);
  };

  const showAnswerBox = Boolean(answer || streaming || error);

  return (
    <section
      className={`rounded-lg border border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm overflow-hidden print:hidden ${className}`}
      aria-label={copy.title}
    >
      <div className="bg-gradient-to-br from-indigo-50/70 via-white to-white dark:from-indigo-950/30 dark:via-slate-800 dark:to-slate-800 px-4 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void runAsk('')}
              disabled={streaming}
              title={copy.summaryLabel}
              aria-label={copy.summaryLabel}
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 transition-colors hover:bg-indigo-200 dark:hover:bg-indigo-800/60 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {streaming && !answer ? (
                <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LuSparkles size={14} />
              )}
            </button>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                {copy.title}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Summary or questions about {copy.topic}; read-only — nothing here can create or change
                records.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void runAsk('')}
            disabled={streaming}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {streaming && !answer ? (
              <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LuSparkles className="h-3.5 w-3.5" />
            )}
            {copy.summaryLabel}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={1000}
            disabled={streaming}
            placeholder={copy.placeholder}
            aria-label={copy.title}
            className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!question.trim() || streaming}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          >
            {streaming ? (
              <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LuSend className="h-3.5 w-3.5" />
            )}
            Ask
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Try:
          </span>
          {copy.suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => void runAsk(suggestion)}
              disabled={streaming}
              className="cursor-pointer rounded-full border border-slate-200 dark:border-slate-600 bg-white/80 dark:bg-slate-900/60 px-2.5 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>

        {showAnswerBox && (
          <div
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs text-slate-700 dark:text-slate-200 shadow-sm"
            aria-live="polite"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                AI answer
              </span>
              {streaming && (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="cursor-pointer text-[10px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  Stop
                </button>
              )}
            </div>

            {answer ? (
              <div className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
                  <LuSparkles size={12} />
                </span>
                <div className="min-w-0 flex-1">
                  <MessageText content={answer} />
                  {streaming && statusLabel && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                      <LuLoaderCircle className="h-3 w-3 animate-spin" />
                      {statusLabel}
                    </p>
                  )}
                </div>
              </div>
            ) : streaming ? (
              <p className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" />
                {statusLabel || 'Thinking through your numbers…'}
              </p>
            ) : null}

            {error && (
              <div className="mt-2 flex items-start justify-between gap-2 rounded-lg bg-red-50 dark:bg-red-900/20 px-2.5 py-2 text-[11px] text-red-700 dark:text-red-300">
                <span className="flex items-start gap-1.5">
                  <LuCircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {error.message}
                    {(error.code === 'USAGE_LIMIT_REACHED' || error.code === 'ASSISTANT_DISABLED') && (
                      <>
                        {' '}
                        <Link to="/app/billing" className="font-medium underline">
                          View plans
                        </Link>
                      </>
                    )}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setError(null)}
                  title="Dismiss"
                  aria-label="Dismiss error"
                  className="shrink-0 cursor-pointer rounded p-0.5 hover:bg-red-100 dark:hover:bg-red-900/40"
                >
                  <LuX className="h-3 w-3" />
                </button>
              </div>
            )}

            {answer && !streaming && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 dark:text-slate-500">
                <span>
                  Read-only answer from your business data · counts as 1 assistant message. AI can make
                  mistakes — double-check amounts.
                </span>
                <Link
                  to={`/app/assistant?ask=${encodeURIComponent(
                    question.trim() || `Summarize my ${copy.topic} and tell me what needs attention.`,
                  )}`}
                  className="shrink-0 font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Continue in Assistant →
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default AssistantAskCard;

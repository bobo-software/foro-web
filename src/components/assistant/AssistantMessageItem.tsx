import { Fragment, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  LuCheck,
  LuCopy,
  LuFileText,
  LuImage,
  LuPencil,
  LuRefreshCw,
  LuSparkles,
  LuThumbsDown,
  LuThumbsUp,
} from 'react-icons/lu';
import AssistantService from '../../services/assistantService';
import { useAssistantStore } from '../../stores/data/AssistantStore';
import type {
  AssistantAction,
  AssistantAttachmentMeta,
  AssistantMessage,
} from '../../types/assistant';
import { PendingActionCard } from './PendingActionCard';

/** Only in-app routes are rendered as links; anything else stays plain text. */
const SAFE_INTERNAL_LINK_RE = /^\/app\/[A-Za-z0-9\-._~/?=&%#]*$/;

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={index}
          className="rounded bg-slate-100 dark:bg-slate-700 px-1 py-0.5 text-[0.85em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (linkMatch && SAFE_INTERNAL_LINK_RE.test(linkMatch[2])) {
      return (
        <Link
          key={index}
          to={linkMatch[2]}
          className="font-medium text-indigo-600 dark:text-indigo-400 underline underline-offset-2 hover:text-indigo-700 dark:hover:text-indigo-300"
        >
          {linkMatch[1]}
        </Link>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export function MessageText({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let list: string[] = [];

  const flushList = () => {
    if (list.length === 0) return;
    const items = list;
    list = [];
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="my-1 list-disc pl-5 space-y-0.5">
        {items.map((item, index) => (
          <li key={index}>{renderInline(item)}</li>
        ))}
      </ul>,
    );
  };

  lines.forEach((line, index) => {
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      list.push((bullet ?? numbered)?.[1] ?? '');
      return;
    }
    flushList();
    if (line.trim() === '') {
      blocks.push(<div key={`sp-${index}`} className="h-1.5" />);
      return;
    }
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    if (heading) {
      blocks.push(
        <p key={`h-${index}`} className="font-semibold mt-1">
          {renderInline(heading[1])}
        </p>,
      );
      return;
    }
    blocks.push(
      <p key={`p-${index}`} className="whitespace-pre-wrap break-words">
        {renderInline(line)}
      </p>,
    );
  });
  flushList();

  return <div className="space-y-0.5 leading-relaxed">{blocks}</div>;
}

function UserAttachmentChip({
  attachmentId,
  attachments,
  businessId,
}: {
  attachmentId: number;
  attachments: AssistantAttachmentMeta[];
  businessId: number;
}) {
  const [opening, setOpening] = useState(false);
  const meta = attachments.find((item) => item.id === attachmentId);
  const isPdf = meta?.kind === 'pdf' || meta?.mimeType === 'application/pdf';

  const open = async () => {
    if (opening) return;
    setOpening(true);
    try {
      const url = await AssistantService.getAttachmentDownloadUrl(attachmentId, businessId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      // silently ignore; chip remains clickable to retry
    } finally {
      setOpening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void open()}
      disabled={opening}
      title="View uploaded document"
      className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-900/20 px-2 py-1 text-[11px] text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors disabled:opacity-60"
    >
      {isPdf ? (
        <LuFileText className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <LuImage className="h-3.5 w-3.5 shrink-0" />
      )}
      <span className="truncate">{meta?.originalFilename ?? `Document ${attachmentId}`}</span>
    </button>
  );
}

function MessageFeedbackControls({
  message,
  businessId,
}: {
  message: AssistantMessage;
  businessId: number;
}) {
  const submitFeedback = useAssistantStore((s) => s.submitFeedback);
  const [busy, setBusy] = useState(false);
  if (message.id <= 0 || Boolean(message.metadata?.partial)) return null;
  const current = message.feedback?.rating ?? null;

  const submit = async (rating: 'up' | 'down') => {
    if (busy) return;
    setBusy(true);
    try {
      await submitFeedback(message.id, businessId, rating);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-1 flex items-center gap-1 text-slate-400">
      <button
        type="button"
        onClick={() => void submit('up')}
        disabled={busy}
        aria-label="Helpful answer"
        aria-pressed={current === 'up'}
        title="Helpful"
        className={`rounded p-1 transition-colors hover:bg-slate-100 dark:hover:bg-slate-700 ${
          current === 'up' ? 'text-emerald-600 dark:text-emerald-400' : ''
        }`}
      >
        <LuThumbsUp className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => void submit('down')}
        disabled={busy}
        aria-label="Unhelpful answer"
        aria-pressed={current === 'down'}
        title="Not helpful"
        className={`rounded p-1 transition-colors hover:bg-slate-100 dark:hover:bg-slate-700 ${
          current === 'down' ? 'text-red-600 dark:text-red-400' : ''
        }`}
      >
        <LuThumbsDown className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function AssistantMessageItem({
  message,
  actions,
  attachments,
  businessId,
  canEdit = false,
  canRegenerate = false,
}: {
  message: AssistantMessage;
  actions: AssistantAction[];
  attachments: AssistantAttachmentMeta[];
  businessId: number;
  canEdit?: boolean;
  canRegenerate?: boolean;
}) {
  const editAndResend = useAssistantStore((s) => s.editAndResend);
  const regenerateLast = useAssistantStore((s) => s.regenerateLast);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(message.content);
  const [editBusy, setEditBusy] = useState(false);
  const [regenBusy, setRegenBusy] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const handleEditSave = async () => {
    if (editBusy || !editText.trim()) return;
    setEditBusy(true);
    try {
      await editAndResend(businessId, message.id, editText);
      setEditing(false);
    } finally {
      setEditBusy(false);
    }
  };

  const handleRegenerate = async () => {
    if (regenBusy) return;
    setRegenBusy(true);
    try {
      await regenerateLast(businessId);
    } finally {
      setRegenBusy(false);
    }
  };

  if (message.role === 'user') {
    const meta = message.metadata ?? {};
    const attachmentIds = Array.isArray(meta.attachmentIds)
      ? (meta.attachmentIds as unknown[]).map((id) => Number(id)).filter((id) => Number.isFinite(id))
      : [];
    if (editing) {
      return (
        <div className="flex flex-col items-end gap-1.5">
          <div className="w-full max-w-[92%] rounded-2xl rounded-br-sm border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-900/20 p-2">
            <textarea
              value={editText}
              onChange={(event) => setEditText(event.target.value)}
              rows={3}
              disabled={editBusy}
              aria-label="Edit message"
              className="w-full resize-none rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            <div className="mt-1.5 flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setEditText(message.content);
                }}
                disabled={editBusy}
                className="rounded-md border border-slate-200 dark:border-slate-600 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleEditSave()}
                disabled={editBusy || !editText.trim()}
                className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {editBusy ? 'Resending…' : 'Save & resend'}
              </button>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-end gap-1.5">
        <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-indigo-600 px-3 py-2 text-sm text-white shadow-sm">
          {message.content ? (
            <div className="whitespace-pre-wrap break-words leading-relaxed">{message.content}</div>
          ) : (
            <span className="text-xs italic text-indigo-100">Sent a document</span>
          )}
        </div>
        {attachmentIds.length > 0 && (
          <div className="flex flex-wrap justify-end gap-1.5">
            {attachmentIds.map((id) => (
              <UserAttachmentChip
                key={id}
                attachmentId={id}
                attachments={attachments}
                businessId={businessId}
              />
            ))}
          </div>
        )}
        {canEdit && message.id > 0 && (
          <button
            type="button"
            onClick={() => {
              setEditText(message.content);
              setEditing(true);
            }}
            title="Edit and resend"
            aria-label="Edit and resend message"
            className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[11px] text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-300"
          >
            <LuPencil className="h-3 w-3" />
            Edit
          </button>
        )}
      </div>
    );
  }

  const isPartial = Boolean(message.metadata?.partial);
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
        <LuSparkles className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0 flex-1 max-w-[92%]">
        <div className="inline-block max-w-full rounded-2xl rounded-tl-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-800 dark:text-slate-100 shadow-sm">
          <MessageText content={message.content} />
          {isPartial && (
            <p className="mt-1 text-[10px] uppercase tracking-wide text-slate-400">Stopped</p>
          )}
        </div>
        {actions.map((action) => (
          <PendingActionCard
            key={action.id}
            action={action}
            businessId={businessId}
            attachments={attachments}
          />
        ))}
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => void handleCopy()}
            disabled={!message.content}
            title={copied ? 'Copied' : 'Copy answer'}
            aria-label="Copy answer"
            className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            {copied ? <LuCheck className="h-3.5 w-3.5 text-emerald-600" /> : <LuCopy className="h-3.5 w-3.5" />}
          </button>
          {canRegenerate && message.id > 0 && (
            <button
              type="button"
              onClick={() => void handleRegenerate()}
              disabled={regenBusy}
              title="Regenerate response"
              aria-label="Regenerate response"
              className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              <LuRefreshCw className={`h-3.5 w-3.5 ${regenBusy ? 'animate-spin' : ''}`} />
            </button>
          )}
          <MessageFeedbackControls message={message} businessId={businessId} />
        </div>
      </div>
    </div>
  );
}

export default AssistantMessageItem;

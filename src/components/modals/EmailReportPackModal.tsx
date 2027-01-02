import { useEffect, useState } from 'react';
import { LuMail, LuPaperclip } from 'react-icons/lu';
import AppInputLabeled from '../forms/AppLabledInput';
import AppLabeledAreaInput from '../forms/AppLabledAreaInput';
import { AppModal } from './AppModal';

export interface ReportPackAttachment {
  filename: string;
  size: number;
}

interface EmailReportPackModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description: string;
  defaultTo: string;
  attachments: ReportPackAttachment[];
  /** Called only after explicit Send confirmation. Resolves the recipient used. */
  onSend: (input: { to: string; message: string }) => Promise<{ to: string }>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function formatAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Recipient/confirmation modal for report packs (FORO-18). Nothing is sent
 * until the user reviews the recipient, optional message and attachments and
 * presses Send.
 */
export function EmailReportPackModal({
  isOpen,
  onClose,
  title,
  description,
  defaultTo,
  attachments,
  onSend,
}: EmailReportPackModalProps) {
  const [to, setTo] = useState(defaultTo);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    if (!isOpen) return;
    setTo(defaultTo);
    setMessage('');
    setError(undefined);
    setSending(false);
  }, [isOpen, defaultTo]);

  const send = async () => {
    const recipient = to.trim();
    if (!recipient) {
      setError('Enter a recipient email address');
      return;
    }
    if (!EMAIL_RE.test(recipient)) {
      setError('Enter a valid email address');
      return;
    }
    setSending(true);
    setError(undefined);
    try {
      await onSend({ to: recipient, message: message.trim() });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not email the report pack');
    } finally {
      setSending(false);
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      titleIcon={<LuMail size={15} />}
      size="md"
      closeOnBackdrop={!sending}
      buttons={[
        { label: 'Cancel', onClick: onClose, variant: 'secondary', disabled: sending },
        {
          label: 'Send pack',
          onClick: () => void send(),
          variant: 'primary',
          loading: sending,
          loadingLabel: 'Sending…',
        },
      ]}
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">{description}</p>
        <AppInputLabeled
          label="Recipient email"
          type="email"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          error={error}
          placeholder="name@example.com"
          disabled={sending}
          required
        />
        <AppLabeledAreaInput
          label="Message (optional)"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Add a short note for the recipient…"
          disabled={sending}
          rows={3}
        />
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <LuPaperclip size={13} /> Attachments ({attachments.length})
          </p>
          <ul className="divide-y divide-slate-200 dark:divide-slate-700 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40">
            {attachments.map((attachment) => (
              <li
                key={attachment.filename}
                className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
              >
                <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                  {attachment.filename}
                </span>
                <span className="shrink-0 text-slate-400">
                  {formatAttachmentSize(attachment.size)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AppModal>
  );
}

export default EmailReportPackModal;

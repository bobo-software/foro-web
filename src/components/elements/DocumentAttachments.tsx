import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { LuDownload, LuPaperclip, LuTrash2, LuUpload } from 'react-icons/lu';
import AttachmentService from '@/services/attachmentService';
import type { AttachmentEntityType, DocumentAttachment } from '@/types/attachment';

function formatSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Supporting-file attachment list + uploader for an invoice or bill. */
export function DocumentAttachments({
  businessId,
  entityType,
  entityId,
  canWrite,
}: {
  businessId: number;
  entityType: AttachmentEntityType;
  entityId: number;
  canWrite: boolean;
}) {
  const [attachments, setAttachments] = useState<DocumentAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAttachments(await AttachmentService.list(businessId, entityType, entityId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load attachments');
    } finally {
      setLoading(false);
    }
  }, [businessId, entityType, entityId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      await AttachmentService.upload(businessId, entityType, entityId, file);
      toast.success('Attachment uploaded');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to upload attachment');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDownload = async (attachment: DocumentAttachment) => {
    setBusyId(attachment.id);
    try {
      const { url } = await AttachmentService.getDownloadUrl(businessId, attachment.id);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open attachment');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (attachment: DocumentAttachment) => {
    if (!window.confirm(`Remove attachment “${attachment.fileName}”?`)) return;
    setBusyId(attachment.id);
    try {
      await AttachmentService.remove(businessId, attachment.id);
      setAttachments((current) => current.filter((row) => row.id !== attachment.id));
      toast.success('Attachment removed');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove attachment');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="print:hidden rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LuPaperclip size={14} className="text-slate-500" />
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Attachments
          </h2>
        </div>
        {canWrite && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700">
            <LuUpload size={12} />
            {uploading ? 'Uploading…' : 'Attach file'}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              disabled={uploading}
              onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
            />
          </label>
        )}
      </div>
      <p className="mb-2 text-[11px] text-slate-400 dark:text-slate-500">
        Up to 10 MB per file · PDF, images, spreadsheets, CSV and documents accepted
      </p>
      {loading && attachments.length === 0 ? (
        <p className="text-xs text-slate-400">Loading attachments…</p>
      ) : attachments.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No supporting documents attached yet.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-700">
          {attachments.map((attachment) => (
            <li key={attachment.id} className="flex items-center gap-3 py-2 text-xs">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                  {attachment.fileName}
                </p>
                <p className="text-[11px] text-slate-400">
                  {formatSize(attachment.fileSize)}
                  {attachment.createdAt ? ` · ${formatDate(attachment.createdAt)}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleDownload(attachment)}
                disabled={busyId === attachment.id}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <LuDownload size={12} />
                Open
              </button>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => void handleDelete(attachment)}
                  disabled={busyId === attachment.id}
                  className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/40"
                  aria-label={`Remove ${attachment.fileName}`}
                >
                  <LuTrash2 size={13} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default DocumentAttachments;

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuCircleCheck, LuFileText, LuUpload } from 'react-icons/lu';
import PracticeService from '@/services/practiceService';
import type { DocumentRequestPortalPreview } from '@/types/practice';

export function DocumentRequestPortalPage() {
  const params = useParams<{ token: string }>();
  const token = params.token ?? '';
  const [preview, setPreview] = useState<DocumentRequestPortalPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState('');
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPreview(await PracticeService.getDocumentPortalPreview(token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'This document request link is invalid');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      toast.error('Choose a file to upload');
      return;
    }
    setUploading(true);
    try {
      const updated = await PracticeService.uploadDocumentPortalFile(token, {
        file,
        note: note.trim() || null,
      });
      setPreview(updated);
      setFile(null);
      setNote('');
      toast.success('Document uploaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 dark:bg-slate-900">
      <div className="mx-auto max-w-lg">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          {loading ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Loading request…</p>
          ) : error ? (
            <div>
              <h1 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
                Document request
              </h1>
              <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          ) : preview ? (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  {preview.businessName} · Document request
                </p>
                <h1 className="mt-1 text-xl font-semibold text-slate-800 dark:text-slate-100">
                  {preview.title}
                </h1>
                {preview.description && (
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    {preview.description}
                  </p>
                )}
                {preview.dueDate && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Due {preview.dueDate}
                  </p>
                )}
              </div>

              {preview.status === 'cancelled' ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
                  This document request has been cancelled. Contact the firm if you think this is a
                  mistake.
                </div>
              ) : preview.status === 'received' ? (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                  <LuCircleCheck size={16} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium">Document received</p>
                    <p className="text-xs">
                      {preview.fileName}
                      {preview.uploadedAt ? ` · ${String(preview.uploadedAt).slice(0, 16)}` : ''}
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => void handleUpload(e)} className="space-y-3">
                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    Upload document (PDF, image or spreadsheet, max 10 MB)
                    <input
                      type="file"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-2 file:rounded-md file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-medium dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:file:bg-slate-700 dark:file:text-slate-200"
                    />
                  </label>
                  {file && (
                    <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <LuFileText size={13} /> {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
                    </p>
                  )}
                  <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                    Note (optional)
                    <textarea
                      rows={2}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    <LuUpload size={13} />
                    {uploading ? 'Uploading…' : 'Upload document'}
                  </button>
                </form>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default DocumentRequestPortalPage;

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  LuArrowLeft,
  LuCheck,
  LuCopy,
  LuDownload,
  LuExternalLink,
  LuX,
} from 'react-icons/lu';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import useAuthStore from '@/stores/data/AuthStore';
import PracticeService from '@/services/practiceService';
import type {
  CloseChecklistItem,
  CloseChecklistResponse,
  CloseChecklistStatus,
  PracticeClient,
  PracticeDocumentRequest,
  PracticeJournalReviewsResponse,
} from '@/types/practice';
import { formatCurrency } from '@/utils/currency';
import { localDateISO } from '@/utils/localDateISO';

const STATUS_LABELS: Record<CloseChecklistStatus, string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  done: 'Done',
  blocked: 'Blocked',
};

const STATUS_CLASSES: Record<CloseChecklistStatus, string> = {
  pending: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
  in_progress: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  done: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  blocked: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
};

function HealthStatement({ client }: { client: PracticeClient }) {
  const h = client.health;
  const items = [
    { label: 'Period', value: h.periodStatus === 'closed' ? 'Closed' : 'Open', bad: false },
    {
      label: 'Bank lines unmatched',
      value: String(h.unreconciledBankLines),
      bad: h.unreconciledBankLines > 0,
    },
    {
      label: 'VAT',
      value: h.vatRegistered
        ? h.vatPayable >= 0
          ? `Due ${formatCurrency(h.vatPayable)}`
          : `Refund ${formatCurrency(Math.abs(h.vatPayable))}`
        : 'Not registered',
      bad: h.vatRegistered && h.vatPayable > 0,
    },
    {
      label: 'Overdue receivables',
      value: formatCurrency(h.overdueReceivables),
      bad: h.overdueReceivables > 0,
    },
    {
      label: 'Overdue payables',
      value: formatCurrency(h.overduePayables),
      bad: h.overduePayables > 0,
    },
    {
      label: 'Ledger sync',
      value: h.ledgerOutOfSync
        ? `Out of sync${h.ledgerPendingCount ? ` (${h.ledgerPendingCount})` : ''}`
        : 'In sync',
      bad: h.ledgerOutOfSync,
    },
    {
      label: 'Journals to review',
      value: String(h.pendingJournalReviews),
      bad: h.pendingJournalReviews > 0,
    },
    {
      label: 'Close checklist',
      value: `${h.closeChecklistDone}/${h.closeChecklistTotal}`,
      bad: false,
    },
  ];
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className={`rounded-lg border px-3 py-2 dark:bg-slate-800 ${
            item.bad
              ? 'border-amber-200 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/20'
              : 'border-slate-200 bg-white dark:border-slate-700'
          }`}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            {item.label}
          </p>
          <p
            className={`mt-0.5 text-sm font-semibold tabular-nums ${
              item.bad
                ? 'text-amber-800 dark:text-amber-300'
                : 'text-slate-800 dark:text-slate-100'
            }`}
          >
            {item.value}
          </p>
        </div>
      ))}
    </div>
  );
}

export function PracticeClientPage() {
  const params = useParams<{ businessId: string }>();
  const navigate = useNavigate();
  const businessId = Number(params.businessId);
  const sessionUser = useAuthStore((s) => s.sessionUser);
  const businesses = useBusinessStore((s) => s.businesses);
  const fetchUserBusinesses = useBusinessStore((s) => s.fetchUserBusinesses);
  const setCurrentBusinessById = useBusinessStore((s) => s.setCurrentBusinessById);

  const [client, setClient] = useState<PracticeClient | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [periodMonth, setPeriodMonth] = useState(() => localDateISO().slice(0, 7));
  const [checklist, setChecklist] = useState<CloseChecklistResponse | null>(null);
  const [checklistDrafts, setChecklistDrafts] = useState<Record<string, { status: CloseChecklistStatus; notes: string }>>({});
  const [savingItem, setSavingItem] = useState<string | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [reviews, setReviews] = useState<PracticeJournalReviewsResponse | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});
  const [reviewingId, setReviewingId] = useState<number | null>(null);
  const [requests, setRequests] = useState<PracticeDocumentRequest[]>([]);
  const [newRequestTitle, setNewRequestTitle] = useState('');
  const [newRequestDescription, setNewRequestDescription] = useState('');
  const [newRequestDueDate, setNewRequestDueDate] = useState('');
  const [creatingRequest, setCreatingRequest] = useState(false);
  const [requestBusyId, setRequestBusyId] = useState<number | null>(null);
  const [latestPortalUrl, setLatestPortalUrl] = useState<string | null>(null);

  const canWrite = client != null && ['owner', 'admin', 'accountant'].includes(client.role);

  useEffect(() => {
    if (sessionUser?.id != null && !businesses.some((b) => b.id === businessId)) {
      void fetchUserBusinesses(Number(sessionUser.id));
    }
  }, [sessionUser?.id, businesses, businessId, fetchUserBusinesses]);

  useEffect(() => {
    if (Number.isFinite(businessId) && businesses.some((b) => b.id === businessId)) {
      setCurrentBusinessById(businessId);
    }
  }, [businesses, businessId, setCurrentBusinessById]);

  const loadClient = useCallback(async () => {
    if (!Number.isInteger(businessId) || businessId <= 0) return;
    try {
      setClient(await PracticeService.getClient(businessId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load client');
    }
  }, [businessId]);

  const loadChecklist = useCallback(async () => {
    if (!Number.isInteger(businessId) || businessId <= 0) return;
    try {
      const next = await PracticeService.getCloseChecklist(businessId, periodMonth);
      setChecklist(next);
      const drafts: Record<string, { status: CloseChecklistStatus; notes: string }> = {};
      for (const item of next.items) {
        drafts[item.key] = { status: item.status, notes: item.notes ?? '' };
      }
      setChecklistDrafts(drafts);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load close checklist');
    }
  }, [businessId, periodMonth]);

  const loadReviews = useCallback(async () => {
    if (!Number.isInteger(businessId) || businessId <= 0) return;
    try {
      setReviews(await PracticeService.listJournalReviews(businessId, reviewFilter));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load journal reviews');
    }
  }, [businessId, reviewFilter]);

  const loadRequests = useCallback(async () => {
    if (!Number.isInteger(businessId) || businessId <= 0) return;
    try {
      setRequests(await PracticeService.listDocumentRequests(businessId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load document requests');
    }
  }, [businessId]);

  const reloadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    await Promise.all([loadClient(), loadChecklist(), loadReviews(), loadRequests()]);
    setLoading(false);
  }, [loadClient, loadChecklist, loadReviews, loadRequests]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  useEffect(() => {
    if (Number.isInteger(businessId) && businessId > 0) {
      void loadChecklist();
    }
  }, [periodMonth, businessId, loadChecklist]);

  useEffect(() => {
    if (Number.isInteger(businessId) && businessId > 0) {
      void loadReviews();
    }
  }, [reviewFilter, businessId, loadReviews]);

  const pendingCount = reviews?.counts.pending ?? client?.health.pendingJournalReviews ?? 0;

  const saveChecklistItem = async (item: CloseChecklistItem) => {
    const draft = checklistDrafts[item.key];
    if (!draft) return;
    setSavingItem(item.key);
    try {
      await PracticeService.updateCloseChecklistItem(businessId, item.key, {
        periodMonth,
        status: draft.status,
        notes: draft.notes.trim() || null,
      });
      toast.success(`${item.title} updated`);
      await Promise.all([loadChecklist(), loadClient()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update checklist item');
    } finally {
      setSavingItem(null);
    }
  };

  const handleReview = async (entryId: number, decision: 'approve' | 'reject') => {
    setReviewingId(entryId);
    try {
      await PracticeService.reviewJournalEntry(businessId, entryId, {
        decision,
        note: reviewNotes[entryId] ?? null,
      });
      toast.success(decision === 'approve' ? 'Journal approved' : 'Journal rejected');
      setReviewNotes((prev) => ({ ...prev, [entryId]: '' }));
      await Promise.all([loadReviews(), loadClient()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to review journal');
    } finally {
      setReviewingId(null);
    }
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRequestTitle.trim()) {
      toast.error('Enter a document request title');
      return;
    }
    setCreatingRequest(true);
    try {
      const created = await PracticeService.createDocumentRequest(businessId, {
        title: newRequestTitle.trim(),
        description: newRequestDescription.trim() || null,
        dueDate: newRequestDueDate || null,
      });
      setRequests((prev) => [created, ...prev]);
      setLatestPortalUrl(created.portalUrl ?? null);
      if (created.portalUrl) {
        try {
          await navigator.clipboard.writeText(created.portalUrl);
        } catch {
          // ignore clipboard failure; URL is displayed below
        }
      }
      toast.success('Document request created — portal link ready to share');
      setNewRequestTitle('');
      setNewRequestDescription('');
      setNewRequestDueDate('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create document request');
    } finally {
      setCreatingRequest(false);
    }
  };

  const handleResendRequest = async (requestId: number) => {
    setRequestBusyId(requestId);
    try {
      const updated = await PracticeService.resendDocumentRequest(businessId, requestId);
      setLatestPortalUrl(updated.portalUrl ?? null);
      if (updated.portalUrl) {
        try {
          await navigator.clipboard.writeText(updated.portalUrl);
        } catch {
          // ignore
        }
      }
      toast.success('New portal link generated and copied');
      await loadRequests();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to regenerate link');
    } finally {
      setRequestBusyId(null);
    }
  };

  const handleCancelRequest = async (requestId: number) => {
    if (!window.confirm('Cancel this document request?')) return;
    setRequestBusyId(requestId);
    try {
      await PracticeService.cancelDocumentRequest(businessId, requestId);
      toast.success('Document request cancelled');
      await Promise.all([loadRequests(), loadClient()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel request');
    } finally {
      setRequestBusyId(null);
    }
  };

  const handleDownloadRequest = async (requestId: number) => {
    setRequestBusyId(requestId);
    try {
      const result = await PracticeService.getDocumentRequestDownloadUrl(businessId, requestId);
      window.open(result.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to open uploaded file');
    } finally {
      setRequestBusyId(null);
    }
  };

  const checklistProgressPct = useMemo(() => {
    if (!checklist || checklist.progress.total === 0) return 0;
    return Math.round((checklist.progress.done / checklist.progress.total) * 100);
  }, [checklist]);

  if (!Number.isInteger(businessId) || businessId <= 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
        Invalid client business id.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/app/practice"
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            <LuArrowLeft size={13} /> All clients
          </Link>
          <h1 className="mt-1 text-xl font-semibold text-slate-800 dark:text-slate-100">
            {client?.name ?? `Client #${businessId}`}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {client ? `Your role: ${client.role} · ` : ''}Month-end close, journal review and
            document requests.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCurrentBusinessById(businessId);
            navigate('/app/dashboard');
          }}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700/50"
        >
          Switch to client dashboard
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {client && <HealthStatement client={client} />}

      {/* Month-end close checklist */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Month-end close checklist
            </h2>
            {checklist && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {checklist.progress.done} of {checklist.progress.total} done ({checklistProgressPct}%)
                {checklist.progress.blocked > 0 ? ` · ${checklist.progress.blocked} blocked` : ''}
              </p>
            )}
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            Period
            <input
              type="month"
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>
        </div>
        {loading && !checklist ? (
          <p className="text-sm text-slate-500">Loading checklist…</p>
        ) : checklist ? (
          <div className="space-y-2">
            {checklist.items.map((item) => {
              const draft = checklistDrafts[item.key] ?? {
                status: item.status,
                notes: item.notes ?? '',
              };
              const saving = savingItem === item.key;
              return (
                <div
                  key={item.key}
                  className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {item.title}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${STATUS_CLASSES[item.status]}`}
                        >
                          {STATUS_LABELS[item.status]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.description}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-[160px_1fr_auto]">
                    <select
                      value={draft.status}
                      disabled={!canWrite || saving}
                      onChange={(e) =>
                        setChecklistDrafts((prev) => ({
                          ...prev,
                          [item.key]: {
                            ...draft,
                            status: e.target.value as CloseChecklistStatus,
                          },
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {(Object.keys(STATUS_LABELS) as CloseChecklistStatus[]).map((status) => (
                        <option key={status} value={status}>
                          {STATUS_LABELS[status]}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={draft.notes}
                      disabled={!canWrite || saving}
                      placeholder="Notes (optional)"
                      onChange={(e) =>
                        setChecklistDrafts((prev) => ({
                          ...prev,
                          [item.key]: { ...draft, notes: e.target.value },
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                    />
                    {canWrite && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void saveChecklistItem(item)}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                      >
                        {saving ? 'Saving…' : 'Save'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Journal review */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Journal review &amp; approval
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Pending {reviews?.counts.pending ?? pendingCount} · Approved{' '}
              {reviews?.counts.approved ?? 0} · Rejected {reviews?.counts.rejected ?? 0}
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setReviewFilter(filter)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${
                  reviewFilter === filter
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700/50'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>
        {!reviews || reviews.entries.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No journals in this view.
          </p>
        ) : (
          <div className="space-y-2">
            {reviews.entries.map((detail) => {
              const entry = detail.entry;
              const status = entry.reviewStatus ?? 'approved';
              const busy = reviewingId === entry.id;
              const prepared = detail.preparedBy;
              const reviewed = detail.reviewedBy;
              return (
                <div
                  key={entry.id}
                  className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          #{entry.id} · {entry.memo}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            status === 'pending'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                              : status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                                : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
                          }`}
                        >
                          {status}
                        </span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                          {entry.sourceType.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {String(entry.entryDate).slice(0, 10)} · Ref: {entry.reference ?? '—'} ·
                        Prepared by {prepared?.name ?? prepared?.email ?? 'system'}
                        {reviewed
                          ? ` · Reviewed by ${reviewed.name ?? reviewed.email}`
                          : ''}
                      </p>
                      {entry.reviewNote && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Review note: {entry.reviewNote}
                        </p>
                      )}
                    </div>
                    {canWrite && status === 'pending' && (
                      <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
                        <input
                          type="text"
                          value={reviewNotes[entry.id] ?? ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [entry.id]: e.target.value }))
                          }
                          placeholder="Review note (optional)"
                          className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReview(entry.id, 'approve')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          <LuCheck size={13} /> Approve
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleReview(entry.id, 'reject')}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/30"
                        >
                          <LuX size={13} /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="mt-2 overflow-x-auto rounded-md border border-slate-100 dark:border-slate-700">
                    <table className="min-w-full text-[11px]">
                      <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                        <tr>
                          <th className="px-2 py-1">Account</th>
                          <th className="px-2 py-1 text-right">Debit</th>
                          <th className="px-2 py-1 text-right">Credit</th>
                          <th className="px-2 py-1">Memo</th>
                        </tr>
                      </thead>
                      <tbody className="text-slate-600 dark:text-slate-300">
                        {detail.lines.map((line) => (
                          <tr key={line.id} className="border-t border-slate-100 dark:border-slate-700">
                            <td className="px-2 py-1">
                              {line.accountCode} {line.accountName}
                            </td>
                            <td className="px-2 py-1 text-right tabular-nums">
                              {Number(line.debit) ? formatCurrency(Number(line.debit)) : '—'}
                            </td>
                            <td className="px-2 py-1 text-right tabular-nums">
                              {Number(line.credit) ? formatCurrency(Number(line.credit)) : '—'}
                            </td>
                            <td className="px-2 py-1">{line.lineMemo ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Document requests */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Client document requests
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Request supporting documents; the client uploads them through a secure tokenised portal
            link without logging in.
          </p>
        </div>

        {canWrite && (
          <form
            onSubmit={(e) => void handleCreateRequest(e)}
            className="mb-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/40"
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={newRequestTitle}
                onChange={(e) => setNewRequestTitle(e.target.value)}
                placeholder="Document needed (e.g. December bank statement)"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
              <input
                type="date"
                value={newRequestDueDate}
                onChange={(e) => setNewRequestDueDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newRequestDescription}
                onChange={(e) => setNewRequestDescription(e.target.value)}
                placeholder="Instructions / description (optional)"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={creatingRequest}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {creatingRequest ? 'Creating…' : 'Create request'}
              </button>
            </div>
          </form>
        )}

        {latestPortalUrl && (
          <div className="mb-3 break-all rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            <span className="font-semibold">Latest portal link:</span> {latestPortalUrl}
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(latestPortalUrl);
                toast.success('Portal link copied');
              }}
              className="ml-2 inline-flex items-center gap-1 underline"
            >
              <LuCopy size={11} /> Copy
            </button>
          </div>
        )}

        {requests.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No document requests yet.</p>
        ) : (
          <div className="space-y-2">
            {requests.map((request) => {
              const busy = requestBusyId === request.id;
              return (
                <div
                  key={request.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {request.title}
                      </p>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          request.status === 'received'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : request.status === 'cancelled'
                              ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                        }`}
                      >
                        {request.status}
                      </span>
                    </div>
                    {request.description && (
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {request.description}
                      </p>
                    )}
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {request.dueDate ? `Due ${request.dueDate} · ` : ''}
                      {request.fileName
                        ? `Uploaded ${request.fileName}${request.fileSize ? ` (${Math.round(request.fileSize / 1024)} KB)` : ''}`
                        : 'Waiting for upload'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {request.status === 'received' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDownloadRequest(request.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200"
                      >
                        <LuDownload size={12} /> Download
                      </button>
                    )}
                    {canWrite && request.status !== 'received' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleResendRequest(request.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200"
                      >
                        <LuExternalLink size={12} /> {request.status === 'cancelled' ? 'Reopen link' : 'New link'}
                      </button>
                    )}
                    {canWrite && request.status !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleCancelRequest(request.id)}
                        className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default PracticeClientPage;

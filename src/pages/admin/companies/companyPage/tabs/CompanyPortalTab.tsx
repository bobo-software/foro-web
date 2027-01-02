import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import ClientPortalService from '@/services/clientPortalService';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import type {
  PortalDocumentRequest,
  PortalPackType,
  PortalReportShare,
} from '@/types/clientPortal';
import type { CompanyTabProps } from './types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function firstDayOfCurrentMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}

function lastDayOfCurrentMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10);
}

const PACK_LABELS: Record<PortalPackType, string> = {
  statement: 'Customer statement',
  vat: 'VAT201 report pack',
  aged: 'Aged balance pack',
};

function statusClass(status: string): string {
  if (status === 'active' || status === 'received') {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300';
  }
  if (status === 'pending') {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300';
  }
  return 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300';
}

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  return new Date(value.replace(' ', 'T')).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function toIsoOrNull(value: string): string | null {
  if (!value) return null;
  return new Date(value).toISOString();
}

export function CompanyPortalTab({ company }: CompanyTabProps) {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [shares, setShares] = useState<PortalReportShare[]>([]);
  const [requests, setRequests] = useState<PortalDocumentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const [contactEmail, setContactEmail] = useState('');
  const [packType, setPackType] = useState<PortalPackType>('statement');
  const [packTitle, setPackTitle] = useState('');
  const [asOf, setAsOf] = useState(todayIso());
  const [periodStart, setPeriodStart] = useState(firstDayOfCurrentMonth());
  const [periodEnd, setPeriodEnd] = useState(lastDayOfCurrentMonth());
  const [shareExpiresAt, setShareExpiresAt] = useState('');
  const [sharing, setSharing] = useState(false);

  const [requestTitle, setRequestTitle] = useState('');
  const [requestDescription, setRequestDescription] = useState('');
  const [requestDueDate, setRequestDueDate] = useState('');
  const [requestExpiresAt, setRequestExpiresAt] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (businessId == null || company.id == null) return;
    setLoading(true);
    try {
      const [shareRows, requestRows] = await Promise.all([
        ClientPortalService.listReportShares(businessId, company.id),
        ClientPortalService.listDocumentRequests(businessId, company.id),
      ]);
      setShares(shareRows);
      setRequests(requestRows);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load client portal sharing');
    } finally {
      setLoading(false);
    }
  }, [businessId, company.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null) return;
    if (packType === 'vat' && (!periodStart || !periodEnd || periodEnd < periodStart)) {
      toast.error('Period end must be on or after period start');
      return;
    }
    setSharing(true);
    setNotice(null);
    try {
      await ClientPortalService.createReportShare({
        businessId,
        companyId: company.id,
        contactEmail: contactEmail.trim() || null,
        packType,
        title: packTitle.trim() || null,
        asOf: packType === 'vat' ? null : asOf || null,
        periodStart: packType === 'vat' ? periodStart : null,
        periodEnd: packType === 'vat' ? periodEnd : null,
        expiresAt: toIsoOrNull(shareExpiresAt),
      });
      setPackTitle('');
      setNotice('Report shared in the client portal.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not share the report');
    } finally {
      setSharing(false);
    }
  };

  const handleRevoke = async (share: PortalReportShare) => {
    if (businessId == null) return;
    if (!window.confirm('Revoke this shared pack? The client will immediately lose access.')) return;
    setBusyId(share.id);
    try {
      await ClientPortalService.revokeReportShare(share.id, businessId);
      toast.success('Shared pack revoked');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not revoke the share');
    } finally {
      setBusyId(null);
    }
  };

  const handleClearExpiry = async (share: PortalReportShare) => {
    if (businessId == null) return;
    setBusyId(share.id);
    try {
      await ClientPortalService.updateReportShare(share.id, {
        businessId,
        expiresAt: null,
      });
      toast.success('Expiry removed');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update expiry');
    } finally {
      setBusyId(null);
    }
  };

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null) return;
    if (!requestTitle.trim()) {
      toast.error('Enter a document request title');
      return;
    }
    setRequesting(true);
    setNotice(null);
    try {
      await ClientPortalService.createDocumentRequest({
        businessId,
        companyId: company.id,
        contactEmail: contactEmail.trim() || null,
        title: requestTitle.trim(),
        description: requestDescription.trim() || null,
        dueDate: requestDueDate || null,
        expiresAt: toIsoOrNull(requestExpiresAt),
      });
      setRequestTitle('');
      setRequestDescription('');
      setRequestDueDate('');
      setRequestExpiresAt('');
      setNotice('Document request sent to the client portal.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send the request');
    } finally {
      setRequesting(false);
    }
  };

  const handleResend = async (request: PortalDocumentRequest) => {
    if (businessId == null) return;
    setBusyId(request.id);
    try {
      await ClientPortalService.resendDocumentRequest(request.id, businessId);
      toast.success('Request email resent');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not resend the request');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (request: PortalDocumentRequest) => {
    if (businessId == null) return;
    if (!window.confirm('Cancel this document request?')) return;
    setBusyId(request.id);
    try {
      await ClientPortalService.cancelDocumentRequest(request.id, businessId);
      toast.success('Document request cancelled');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not cancel the request');
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (request: PortalDocumentRequest) => {
    if (businessId == null) return;
    setBusyId(request.id);
    try {
      const { url } = await ClientPortalService.getDocumentRequestDownloadUrl(request.id, businessId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open the uploaded file');
    } finally {
      setBusyId(null);
    }
  };

  if (businessId == null) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
        Select a business before managing client portal sharing.
      </div>
    );
  }

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100';
  const labelClass = 'mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300';

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Client portal sharing</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Share read-only statement, VAT or aged report packs with {company.name}'s primary contact, and request
          documents they can upload through the OTP-secured portal. Only explicitly shared packs are visible to
          them.
        </p>
        <label className={`${labelClass} mt-4 max-w-md`}>
          Contact email (optional — leave blank to use the primary contact)
          <input
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="primary@client.com"
            className={`${inputClass} mt-1`}
          />
        </label>
        {notice && (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
            {notice}
          </p>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <form
          onSubmit={(e) => void handleShare(e)}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Share a report pack</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              Pack type
              <select
                value={packType}
                onChange={(e) => setPackType(e.target.value as PortalPackType)}
                className={`${inputClass} mt-1`}
              >
                {(Object.keys(PACK_LABELS) as PortalPackType[]).map((type) => (
                  <option key={type} value={type}>
                    {PACK_LABELS[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Title (optional)
              <input
                value={packTitle}
                onChange={(e) => setPackTitle(e.target.value)}
                placeholder="Defaults to report period"
                className={`${inputClass} mt-1`}
              />
            </label>
            {packType === 'vat' ? (
              <>
                <label className={labelClass}>
                  Period start
                  <input
                    type="date"
                    required
                    value={periodStart}
                    onChange={(e) => setPeriodStart(e.target.value)}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className={labelClass}>
                  Period end
                  <input
                    type="date"
                    required
                    value={periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </>
            ) : (
              <label className={labelClass}>
                As at date
                <input
                  type="date"
                  required
                  value={asOf}
                  onChange={(e) => setAsOf(e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
            )}
            <label className={`${labelClass} sm:col-span-2`}>
              Access expires (optional)
              <input
                type="datetime-local"
                value={shareExpiresAt}
                onChange={(e) => setShareExpiresAt(e.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={sharing}
            className="mt-4 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {sharing ? 'Sharing…' : 'Share with portal'}
          </button>
        </form>

        <form
          onSubmit={(e) => void handleRequest(e)}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Request a document</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className={`${labelClass} sm:col-span-2`}>
              Document title *
              <input
                required
                value={requestTitle}
                onChange={(e) => setRequestTitle(e.target.value)}
                placeholder="e.g. December bank statement"
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className={`${labelClass} sm:col-span-2`}>
              Description (optional)
              <textarea
                rows={2}
                value={requestDescription}
                onChange={(e) => setRequestDescription(e.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className={labelClass}>
              Due date (optional)
              <input
                type="date"
                value={requestDueDate}
                onChange={(e) => setRequestDueDate(e.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
            <label className={labelClass}>
              Portal access expires (optional)
              <input
                type="datetime-local"
                value={requestExpiresAt}
                onChange={(e) => setRequestExpiresAt(e.target.value)}
                className={`${inputClass} mt-1`}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={requesting}
            className="mt-4 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {requesting ? 'Sending…' : 'Send request'}
          </button>
        </form>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading portal sharing…</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Shared report packs</h3>
            {shares.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">No report packs shared yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {shares.map((share) => (
                  <li
                    key={share.id}
                    className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{share.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {PACK_LABELS[share.packType]} · {share.contactEmail}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {share.packType === 'vat'
                            ? `${share.periodStart} to ${share.periodEnd}`
                            : `As at ${share.asOf}`}{' '}
                          · Expires {formatDateTime(share.expiresAt)}
                        </p>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusClass(share.status)}`}
                      >
                        {share.status}
                      </span>
                    </div>
                    {share.status === 'active' && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {share.expiresAt && (
                          <button
                            type="button"
                            disabled={busyId === share.id}
                            onClick={() => void handleClearExpiry(share)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                          >
                            Remove expiry
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === share.id}
                          onClick={() => void handleRevoke(share)}
                          className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
                        >
                          Revoke access
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Document requests</h3>
            {requests.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">No document requests yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {requests.map((request) => (
                  <li
                    key={request.id}
                    className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                          {request.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {request.contactEmail}
                          {request.dueDate ? ` · Due ${request.dueDate}` : ''}
                          {request.expiresAt ? ` · Expires ${formatDateTime(request.expiresAt)}` : ''}
                        </p>
                        {request.description && (
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                            {request.description}
                          </p>
                        )}
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusClass(request.expired && request.status === 'pending' ? 'expired' : request.status)}`}
                      >
                        {request.expired && request.status === 'pending' ? 'expired' : request.status}
                      </span>
                    </div>
                    {request.status === 'received' && (
                      <p className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                        {request.fileName} · uploaded {formatDateTime(request.uploadedAt)}
                        {request.uploaderNote ? ` · ${request.uploaderNote}` : ''}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {request.status === 'received' && (
                        <button
                          type="button"
                          disabled={busyId === request.id}
                          onClick={() => void handleDownload(request)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          Download file
                        </button>
                      )}
                      {request.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === request.id}
                            onClick={() => void handleResend(request)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                          >
                            Resend email
                          </button>
                          <button
                            type="button"
                            disabled={busyId === request.id}
                            onClick={() => void handleCancel(request)}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/30"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default CompanyPortalTab;

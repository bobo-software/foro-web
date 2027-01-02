import { useCallback, useEffect, useState } from 'react';
import StatementPortalService from '@/services/statementPortalService';
import type {
  ContactPortalPack,
  PortalAgedRow,
  PortalDocumentRequest,
  PortalReportShare,
} from '@/types/clientPortal';
import { formatCurrency } from '@/utils/currency';

const PACK_LABELS: Record<string, string> = {
  statement: 'Statement',
  vat: 'VAT201',
  aged: 'Aged balance',
};

function formatDateTime(value: string | null): string {
  if (!value) return 'No expiry';
  return new Date(value.replace(' ', 'T')).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function PackDetail({ pack }: { pack: ContactPortalPack }) {
  const { share, data } = pack;
  if (share.packType === 'statement' && 'rows' in data) {
    return (
      <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-400">
            <tr>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Reference</th>
              <th className="px-3 py-2 text-right">Debit</th>
              <th className="px-3 py-2 text-right">Credit</th>
              <th className="px-3 py-2 text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-700 dark:bg-slate-800">
            {data.rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                  No statement transactions as at {data.asOf ?? 'this date'}.
                </td>
              </tr>
            ) : (
              data.rows.map((row, i) => (
                <tr key={`${row.date}-${row.reference}-${i}`}>
                  <td className="px-3 py-2 whitespace-nowrap">{row.date}</td>
                  <td className="px-3 py-2 capitalize">{row.type.replace('_', ' ')}</td>
                  <td className="px-3 py-2">{row.reference}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.debit.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.credit.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">{row.balance.toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  if (share.packType === 'aged' && 'rows' in data) {
    const rows = data.rows as PortalAgedRow[];
    return (
      <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-400">
            <tr>
              <th className="px-3 py-2">Party</th>
              <th className="px-3 py-2">Currency</th>
              <th className="px-3 py-2 text-right">Current</th>
              <th className="px-3 py-2 text-right">1–30</th>
              <th className="px-3 py-2 text-right">31–60</th>
              <th className="px-3 py-2 text-right">61–90</th>
              <th className="px-3 py-2 text-right">90+</th>
              <th className="px-3 py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-700 dark:bg-slate-800">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-slate-500">
                  No outstanding balance as at {data.asOf}.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.key}>
                  <td className="px-3 py-2 font-medium">{row.name}</td>
                  <td className="px-3 py-2">{row.currency}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.current.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.d1_30.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.d31_60.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.d61_90.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{row.d90_plus.toFixed(2)}</td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">{row.total.toFixed(2)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  if ('report' in data) {
    const v = data.report.vat201;
    const items: Array<{ label: string; value: number }> = [
      { label: 'Total supplies', value: v.totalSupplies },
      { label: 'Total output VAT', value: v.totalOutputVat },
      { label: 'Total input VAT', value: v.totalInputVat },
      { label: 'VAT payable / (refundable)', value: v.vatPayable },
    ];
    return (
      <div className="mt-3 space-y-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Period {data.report.periodStart} to {data.report.periodEnd}
          {data.report.vatRegistered ? '' : ' · business is not VAT registered'}
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {items.map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{item.label}</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {formatCurrency(item.value, data.report.currency)}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
}

export function PortalPacksSection({ companyId }: { companyId: number }) {
  const [packs, setPacks] = useState<PortalReportShare[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ContactPortalPack | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPacks(await StatementPortalService.listPacks(companyId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load shared packs.');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openPack = async (packId: number) => {
    setLoadingId(packId);
    setError(null);
    try {
      const pack = await StatementPortalService.getPack(companyId, packId);
      setSelected(pack);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open this pack.');
    } finally {
      setLoadingId(null);
    }
  };

  const downloadPack = async (packId: number) => {
    setLoadingId(packId);
    setError(null);
    try {
      const file = await StatementPortalService.downloadPack(companyId, packId);
      const blob = new Blob([file.content], { type: file.contentType || 'text/csv' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download this pack.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Shared reports</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Reports your contact explicitly shared with you. Nothing else from the business is visible here.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-slate-200 dark:border-slate-600 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
        >
          Refresh
        </button>
      </div>
      {error && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>}
      {loading ? (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading shared reports…</p>
      ) : packs.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No reports have been shared with you yet.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {packs.map((pack) => {
            const opened = selected?.share.id === pack.id;
            return (
              <li
                key={pack.id}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {pack.title}{' '}
                      <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                        {PACK_LABELS[pack.packType] ?? pack.packType}
                      </span>
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {pack.packType === 'vat'
                        ? `${pack.periodStart} to ${pack.periodEnd}`
                        : `As at ${pack.asOf}`}{' '}
                      · {formatDateTime(pack.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void openPack(pack.id)}
                      disabled={loadingId === pack.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-600 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
                    >
                      {loadingId === pack.id ? 'Loading…' : opened ? 'Refresh view' : 'View'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void downloadPack(pack.id)}
                      disabled={loadingId === pack.id}
                      className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      Download CSV
                    </button>
                  </div>
                </div>
                {opened && selected && <PackDetail pack={selected} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function PortalDocumentRequestsSection({ companyId }: { companyId: number }) {
  const [requests, setRequests] = useState<PortalDocumentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [files, setFiles] = useState<Record<number, File | null>>({});
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [uploadingId, setUploadingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRequests(await StatementPortalService.listDocumentRequests(companyId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load requested documents.');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const upload = async (requestId: number) => {
    const file = files[requestId];
    if (!file) {
      setError('Choose a file to upload.');
      return;
    }
    setUploadingId(requestId);
    setError(null);
    setNotice(null);
    try {
      const updated = await StatementPortalService.uploadDocumentRequest(companyId, requestId, {
        file,
        note: notes[requestId] ?? null,
      });
      setRequests((current) => current.map((item) => (item.id === requestId ? updated : item)));
      setFiles((current) => ({ ...current, [requestId]: null }));
      setNotes((current) => ({ ...current, [requestId]: '' }));
      setNotice(`Uploaded ${updated.fileName ?? 'document'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <section className="rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Requested documents</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Upload files requested by the business. Uploads are visible to them immediately.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-slate-200 dark:border-slate-600 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
        >
          Refresh
        </button>
      </div>
      {error && <p className="mt-3 text-xs text-red-600 dark:text-red-400">{error}</p>}
      {notice && <p className="mt-3 text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>}
      {loading ? (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Loading document requests…</p>
      ) : requests.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No documents have been requested.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {requests.map((request) => (
            <li key={request.id} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{request.title}</p>
                  {request.description && (
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{request.description}</p>
                  )}
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {request.dueDate ? `Due ${request.dueDate}` : 'No due date'}
                    {request.expiresAt ? ` · Portal access until ${formatDateTime(request.expiresAt)}` : ''}
                  </p>
                </div>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    request.status === 'received'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                  }`}
                >
                  {request.status === 'received' ? 'Received' : request.expired ? 'Expired' : 'Pending'}
                </span>
              </div>

              {request.status === 'received' ? (
                <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                  Uploaded {request.fileName}
                  {request.uploadedAt ? ` · ${request.uploadedAt.slice(0, 16)}` : ''}
                  {request.uploaderNote ? ` · ${request.uploaderNote}` : ''}
                </div>
              ) : !request.canUpload ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  This request has expired. Ask the business to send a new request.
                </p>
              ) : (
                <form
                  className="mt-2 space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void upload(request.id);
                  }}
                >
                  <input
                    type="file"
                    onChange={(e) =>
                      setFiles((current) => ({ ...current, [request.id]: e.target.files?.[0] ?? null }))
                    }
                    className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-2 file:rounded-md file:border-0 file:bg-slate-100 file:px-2.5 file:py-1 file:text-xs file:font-medium dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:file:bg-slate-700 dark:file:text-slate-200"
                  />
                  <input
                    type="text"
                    value={notes[request.id] ?? ''}
                    onChange={(e) => setNotes((current) => ({ ...current, [request.id]: e.target.value }))}
                    placeholder="Note (optional)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={uploadingId === request.id}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    {uploadingId === request.id ? 'Uploading…' : 'Upload document'}
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

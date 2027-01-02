import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import { useCanManagePayroll } from '@/hooks/useBusinessRole';
import AuditService, { type AuditLogListResponse, type AuditLogRow } from '@/services/auditService';

const PAGE_SIZE = 25;

interface Filters {
  action: string;
  entityType: string;
  userId: string;
  from: string;
  to: string;
}

const EMPTY_FILTERS: Filters = { action: '', entityType: '', userId: '', from: '', to: '' };

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const date = new Date(normalized.endsWith('Z') ? normalized : `${normalized}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-GB', { timeZone: 'Africa/Johannesburg' });
}

function summarize(row: AuditLogRow): string {
  const data = row.afterData ?? row.beforeData;
  if (data == null) return '—';
  try {
    const text = JSON.stringify(data);
    return text.length > 90 ? `${text.slice(0, 87)}…` : text;
  } catch {
    return String(data);
  }
}

export function AuditTrailTab() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const { canManage, isLoading: roleLoading } = useCanManagePayroll(businessId);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<AuditLogListResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  const buildQuery = useCallback(
    (filters: Filters, nextOffset: number) => ({
      businessId: businessId as number,
      ...(filters.action.trim() ? { action: filters.action.trim() } : {}),
      ...(filters.entityType.trim() ? { entityType: filters.entityType.trim() } : {}),
      ...(filters.userId.trim() && Number.isInteger(Number(filters.userId))
        ? { userId: Number(filters.userId) }
        : {}),
      ...(filters.from ? { from: filters.from } : {}),
      ...(filters.to ? { to: filters.to } : {}),
      limit: PAGE_SIZE,
      offset: nextOffset,
    }),
    [businessId],
  );

  const load = useCallback(async () => {
    if (businessId == null || !canManage) return;
    setLoading(true);
    setError(null);
    try {
      setData(await AuditService.list(buildQuery(applied, offset)));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load audit trail';
      setError(message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [applied, buildQuery, businessId, canManage, offset]);

  useEffect(() => {
    void load();
  }, [load]);

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setOffset(0);
    setApplied({ ...draft });
  };

  const resetFilters = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setOffset(0);
  };

  const handleExport = async () => {
    if (businessId == null) return;
    setExporting(true);
    try {
      await AuditService.exportCsv(buildQuery(applied, 0));
      toast.success('Audit log exported');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to export audit log');
    } finally {
      setExporting(false);
    }
  };

  if (businessId == null) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Select a business to view its audit trail.
      </p>
    );
  }

  if (roleLoading) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">Checking access…</p>;
  }

  if (!canManage) {
    return (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
        Only business owners or admins can view the audit trail.
      </p>
    );
  }

  const rows = data?.rows ?? [];
  const total = data?.total ?? 0;
  const pageStart = total === 0 ? 0 : offset + 1;
  const pageEnd = Math.min(offset + PAGE_SIZE, total);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">Audit trail</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Recorded create/update/delete events for this business. Filter by action, entity, user or
          date range, expand a row for before/after snapshots, or export the filtered log as CSV.
        </p>
      </div>

      <form
        onSubmit={applyFilters}
        className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-700 dark:bg-slate-800"
      >
        <AppInputLabeled
          label="Action"
          value={draft.action}
          onChange={(e) => setDraft((f) => ({ ...f, action: e.target.value }))}
          placeholder="create, update…"
        />
        <AppInputLabeled
          label="Entity type"
          value={draft.entityType}
          onChange={(e) => setDraft((f) => ({ ...f, entityType: e.target.value }))}
          placeholder="invoice, bill…"
        />
        <AppInputLabeled
          label="User ID"
          type="number"
          min={1}
          step={1}
          value={draft.userId}
          onChange={(e) => setDraft((f) => ({ ...f, userId: e.target.value }))}
          placeholder="Any user"
        />
        <AppInputLabeled
          label="From"
          type="date"
          value={draft.from}
          onChange={(e) => setDraft((f) => ({ ...f, from: e.target.value }))}
        />
        <AppInputLabeled
          label="To"
          type="date"
          value={draft.to}
          onChange={(e) => setDraft((f) => ({ ...f, to: e.target.value }))}
        />
        <div className="flex flex-wrap items-end gap-2">
          <button
            type="submit"
            className="mb-0.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className="mb-0.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-600 dark:text-slate-300"
          >
            Reset
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {loading
            ? 'Loading audit trail…'
            : total === 0
              ? 'No audit events match these filters.'
              : `Showing ${pageStart}–${pageEnd} of ${total}`}
        </p>
        <button
          type="button"
          disabled={exporting || loading}
          onClick={() => void handleExport()}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-900">
              <tr>
                <th className="px-4 py-2">When</th>
                <th className="px-4 py-2">User</th>
                <th className="px-4 py-2">Action</th>
                <th className="px-4 py-2">Entity</th>
                <th className="px-4 py-2">Changes</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {rows.map((row) => (
                <AuditRow
                  key={row.id}
                  row={row}
                  expanded={expandedId === row.id}
                  onToggle={() => setExpandedId(expandedId === row.id ? null : row.id)}
                />
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No audit events found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            disabled={offset === 0 || loading}
            onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Previous
          </button>
          <span className="text-slate-500">
            Page {Math.floor(offset / PAGE_SIZE) + 1} of {Math.ceil(total / PAGE_SIZE)}
          </span>
          <button
            type="button"
            disabled={offset + PAGE_SIZE >= total || loading}
            onClick={() => setOffset((current) => current + PAGE_SIZE)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

function AuditRow({
  row,
  expanded,
  onToggle,
}: {
  row: AuditLogRow;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40"
      >
        <td className="whitespace-nowrap px-4 py-2">{formatDateTime(row.createdAt)}</td>
        <td className="px-4 py-2">{row.userEmail ?? (row.userId != null ? `User #${row.userId}` : 'System')}</td>
        <td className="px-4 py-2">
          <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 dark:bg-slate-700 dark:text-slate-300">
            {row.action}
          </span>
        </td>
        <td className="px-4 py-2">
          {row.entityType}
          {row.entityId != null ? ` #${row.entityId}` : ''}
        </td>
        <td className="max-w-xs px-4 py-2 font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {expanded ? 'Hide details' : summarize(row)}
        </td>
      </tr>
      {expanded && (
        <tr className="border-t border-slate-100 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/40">
          <td colSpan={5} className="px-4 py-3">
            <div className="grid gap-3 lg:grid-cols-2">
              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Before
                </p>
                <pre className="max-h-60 overflow-auto rounded border border-slate-200 bg-white p-2 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {row.beforeData == null ? '—' : JSON.stringify(row.beforeData, null, 2)}
                </pre>
              </div>
              <div>
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  After
                </p>
                <pre className="max-h-60 overflow-auto rounded border border-slate-200 bg-white p-2 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {row.afterData == null ? '—' : JSON.stringify(row.afterData, null, 2)}
                </pre>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default AuditTrailTab;

import { Fragment, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuChevronDown, LuChevronRight, LuRefreshCw } from 'react-icons/lu';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import recurringInvoiceService from '@/services/recurringInvoiceService';
import type {
  RecurringInvoice,
  RecurringInvoiceDetail,
  RecurringInterval,
  RecurringIssueMode,
} from '@/types/recurringInvoice';
import { formatCurrency } from '@/utils/currency';
import {
  RECURRING_INTERVAL_OPTIONS,
  RECURRING_STATUS_LABELS,
  formatDateOnly,
  isoDateOnly,
} from '@/utils/recurringInvoice';

const FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

const ISSUE_MODE_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Issued (sent)' },
] as const;

function statusBadgeClass(status: RecurringInvoice['status']): string {
  switch (status) {
    case 'active':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300';
    case 'paused':
      return 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
    case 'completed':
      return 'bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300';
    case 'cancelled':
      return 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300';
  }
}

export function RecurringInvoicesPage() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [rows, setRows] = useState<RecurringInvoice[]>([]);
  const [status, setStatus] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<RecurringInvoiceDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editInterval, setEditInterval] = useState<RecurringInterval>('monthly');
  const [editNextRun, setEditNextRun] = useState('');
  const [editDueInDays, setEditDueInDays] = useState('30');
  const [editEndsOn, setEditEndsOn] = useState('');
  const [editIssueMode, setEditIssueMode] = useState<RecurringIssueMode>('draft');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadList = useCallback(async () => {
    if (businessId == null) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const next = await recurringInvoiceService.list(businessId, status);
      setRows(next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load recurring invoices');
    } finally {
      setLoading(false);
    }
  }, [businessId, status]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const loadDetail = useCallback(async (id: number) => {
    setDetailLoading(true);
    try {
      const next = await recurringInvoiceService.get(id);
      setDetail(next);
      setEditInterval(next.intervalType);
      setEditNextRun(isoDateOnly(next.nextRunDate));
      setEditDueInDays(String(next.dueInDays));
      setEditEndsOn(next.endsOn ? isoDateOnly(next.endsOn) : '');
      setEditIssueMode(next.issueMode);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load recurring invoice');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const toggleSelected = (row: RecurringInvoice) => {
    if (selectedId === row.id) {
      setSelectedId(null);
      setDetail(null);
      setEditing(false);
      return;
    }
    setSelectedId(row.id);
    setEditing(false);
    setEditError(null);
    setDetail(null);
    void loadDetail(row.id);
  };

  const updateTemplate = async (
    id: number,
    input: Parameters<typeof recurringInvoiceService.update>[1],
    successMessage: string,
  ) => {
    setBusyId(id);
    try {
      const updated = await recurringInvoiceService.update(id, input);
      toast.success(successMessage);
      await loadList();
      if (selectedId === id) {
        setDetail(updated);
        setEditInterval(updated.intervalType);
        setEditNextRun(isoDateOnly(updated.nextRunDate));
        setEditDueInDays(String(updated.dueInDays));
        setEditEndsOn(updated.endsOn ? isoDateOnly(updated.endsOn) : '');
        setEditIssueMode(updated.issueMode);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update recurring invoice');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async () => {
    if (!detail) return;
    const days = Number(editDueInDays);
    if (!Number.isInteger(days) || days < 0 || days > 365) {
      setEditError('Due after must be a whole number between 0 and 365');
      return;
    }
    if (!editNextRun) {
      setEditError('Choose the next invoice date');
      return;
    }
    if (editEndsOn && editEndsOn < editNextRun) {
      setEditError('End date must be on or after the next invoice date');
      return;
    }
    setSavingEdit(true);
    setEditError(null);
    try {
      const updated = await recurringInvoiceService.update(detail.id, {
        intervalType: editInterval,
        nextRunDate: editNextRun,
        dueInDays: days,
        endsOn: editEndsOn || null,
        issueMode: editIssueMode,
      });
      setDetail(updated);
      setEditing(false);
      toast.success('Recurring schedule updated');
      await loadList();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to save schedule');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Recurring invoices are created from an existing invoice: open an invoice and choose{' '}
            <span className="font-medium">Make recurring</span>. A daily job (07:00 SAST) generates each due
            invoice automatically.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <AppLabeledSelectInput
            label="Status"
            className="w-44"
            value={status}
            options={[...FILTER_OPTIONS]}
            onChange={(e) => setStatus(e.target.value)}
          />
          <button
            type="button"
            onClick={() => {
              void loadList();
              if (selectedId != null) void loadDetail(selectedId);
            }}
            className="mb-0.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <LuRefreshCw size={13} />
            Refresh
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-2">Customer</th>
                <th className="px-4 py-2">Schedule</th>
                <th className="px-4 py-2">Next invoice</th>
                <th className="px-4 py-2 text-right">Due after</th>
                <th className="px-4 py-2">Issue as</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {rows.map((row) => {
                const expanded = selectedId === row.id;
                const busy = busyId === row.id;
                return (
                  <Fragment key={row.id}>
                    <tr
                      onClick={() => toggleSelected(row)}
                      className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40"
                    >
                      <td className="px-4 py-2 font-medium text-slate-800 dark:text-slate-100">
                        <span className="inline-flex items-center gap-1.5">
                          {expanded ? <LuChevronDown size={14} /> : <LuChevronRight size={14} />}
                          {row.customerName}
                        </span>
                      </td>
                      <td className="px-4 py-2 capitalize">
                        {row.intervalType}
                        {row.endsOn ? (
                          <span className="block text-[11px] text-slate-400">
                            until {formatDateOnly(row.endsOn)}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-2">{formatDateOnly(row.nextRunDate)}</td>
                      <td className="px-4 py-2 text-right">{row.dueInDays} days</td>
                      <td className="px-4 py-2">{row.issueMode === 'sent' ? 'Issued' : 'Draft'}</td>
                      <td className="px-4 py-2">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadgeClass(row.status)}`}
                        >
                          {RECURRING_STATUS_LABELS[row.status]}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          {row.status === 'active' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void updateTemplate(row.id, { status: 'paused' }, 'Recurring invoice paused')
                              }
                              className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                            >
                              Pause
                            </button>
                          )}
                          {(row.status === 'paused' || row.status === 'completed') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void updateTemplate(row.id, { status: 'active' }, 'Recurring invoice resumed')
                              }
                              className="rounded border border-emerald-200 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                            >
                              Resume
                            </button>
                          )}
                          {row.status !== 'cancelled' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (!confirm('Cancel this recurring invoice? It will stop generating invoices.')) return;
                                void updateTemplate(row.id, { status: 'cancelled' }, 'Recurring invoice cancelled');
                              }}
                              className="rounded border border-red-200 px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/30"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="border-t border-slate-100 dark:border-slate-700">
                        <td colSpan={7} className="bg-slate-50/60 px-4 py-3 dark:bg-slate-900/30">
                          {detailLoading || !detail ? (
                            <p className="text-xs text-slate-500">Loading template…</p>
                          ) : (
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="text-xs text-slate-500 dark:text-slate-400">
                                  Totals: {formatCurrency(detail.totals.subtotal, detail.currency ?? 'ZAR')}{' '}
                                  + tax {formatCurrency(detail.totals.taxAmount, detail.currency ?? 'ZAR')} ={' '}
                                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                                    {formatCurrency(detail.totals.total, detail.currency ?? 'ZAR')}
                                  </span>
                                  {detail.lastRunAt ? ` · last run ${detail.lastRunAt.slice(0, 10)}` : ''}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditing((v) => !v);
                                    setEditError(null);
                                  }}
                                  className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                                >
                                  {editing ? 'Close schedule editor' : 'Edit schedule'}
                                </button>
                              </div>

                              {editing && (
                                <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800">
                                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                                    <AppLabeledSelectInput
                                      label="Repeat"
                                      value={editInterval}
                                      options={[...RECURRING_INTERVAL_OPTIONS]}
                                      onChange={(e) => setEditInterval(e.target.value as RecurringInterval)}
                                      disabled={savingEdit}
                                    />
                                    <AppInputLabeled
                                      label="Next invoice date"
                                      type="date"
                                      value={editNextRun}
                                      onChange={(e) => setEditNextRun(e.target.value)}
                                      disabled={savingEdit}
                                    />
                                    <AppInputLabeled
                                      label="Due after (days)"
                                      type="number"
                                      value={editDueInDays}
                                      onChange={(e) => setEditDueInDays(e.target.value)}
                                      min={0}
                                      max={365}
                                      disabled={savingEdit}
                                    />
                                    <AppInputLabeled
                                      label="End date (optional)"
                                      type="date"
                                      value={editEndsOn}
                                      onChange={(e) => setEditEndsOn(e.target.value)}
                                      disabled={savingEdit}
                                    />
                                    <AppLabeledSelectInput
                                      label="Issue as"
                                      value={editIssueMode}
                                      options={[...ISSUE_MODE_OPTIONS]}
                                      onChange={(e) => setEditIssueMode(e.target.value as RecurringIssueMode)}
                                      disabled={savingEdit}
                                    />
                                  </div>
                                  {editError && <p className="mt-2 text-xs text-red-600">{editError}</p>}
                                  <div className="mt-3">
                                    <button
                                      type="button"
                                      onClick={() => void handleSaveEdit()}
                                      disabled={savingEdit}
                                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                                    >
                                      {savingEdit ? 'Saving…' : 'Save schedule'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              <div className="grid gap-3 lg:grid-cols-2">
                                <div className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                                  <table className="min-w-full text-xs">
                                    <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                                      <tr>
                                        <th className="px-3 py-1.5">Line</th>
                                        <th className="px-3 py-1.5 text-right">Qty</th>
                                        <th className="px-3 py-1.5 text-right">Unit</th>
                                        <th className="px-3 py-1.5 text-right">Total</th>
                                      </tr>
                                    </thead>
                                    <tbody className="text-slate-600 dark:text-slate-300">
                                      {detail.items.map((item) => (
                                        <tr key={item.id} className="border-t border-slate-100 dark:border-slate-700">
                                          <td className="px-3 py-1.5">{item.description}</td>
                                          <td className="px-3 py-1.5 text-right">{item.quantity}</td>
                                          <td className="px-3 py-1.5 text-right">
                                            {formatCurrency(Number(item.unitPrice), detail.currency ?? 'ZAR')}
                                          </td>
                                          <td className="px-3 py-1.5 text-right">
                                            {formatCurrency(Number(item.total), detail.currency ?? 'ZAR')}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>

                                <div className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                                  <table className="min-w-full text-xs">
                                    <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                                      <tr>
                                        <th className="px-3 py-1.5">Generated invoice</th>
                                        <th className="px-3 py-1.5">Issued</th>
                                        <th className="px-3 py-1.5">Due</th>
                                        <th className="px-3 py-1.5 text-right">Total</th>
                                      </tr>
                                    </thead>
                                    <tbody className="text-slate-600 dark:text-slate-300">
                                      {detail.generatedInvoices.map((inv) => (
                                        <tr key={inv.id} className="border-t border-slate-100 dark:border-slate-700">
                                          <td className="px-3 py-1.5">
                                            <Link
                                              to={`/app/invoices/${inv.id}`}
                                              className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                                            >
                                              {inv.invoiceNumber}
                                            </Link>
                                          </td>
                                          <td className="px-3 py-1.5">{formatDateOnly(inv.issueDate)}</td>
                                          <td className="px-3 py-1.5">{formatDateOnly(inv.dueDate)}</td>
                                          <td className="px-3 py-1.5 text-right">
                                            {formatCurrency(Number(inv.total), inv.currency ?? 'ZAR')}
                                          </td>
                                        </tr>
                                      ))}
                                      {detail.generatedInvoices.length === 0 && (
                                        <tr>
                                          <td colSpan={4} className="px-3 py-4 text-center text-slate-400">
                                            No invoices generated yet.
                                          </td>
                                        </tr>
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    {loading ? (
                      'Loading recurring invoices…'
                    ) : (
                      <>
                        No recurring invoices yet. Open an invoice and click{' '}
                        <span className="font-medium">Make recurring</span>.
                      </>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-slate-400">
        Need to change lines or customer details? Create a new template from an updated invoice.
      </p>
    </div>
  );
}

export default RecurringInvoicesPage;

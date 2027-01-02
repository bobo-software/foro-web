import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import LedgerService from '@/services/ledgerService';
import type { AccountingPeriod } from '@/types/ledger';

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const iso = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PeriodsSection({
  businessId,
  canWrite,
}: {
  businessId: number;
  canWrite: boolean;
}) {
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [loading, setLoading] = useState(true);
  const [monthToClose, setMonthToClose] = useState('');
  const [busyMonth, setBusyMonth] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPeriods(await LedgerService.listPeriods(businessId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load periods');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  const setStatus = async (periodMonth: string, status: 'open' | 'closed') => {
    setBusyMonth(periodMonth);
    try {
      await LedgerService.setPeriodStatus(businessId, periodMonth, status);
      toast.success(status === 'closed' ? `Period ${periodMonth} closed` : `Period ${periodMonth} reopened`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update period');
    } finally {
      setBusyMonth(null);
    }
  };

  const closeTypedMonth = async () => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthToClose.trim())) {
      toast.error('Use YYYY-MM');
      return;
    }
    if (!confirm(`Close accounting period ${monthToClose}? Back-dated changes will be blocked.`)) return;
    await setStatus(monthToClose.trim(), 'closed');
    setMonthToClose('');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
        Closing a month syncs and locks its journals. Invoices, bills, expenses, payments, manual
        journals and opening balances dated in a closed month can no longer be changed until the
        period is reopened.
      </div>

      {canWrite && (
        <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <AppInputLabeled
            label="Close another month"
            value={monthToClose}
            onChange={(e) => setMonthToClose(e.target.value)}
            placeholder="YYYY-MM"
          />
          <button
            type="button"
            onClick={() => void closeTypedMonth()}
            disabled={busyMonth != null}
            className="mb-0.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            Close period
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-2">Period</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Closed</th>
              {canWrite && <th className="px-4 py-2" />}
            </tr>
          </thead>
          <tbody className="text-slate-600 dark:text-slate-300">
            {periods.map((period) => (
              <tr key={period.periodMonth} className="border-t border-slate-100 dark:border-slate-700">
                <td className="px-4 py-2 font-mono text-xs">{period.periodMonth}</td>
                <td className="px-4 py-2">
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      period.status === 'closed'
                        ? 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                    }`}
                  >
                    {period.status}
                  </span>
                </td>
                <td className="px-4 py-2 text-xs text-slate-500">
                  {formatDateTime(period.closedAt)}
                </td>
                {canWrite && (
                  <td className="px-4 py-2 text-right">
                    {period.status === 'closed' ? (
                      <button
                        type="button"
                        disabled={busyMonth === period.periodMonth}
                        onClick={() => void setStatus(period.periodMonth, 'open')}
                        className="text-xs font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
                      >
                        Reopen
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyMonth === period.periodMonth}
                        onClick={() => {
                          if (!confirm(`Close accounting period ${period.periodMonth}?`)) return;
                          void setStatus(period.periodMonth, 'closed');
                        }}
                        className="text-xs font-medium text-amber-700 hover:underline disabled:opacity-50 dark:text-amber-300"
                      >
                        Close
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {periods.length === 0 && (
              <tr>
                <td colSpan={canWrite ? 4 : 3} className="px-4 py-8 text-center text-slate-400">
                  {loading ? 'Loading periods…' : 'No posted journal entries or saved periods yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default PeriodsSection;

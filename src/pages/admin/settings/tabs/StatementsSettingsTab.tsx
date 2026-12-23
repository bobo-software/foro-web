import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import { TableCount, TableToolbarEnd, TableToolbarStart } from '@/components/elements/AppTableToolbar';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import monthlyStatementService from '@/services/monthlyStatementService';
import type {
  MonthlyStatementDelivery,
  MonthlyStatementSettings,
} from '@/types/monthlyStatement';
import { formatCurrency } from '@/utils/currency';

const SEND_DAY_OPTIONS = Array.from({ length: 28 }, (_, index) => index + 1);

function periodLabel(periodMonth: string): string {
  const date = new Date(`${periodMonth}-01T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return periodMonth;
  return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function deliveryDate(value: string | null): string {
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

function balanceSummary(balances: Record<string, number> | null): string {
  if (!balances) return '—';
  const entries = Object.entries(balances);
  if (entries.length === 0) return '—';
  return entries
    .map(([currency, value]) => formatCurrency(Number(value) || 0, currency))
    .join(' · ');
}

export function StatementsSettingsTab() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [settings, setSettings] = useState<MonthlyStatementSettings | null>(null);
  const [draftEnabled, setDraftEnabled] = useState(false);
  const [draftSendDay, setDraftSendDay] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deliveries, setDeliveries] = useState<MonthlyStatementDelivery[]>([]);
  const [deliveriesLoading, setDeliveriesLoading] = useState(true);

  const load = useCallback(async () => {
    if (businessId == null) {
      setSettings(null);
      setDeliveries([]);
      setLoading(false);
      setDeliveriesLoading(false);
      return;
    }
    setLoading(true);
    setDeliveriesLoading(true);
    try {
      const [nextSettings, nextDeliveries] = await Promise.all([
        monthlyStatementService.getSettings(businessId),
        monthlyStatementService.listDeliveries(businessId),
      ]);
      setSettings(nextSettings);
      setDraftEnabled(nextSettings.isEnabled);
      setDraftSendDay(nextSettings.sendDay);
      setDeliveries(nextDeliveries);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load monthly statement settings');
    } finally {
      setLoading(false);
      setDeliveriesLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = Boolean(
    settings &&
      (settings.isEnabled !== draftEnabled || settings.sendDay !== draftSendDay),
  );

  async function handleSave() {
    if (businessId == null) return;
    setSaving(true);
    try {
      const saved = await monthlyStatementService.updateSettings({
        businessId,
        isEnabled: draftEnabled,
        sendDay: draftSendDay,
      });
      setSettings(saved);
      setDraftEnabled(saved.isEnabled);
      setDraftSendDay(saved.sendDay);
      toast.success('Monthly statement settings saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save monthly statement settings');
    } finally {
      setSaving(false);
    }
  }

  const columns = useMemo<AppDataTableColumn<MonthlyStatementDelivery>[]>(
    () => [
      {
        id: 'period',
        header: 'Period',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100 whitespace-nowrap',
        render: (row) => periodLabel(row.periodMonth),
      },
      {
        id: 'customer',
        header: 'Customer',
        cellClassName: 'text-slate-700 dark:text-slate-200',
        render: (row) => row.companyName || `Company #${row.companyId}`,
      },
      {
        id: 'kind',
        header: 'Type',
        render: (row) => (
          <span
            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              row.kind === 'settled'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300'
            }`}
          >
            {row.kind === 'settled' ? 'Settled' : 'Statement'}
          </span>
        ),
      },
      {
        id: 'recipient',
        header: 'Recipient',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) => row.recipientEmail,
      },
      {
        id: 'balance',
        header: 'Balance',
        align: 'right',
        cellClassName: 'tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap',
        render: (row) => balanceSummary(row.balances),
      },
      {
        id: 'status',
        header: 'Status',
        render: (row) => (
          <span
            title={row.errorMessage ?? undefined}
            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              row.status === 'sent'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                : row.status === 'failed'
                  ? 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
            }`}
          >
            {row.status}
          </span>
        ),
      },
      {
        id: 'sentAt',
        header: 'Sent',
        cellClassName: 'text-slate-500 dark:text-slate-400 whitespace-nowrap',
        render: (row) => deliveryDate(row.sentAt ?? row.createdAt),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-1">
          Monthly statements
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">
          Automatically email monthly account statements to customers who have an outstanding
          balance. Customers with no balance receive nothing; when an outstanding account reaches
          zero, they receive one final email confirming their account is settled.
        </p>

        {loading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading settings…</p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-200 dark:border-slate-700">
              <div>
                <p className="font-medium text-slate-800 dark:text-slate-100">
                  Send monthly statements
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Statements are emailed only to each customer&apos;s primary contact email.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draftEnabled}
                aria-label="Send monthly statements"
                onClick={() => setDraftEnabled((value) => !value)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  draftEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    draftEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-2">
              <div>
                <p className="font-medium text-slate-800 dark:text-slate-100">Send on day</p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Day of each month (Africa/Johannesburg time).
                </p>
              </div>
              <select
                value={draftSendDay}
                onChange={(event) => setDraftSendDay(Number(event.target.value))}
                aria-label="Statement send day"
                className="rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-800 dark:text-slate-100"
              >
                {SEND_DAY_OPTIONS.map((day) => (
                  <option key={day} value={day}>
                    Day {day}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!dirty || saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save settings'}
              </button>
              {dirty ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!settings) return;
                    setDraftEnabled(settings.isEnabled);
                    setDraftSendDay(settings.sendDay);
                  }}
                  disabled={saving}
                  className="text-sm text-slate-500 hover:text-slate-700 disabled:opacity-50 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Reset
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>

      <AppDataTable<MonthlyStatementDelivery>
        title="Recent statement emails"
        toolbar={
          <>
            <TableToolbarStart>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Delivery history for this business
              </span>
            </TableToolbarStart>
            <TableToolbarEnd>
              <TableCount count={deliveries.length} noun="email" loading={deliveriesLoading} />
              <button
                type="button"
                onClick={() => void load()}
                disabled={deliveriesLoading}
                className="rounded-lg border border-slate-200 dark:border-slate-600 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
              >
                Refresh
              </button>
            </TableToolbarEnd>
          </>
        }
        columns={columns}
        data={deliveries}
        getRowKey={(row) => row.id}
        loading={deliveriesLoading}
        emptyMessage="No statement emails sent yet."
        pageSize={10}
        pageSizeOptions={[10, 25, 50]}
      />
    </div>
  );
}

export default StatementsSettingsTab;

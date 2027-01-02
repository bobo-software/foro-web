import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import AppLabledInput from '@/components/forms/AppLabledInput';
import { useCanManagePayroll } from '@/hooks/useBusinessRole';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import dunningService from '@/services/dunningService';
import type { DunningReminder, DunningSettings } from '@/types/dunning';
import { formatCurrency } from '@/utils/currency';
import { formatScheduleDaysInput, parseScheduleDaysInput } from '@/utils/dunning';
import { ReportsTabs } from './ReportsTabs';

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

function formatDateOnly(value: string | null): string {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function DunningPage() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const { canManage, isLoading: accessLoading } = useCanManagePayroll(businessId);

  const [settings, setSettings] = useState<DunningSettings | null>(null);
  const [draftEnabled, setDraftEnabled] = useState(false);
  const [draftDays, setDraftDays] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reminders, setReminders] = useState<DunningReminder[]>([]);
  const [remindersLoading, setRemindersLoading] = useState(true);

  const load = useCallback(async () => {
    if (businessId == null || !canManage) {
      setLoading(false);
      setRemindersLoading(false);
      return;
    }
    setLoading(true);
    setRemindersLoading(true);
    setError(null);
    try {
      const [nextSettings, nextReminders] = await Promise.all([
        dunningService.getSettings(businessId),
        dunningService.listReminders(businessId),
      ]);
      setSettings(nextSettings);
      setDraftEnabled(nextSettings.isEnabled);
      setDraftDays(formatScheduleDaysInput(nextSettings.scheduleDays));
      setReminders(nextReminders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payment reminder settings');
    } finally {
      setLoading(false);
      setRemindersLoading(false);
    }
  }, [businessId, canManage]);

  useEffect(() => {
    if (!accessLoading) void load();
  }, [accessLoading, load]);

  const parsedDays = useMemo(() => parseScheduleDaysInput(draftDays), [draftDays]);
  const dirty = Boolean(
    settings &&
      (settings.isEnabled !== draftEnabled ||
        settings.scheduleDays.join(',') !== parsedDays.join(',')),
  );

  const handleSave = async () => {
    if (businessId == null) return;
    if (parsedDays.length === 0 && draftEnabled) {
      toast.error('Add at least one reminder day before enabling reminders');
      return;
    }
    setSaving(true);
    try {
      const saved = await dunningService.updateSettings({
        businessId,
        isEnabled: draftEnabled,
        scheduleDays: parsedDays,
      });
      setSettings(saved);
      setDraftEnabled(saved.isEnabled);
      setDraftDays(formatScheduleDaysInput(saved.scheduleDays));
      toast.success('Payment reminder settings saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save payment reminder settings');
    } finally {
      setSaving(false);
    }
  };

  if (businessId == null) {
    return (
      <div className="space-y-4">
        <ReportsTabs />
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Select a business to manage payment reminders.
        </p>
      </div>
    );
  }

  if (accessLoading) {
    return (
      <div className="space-y-4">
        <ReportsTabs />
        <p className="text-sm text-slate-500 dark:text-slate-400">Checking access…</p>
      </div>
    );
  }

  if (!canManage) {
    return (
      <div className="space-y-4">
        <ReportsTabs />
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900 dark:bg-amber-950/40">
          <h2 className="text-sm font-semibold text-amber-900 dark:text-amber-100">
            Payment reminders are owner/admin only
          </h2>
          <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">
            Ask a business owner or admin if you need to change reminder settings or view the
            send history.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
          Payment reminders
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Automatically email a polite reminder to customers whose invoices are overdue. Reminders
          run daily at 08:00 (Africa/Johannesburg) and send at most one email per invoice per
          configured day.
        </p>
      </div>
      <ReportsTabs />

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <h2 className="mb-1 text-base font-semibold text-slate-800 dark:text-slate-100">
          Reminder schedule
        </h2>
        <p className="mb-5 text-sm text-slate-600 dark:text-slate-400">
          Reminders go to each customer&apos;s primary contact email, using the same document-based
          balances as the aged report. Customers marked &ldquo;No payment reminders&rdquo; are
          skipped.
        </p>

        {loading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Loading settings…</p>
        ) : (
          <div className="space-y-4">
            {settings?.pausedByAutomation && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                An enabled <code>invoice_overdue_reminder</code> automation rule is currently
                pausing reminders for this business. Disable or remove that rule to resume sends.
              </div>
            )}

            <div className="flex items-center justify-between gap-4 border-b border-slate-200 py-2 dark:border-slate-700">
              <div>
                <p className="font-medium text-slate-800 dark:text-slate-100">
                  Send overdue payment reminders
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Off by default. Turn on to start emailing overdue customers.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draftEnabled}
                aria-label="Send overdue payment reminders"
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

            <div className="flex flex-wrap items-start gap-4">
              <AppLabledInput
                label="Days overdue to remind"
                type="text"
                className="w-72"
                value={draftDays}
                onChange={(e) => setDraftDays(e.target.value)}
                placeholder="7, 14, 30"
                disabled={saving}
              />
              <p className="max-w-md pt-1 text-xs text-slate-500 dark:text-slate-400">
                Comma-separated whole days past the due date (1–{settings?.maxDay ?? 365}, up to{' '}
                {settings?.maxStages ?? 6} days). Default is{' '}
                {(settings?.defaultScheduleDays ?? [7, 14, 30]).join(', ')}. An invoice sends the
                latest day it has reached that has not been reminded yet.
              </p>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Parsed days: {parsedDays.length > 0 ? parsedDays.join(', ') : '—'}
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!dirty || saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {saving ? 'Saving…' : 'Save settings'}
              </button>
              {dirty && settings ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraftEnabled(settings.isEnabled);
                    setDraftDays(formatScheduleDaysInput(settings.scheduleDays));
                  }}
                  disabled={saving}
                  className="text-xs text-slate-500 underline hover:text-slate-700 dark:text-slate-400"
                >
                  Discard changes
                </button>
              ) : null}
            </div>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 dark:border-slate-700">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Reminder history
          </h2>
          <span className="text-[11px] text-slate-400">Latest {reminders.length}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-2">Invoice</th>
                <th className="px-4 py-2">Customer</th>
                <th className="px-4 py-2">Recipient</th>
                <th className="px-4 py-2 text-right">Outstanding</th>
                <th className="px-4 py-2 text-right">Stage</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Sent</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {reminders.map((row) => (
                <tr
                  key={row.id}
                  className="border-t border-slate-100 dark:border-slate-700"
                >
                  <td className="px-4 py-2 font-medium text-slate-800 dark:text-slate-100">
                    {row.invoiceNumber}
                  </td>
                  <td className="px-4 py-2">{row.customerName}</td>
                  <td className="px-4 py-2">
                    <div>{row.recipientName || row.recipientEmail}</div>
                    {row.recipientName && (
                      <div className="text-[11px] text-slate-400">{row.recipientEmail}</div>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {formatCurrency(Number(row.amount), row.currency)}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {row.stageDays}d
                    <span className="block text-[11px] text-slate-400">
                      {row.daysOverdue}d overdue
                    </span>
                  </td>
                  <td className="px-4 py-2">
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
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-500 dark:text-slate-400">
                    {row.sentAt ? formatDateTime(row.sentAt) : formatDateOnly(row.createdAt)}
                  </td>
                </tr>
              ))}
              {reminders.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    {remindersLoading ? 'Loading history…' : 'No reminders sent yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default DunningPage;

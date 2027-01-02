import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import BankFeedService from '@/services/bankFeedService';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import type {
  BankFeedConnection,
  BankFeedConnectionStatus,
  BankFeedOverview,
  BankFeedOverviewBankAccount,
} from '@/types/bankFeed';

const STATUS_META: Record<BankFeedConnectionStatus, { label: string; classes: string }> = {
  active: {
    label: 'Connected',
    classes:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  },
  pending: {
    label: 'Pending consent',
    classes: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  },
  error: {
    label: 'Error',
    classes: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
  },
  disconnected: {
    label: 'Disconnected',
    classes: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  },
};

function formatDateTime(value: string | null): string {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function accountTitle(account: BankFeedOverviewBankAccount): string {
  const label = account.label?.trim();
  return label || `${account.bankName} account`;
}

export function BankFeedSettingsSection() {
  const currentBusiness = useBusinessStore((s) => s.currentBusiness);
  const businessId = currentBusiness?.id != null ? Number(currentBusiness.id) : null;
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [overview, setOverview] = useState<BankFeedOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyBankingId, setBusyBankingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (businessId == null) return;
    setLoading(true);
    try {
      setOverview(await BankFeedService.getOverview(businessId));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load live bank feed status');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const status = searchParams.get('bank_feed');
    if (!status) return;
    const imported = searchParams.get('imported');
    const message = searchParams.get('message');
    if (status === 'connected') {
      const count = imported != null ? Number(imported) : null;
      if (count != null && Number.isFinite(count) && count > 0) {
        toast.success(
          `Bank feed connected — imported ${count} new transaction${count === 1 ? '' : 's'}`,
        );
      } else {
        toast.success('Bank feed connected');
      }
    } else {
      toast.error(message || 'Bank feed connection failed');
    }
    navigate('/app/settings/banking', { replace: true });
  }, [searchParams, navigate]);

  const handleConnect = async (bankingDetailsId: number) => {
    if (businessId == null) return;
    setBusyBankingId(bankingDetailsId);
    try {
      const result = await BankFeedService.startConnect({ businessId, bankingDetailsId });
      toast.success('Redirecting to your bank to approve the connection…');
      window.location.assign(result.consentUrl);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not start bank feed connection');
      setBusyBankingId(null);
    }
  };

  const handleSync = async (connection: BankFeedConnection) => {
    if (businessId == null) return;
    setBusyBankingId(connection.bankingDetailsId);
    try {
      const result = await BankFeedService.sync(connection.id, businessId);
      toast.success(
        `Synced ${result.importedCount} new transaction${result.importedCount === 1 ? '' : 's'}` +
          (result.duplicateCount > 0
            ? ` (${result.duplicateCount} duplicate${result.duplicateCount === 1 ? '' : 's'} skipped)`
            : ''),
      );
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Bank feed sync failed');
      await load();
    } finally {
      setBusyBankingId(null);
    }
  };

  const handleDisconnect = async (connection: BankFeedConnection) => {
    if (businessId == null) return;
    if (
      !window.confirm(
        'Disconnect this live bank feed? Imported transactions stay in bank reconciliation; new transactions will stop syncing.',
      )
    ) {
      return;
    }
    setBusyBankingId(connection.bankingDetailsId);
    try {
      await BankFeedService.disconnect(connection.id, businessId);
      toast.success('Bank feed disconnected');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not disconnect bank feed');
    } finally {
      setBusyBankingId(null);
    }
  };

  if (businessId == null) return null;

  return (
    <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
          Live bank feeds
        </h2>
        {overview && (
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Provider: {overview.provider}
          </span>
        )}
      </div>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
        Connect a South African bank account through open banking to import new transactions
        automatically into bank reconciliation. CSV statement import stays available as a fallback.
      </p>

      {overview && !overview.configured && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          Live bank feeds are not configured on this environment. An administrator needs to set
          STITCH_CLIENT_ID, STITCH_CLIENT_SECRET and STITCH_REDIRECT_URI, or you can keep
          importing CSV statements under Accounting → Bank reconciliation.
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="font-medium underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !overview ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading live bank feed status…</p>
      ) : overview && overview.bankAccounts.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Add banking details above to connect a live bank feed.
        </p>
      ) : overview ? (
        <div className="space-y-3">
          {overview.bankAccounts.map((account) => {
            const connection = account.connection;
            const status = connection?.status;
            const meta = status ? STATUS_META[status] : null;
            const busy = busyBankingId === account.id;
            const isConnected = status === 'active';
            const canConnect = overview.configured && Boolean(account.mapping);
            return (
              <div
                key={account.id}
                className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {accountTitle(account)}
                      </p>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {account.bankName}
                      </span>
                      {meta ? (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${meta.classes}`}
                        >
                          {meta.label}
                        </span>
                      ) : (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                          Not connected
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {account.mapping
                        ? `Ledger account: ${account.mapping.ledgerAccountCode} ${account.mapping.ledgerAccountName}`
                        : 'Not mapped to a ledger bank account yet'}
                      {connection?.externalAccountName
                        ? ` · Bank account: ${connection.externalAccountName}`
                        : ''}
                    </p>
                    {connection && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Last synced: {formatDateTime(connection.lastSyncedAt)}
                      </p>
                    )}
                    {connection?.lastSyncError && (
                      <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                        {connection.lastSyncError}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isConnected && connection && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSync(connection)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700/50"
                      >
                        {busy ? 'Syncing…' : 'Sync now'}
                      </button>
                    )}
                    {!isConnected && (
                      <button
                        type="button"
                        disabled={busy || !canConnect}
                        title={
                          !overview.configured
                            ? 'Live bank feeds are not configured'
                            : !account.mapping
                              ? 'Map a ledger bank account in Bank reconciliation first'
                              : undefined
                        }
                        onClick={() => void handleConnect(account.id)}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {busy
                          ? 'Starting…'
                          : status === 'pending'
                            ? 'Restart consent'
                            : connection
                              ? 'Reconnect'
                              : 'Connect live feed'}
                      </button>
                    )}
                    {connection && status !== 'disconnected' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDisconnect(connection)}
                        className="rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                      >
                        Disconnect
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default BankFeedSettingsSection;

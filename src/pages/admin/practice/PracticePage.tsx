import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowRight, LuBuilding2, LuRefreshCw } from 'react-icons/lu';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import PracticeService from '@/services/practiceService';
import { teamService } from '@/services/teamService';
import type { PracticeClient } from '@/types/practice';
import { formatCurrency } from '@/utils/currency';

function healthChips(client: PracticeClient) {
  const h = client.health;
  const chips: Array<{ label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = [];
  chips.push({
    label: h.periodStatus === 'closed' ? 'Period closed' : 'Period open',
    tone: h.periodStatus === 'closed' ? 'good' : 'muted',
  });
  chips.push({
    label: `${h.unreconciledBankLines} bank line${h.unreconciledBankLines === 1 ? '' : 's'} unmatched`,
    tone: h.unreconciledBankLines > 0 ? 'warn' : 'good',
  });
  if (h.vatRegistered) {
    chips.push({
      label:
        h.vatPayable >= 0
          ? `VAT due ${formatCurrency(h.vatPayable)}`
          : `VAT refund ${formatCurrency(Math.abs(h.vatPayable))}`,
      tone: h.vatPayable > 0 ? 'warn' : 'good',
    });
  } else {
    chips.push({ label: 'Not VAT registered', tone: 'muted' });
  }
  chips.push({
    label: `Overdue AR ${formatCurrency(h.overdueReceivables)}`,
    tone: h.overdueReceivables > 0 ? 'warn' : 'good',
  });
  chips.push({
    label: `Overdue AP ${formatCurrency(h.overduePayables)}`,
    tone: h.overduePayables > 0 ? 'warn' : 'good',
  });
  chips.push({
    label: h.ledgerOutOfSync
      ? `Ledger out of sync${h.ledgerPendingCount ? ` (${h.ledgerPendingCount})` : ''}`
      : 'Ledger in sync',
    tone: h.ledgerOutOfSync ? 'bad' : 'good',
  });
  chips.push({
    label: `${h.pendingJournalReviews} journal${h.pendingJournalReviews === 1 ? '' : 's'} to review`,
    tone: h.pendingJournalReviews > 0 ? 'warn' : 'good',
  });
  chips.push({
    label: `Close checklist ${h.closeChecklistDone}/${h.closeChecklistTotal}`,
    tone: h.closeChecklistDone >= h.closeChecklistTotal ? 'good' : 'muted',
  });
  return chips;
}

const CHIP_CLASSES: Record<string, string> = {
  good: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  warn: 'bg-amber-50 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200',
  bad: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  muted: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
};

export function PracticePage() {
  const navigate = useNavigate();
  const businesses = useBusinessStore((s) => s.businesses);
  const setCurrentBusinessById = useBusinessStore((s) => s.setCurrentBusinessById);
  const [clients, setClients] = useState<PracticeClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteBusinessId, setInviteBusinessId] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setClients(await PracticeService.listClients());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load practice clients');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openClient = (client: PracticeClient) => {
    if (businesses.some((business) => business.id === client.businessId)) {
      setCurrentBusinessById(client.businessId);
    }
    navigate(`/app/practice/clients/${client.businessId}`);
  };

  const inviteOptions = clients.filter(
    (client) => client.role === 'owner' || client.role === 'admin',
  );

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const businessId = Number(inviteBusinessId);
    if (!businessId) {
      toast.error('Choose a client business');
      return;
    }
    if (!inviteEmail.trim()) {
      toast.error('Enter the email address to invite');
      return;
    }
    setInviting(true);
    try {
      const invite = await teamService.createInvite({
        business_id: businessId,
        email: inviteEmail.trim(),
        role_key: 'accountant',
      });
      const link = invite.token
        ? `${window.location.origin}/invite/${invite.token}`
        : null;
      setLastInviteLink(link);
      if (link) {
        try {
          await navigator.clipboard.writeText(link);
        } catch {
          // Clipboard may be unavailable; link stays visible below.
        }
      }
      toast.success('Accountant invitation created');
      setInviteEmail('');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create invitation');
    } finally {
      setInviting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
            Practice workspace
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Multi-client overview for accountants: switch between client businesses, monitor
            health signals, close the month and review journals.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700/50"
        >
          <LuRefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {inviteOptions.length > 0 && (
        <form
          onSubmit={(e) => void handleInvite(e)}
          className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Invite accountant to a client business
          </h2>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Sends a team invite with the read-only accountant role. Once accepted, the business
            appears in their practice client list and switcher.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
              Client business
              <select
                value={inviteBusinessId}
                onChange={(e) => setInviteBusinessId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">Choose client…</option>
                {inviteOptions.map((client) => (
                  <option key={client.businessId} value={client.businessId}>
                    {client.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-slate-600 dark:text-slate-300">
              Accountant email
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="accountant@firm.co.za"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={inviting}
                className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {inviting ? 'Inviting…' : 'Create accountant invite'}
              </button>
            </div>
          </div>
          {lastInviteLink && (
            <p className="mt-3 break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
              Invite link (copied when clipboard allowed): {lastInviteLink}
            </p>
          )}
        </form>
      )}

      {loading && clients.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          Loading client businesses…
        </div>
      ) : clients.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
          No client businesses yet. Ask a client to invite you as their accountant, or accept a
          team invite.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {clients.map((client) => (
            <div
              key={client.businessId}
              className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-indigo-100 p-2 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300">
                    <LuBuilding2 size={16} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {client.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Role: {client.role} · #{client.businessId}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openClient(client)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Open workspace
                  <LuArrowRight size={13} />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {healthChips(client).map((chip) => (
                  <span
                    key={chip.label}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${CHIP_CLASSES[chip.tone]}`}
                  >
                    {chip.label}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default PracticePage;

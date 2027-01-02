import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { LuCopy, LuExternalLink, LuRefreshCw, LuTicket } from 'react-icons/lu';
import PromoCodeAdminService, {
  type AdminBusiness,
  type AdminPromoCode,
} from '@/services/promoCodeAdminService';

const INPUT_CLS =
  'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  redeemed: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  revoked: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  expired: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
};

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const raw = value.includes('T') ? value : value.replace(' ', 'T');
  const ms = Date.parse(/[zZ]$|[+-]\d{2}:?\d{2}$/.test(raw) ? raw : `${raw}Z`);
  if (!Number.isFinite(ms)) return value;
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

async function copyText(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  } catch {
    toast.error('Could not copy — select and copy it manually');
  }
}

export function PromoCodesPage() {
  const [codes, setCodes] = useState<AdminPromoCode[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'redeemed' | 'revoked'>('all');
  const [query, setQuery] = useState('');

  const [leadName, setLeadName] = useState('');
  const [campaign, setCampaign] = useState('local_outreach_2027_01');
  const [source, setSource] = useState('dm');

  const [businessQuery, setBusinessQuery] = useState('');
  const [businessResults, setBusinessResults] = useState<AdminBusiness[]>([]);
  const [businessSearching, setBusinessSearching] = useState(false);
  const [selectedBusiness, setSelectedBusiness] = useState<AdminBusiness | null>(null);
  const [tier, setTier] = useState<'bronze' | 'silver' | 'gold'>('silver');
  const [durationDays, setDurationDays] = useState(35);
  const [notes, setNotes] = useState('');
  const [deadline, setDeadline] = useState('');
  const [creating, setCreating] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<AdminPromoCode | null>(null);

  const loadCodes = useCallback(async () => {
    setLoading(true);
    try {
      const result = await PromoCodeAdminService.list({
        status: filter === 'all' ? undefined : filter,
        query: query.trim() || undefined,
      });
      setCodes(result.rows);
      setTotal(result.total);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load promo codes');
    } finally {
      setLoading(false);
    }
  }, [filter, query]);

  useEffect(() => {
    void loadCodes();
  }, [loadCodes]);

  useEffect(() => {
    const trimmed = businessQuery.trim();
    if (selectedBusiness) return;
    if (trimmed.length < 2) {
      setBusinessResults([]);
      return;
    }
    const timer = window.setTimeout(() => {
      setBusinessSearching(true);
      PromoCodeAdminService.searchBusinesses(trimmed)
        .then((rows) => setBusinessResults(rows))
        .catch(() => setBusinessResults([]))
        .finally(() => setBusinessSearching(false));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [businessQuery, selectedBusiness]);

  const welcomeUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://foro.co.za';
    const params = new URLSearchParams();
    if (leadName.trim()) params.set('name', leadName.trim());
    if (source.trim()) params.set('utm_source', source.trim());
    params.set('utm_medium', 'dm');
    if (campaign.trim()) params.set('utm_campaign', campaign.trim());
    return `${origin}/welcome?${params.toString()}`;
  }, [leadName, campaign, source]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBusiness) {
      toast.error('Find and select the lead’s business first (they need an account before you issue a code).');
      return;
    }
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 365) {
      toast.error('Days must be a whole number between 1 and 365');
      return;
    }
    setCreating(true);
    try {
      const created = await PromoCodeAdminService.create({
        businessId: selectedBusiness.id,
        tier,
        durationDays,
        notes: notes.trim() || undefined,
        redemptionDeadline: deadline || undefined,
      });
      setGeneratedCode(created);
      toast.success(`Code ${created.code} generated for ${selectedBusiness.name}`);
      setNotes('');
      setDeadline('');
      setSelectedBusiness(null);
      setBusinessQuery('');
      setBusinessResults([]);
      await loadCodes();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate code');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (row: AdminPromoCode) => {
    const isActiveTrial = row.status === 'redeemed' && row.redemptionStatus === 'active';
    const message = isActiveTrial
      ? `Revoke ${row.code} and end ${row.businessName ?? 'this business'}'s trial now? They will move to ${row.fallbackTier ?? 'bronze'}.`
      : `Revoke ${row.code}? It can no longer be redeemed.`;
    if (!confirm(message)) return;
    try {
      await PromoCodeAdminService.revoke(row.id);
      toast.success('Promo code revoked');
      await loadCodes();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to revoke code');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Promo codes & campaign links</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Lead creates a Free account → find their business here → generate a Silver trial code → send it to them. They enter the code on the Billing page.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Welcome link generator */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
            <LuExternalLink className="h-4 w-4" />
            Campaign welcome link
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            When a lead says they want the link, put their name here and send them this personalised welcome page.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="lead-name" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Lead’s name
              </label>
              <input
                id="lead-name"
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                placeholder="e.g. Thabo"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label htmlFor="lead-source" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Source
              </label>
              <select
                id="lead-source"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className={INPUT_CLS}
              >
                <option value="dm">Instagram / Facebook DM</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
                <option value="linkedin">LinkedIn</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lead-campaign" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Campaign tag
              </label>
              <input
                id="lead-campaign"
                value={campaign}
                onChange={(e) => setCampaign(e.target.value)}
                placeholder="local_outreach_2027_01"
                className={INPUT_CLS}
              />
            </div>
          </div>
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/40">
            <p className="break-all text-xs text-slate-700 dark:text-slate-200">{welcomeUrl}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyText(welcomeUrl, 'Welcome link')}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <LuCopy className="h-3.5 w-3.5" />
                Copy welcome link
              </button>
              <a
                href={welcomeUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 no-underline hover:bg-white dark:border-slate-600 dark:text-slate-300"
              >
                Preview
              </a>
            </div>
          </div>
        </div>

        {/* Code generator */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-100">
            <LuTicket className="h-4 w-4" />
            Generate Silver trial code
          </h2>
          <form onSubmit={(e) => void handleCreate(e)} className="mt-4 space-y-3">
            <div>
              <label htmlFor="business-search" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Find the lead’s business
              </label>
              {selectedBusiness ? (
                <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm dark:border-indigo-900 dark:bg-indigo-950/40">
                  <span className="font-medium text-indigo-900 dark:text-indigo-100">
                    {selectedBusiness.name}
                    <span className="ml-2 text-xs font-normal text-indigo-700 dark:text-indigo-300">
                      #{selectedBusiness.id}
                      {selectedBusiness.email ? ` · ${selectedBusiness.email}` : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedBusiness(null)}
                    className="text-xs font-medium text-indigo-700 underline dark:text-indigo-300"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <input
                    id="business-search"
                    value={businessQuery}
                    onChange={(e) => setBusinessQuery(e.target.value)}
                    placeholder="Search business name or email…"
                    className={INPUT_CLS}
                  />
                  {businessSearching && (
                    <p className="mt-1 text-xs text-slate-400">Searching…</p>
                  )}
                  {!businessSearching && businessResults.length > 0 && (
                    <div className="mt-1 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                      {businessResults.map((business) => (
                        <button
                          key={business.id}
                          type="button"
                          onClick={() => {
                            setSelectedBusiness(business);
                            setBusinessQuery(business.name);
                            setBusinessResults([]);
                          }}
                          className="block w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <span className="font-medium">{business.name}</span>
                          <span className="ml-2 text-slate-400">
                            #{business.id}
                            {business.email ? ` · ${business.email}` : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {!businessSearching && businessQuery.trim().length >= 2 && businessResults.length === 0 && (
                    <p className="mt-1 text-xs text-slate-400">
                      No matching owner businesses. The lead must finish creating their account first.
                    </p>
                  )}
                </>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="promo-tier" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Plan tier
                </label>
                <select
                  id="promo-tier"
                  value={tier}
                  onChange={(e) => setTier(e.target.value as 'bronze' | 'silver' | 'gold')}
                  className={INPUT_CLS}
                >
                  <option value="silver">Silver</option>
                  <option value="bronze">Bronze</option>
                  <option value="gold">Gold</option>
                </select>
              </div>
              <div>
                <label htmlFor="promo-days" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Days
                </label>
                <input
                  id="promo-days"
                  type="number"
                  min={1}
                  max={365}
                  step={1}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="promo-deadline" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Redeem by (optional)
                </label>
                <input
                  id="promo-deadline"
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label htmlFor="promo-notes" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Notes (optional)
                </label>
                <input
                  id="promo-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Kempton Park plumber, IG lead"
                  className={INPUT_CLS}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {creating ? 'Generating…' : 'Generate code'}
            </button>
          </form>
          {generatedCode && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
              <p className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
                Code ready for {generatedCode.businessName ?? `business #${generatedCode.businessId}`} — valid for {generatedCode.durationDays} days of {generatedCode.tier}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code className="rounded bg-white px-2 py-1 text-sm font-semibold tracking-wider text-emerald-900 dark:bg-slate-900 dark:text-emerald-200">
                  {generatedCode.code}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText(generatedCode.code, 'Promo code')}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-600"
                >
                  <LuCopy className="h-3.5 w-3.5" />
                  Copy code
                </button>
              </div>
              <p className="mt-2 text-xs text-emerald-800 dark:text-emerald-200">
                Send it with: “Create your free Foro account, then go to Billing → Have a promo code? and enter this code to unlock Silver for {generatedCode.durationDays} days.”
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Codes table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Issued codes <span className="ml-1 text-xs font-normal text-slate-400">({total})</span>
          </h2>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search code, business, note…"
              className="rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as typeof filter)}
              className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">All statuses</option>
              <option value="active">Unused</option>
              <option value="redeemed">Redeemed</option>
              <option value="revoked">Revoked</option>
            </select>
            <button
              type="button"
              onClick={() => void loadCodes()}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-600 dark:text-slate-300"
            >
              <LuRefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>
        {loading ? (
          <p className="text-sm text-slate-500">Loading promo codes…</p>
        ) : codes.length === 0 ? (
          <p className="text-sm text-slate-500">No promo codes yet. Generate the first one above.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Business</th>
                  <th className="py-2 pr-3">Trial</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Trial ends</th>
                  <th className="py-2 pr-3">Created</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((row) => (
                  <tr key={row.id} className="border-b border-slate-50 last:border-0 dark:border-slate-700/50">
                    <td className="py-2 pr-3 font-mono font-semibold text-slate-800 dark:text-slate-100">{row.code}</td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      {row.businessName ?? '—'}
                      {row.businessId != null && <span className="ml-1 text-slate-400">#{row.businessId}</span>}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                      {row.tier} · {row.durationDays}d
                    </td>
                    <td className="py-2 pr-3">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_BADGE[row.status] ?? STATUS_BADGE.expired}`}>
                        {row.status}
                      </span>
                      {row.redemptionStatus && row.status === 'redeemed' && (
                        <span className="ml-1 text-[11px] text-slate-400">({row.redemptionStatus})</span>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{formatDate(row.trialEndsAt)}</td>
                    <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">{formatDate(row.createdAt)}</td>
                    <td className="py-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void copyText(row.code, 'Promo code')}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-700"
                          title="Copy code"
                        >
                          <LuCopy className="h-3.5 w-3.5" />
                        </button>
                        {row.status !== 'revoked' && (
                          <button
                            type="button"
                            onClick={() => void handleRevoke(row)}
                            className="rounded px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default PromoCodesPage;

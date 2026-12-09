import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import {
  LuCheck,
  LuCopy,
  LuKeyRound,
  LuPencil,
  LuPlus,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from 'react-icons/lu';
import { mcpTokenService } from '@/services/mcpTokenService';
import type {
  McpBusinessOption,
  McpToken,
  McpTokenConfig,
  McpTokenWithSecret,
} from '@/types/mcpToken';

interface FormState {
  name: string;
  businessIds: number[];
  expiresAt: string;
}

const EMPTY_FORM: FormState = { name: '', businessIds: [], expiresAt: '' };

function formatDate(value: string | null): string {
  if (!value) return '—';
  const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function toDateInputValue(value: string | null): string {
  if (!value) return '';
  const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function isExpired(value: string | null): boolean {
  if (!value) return false;
  const normalized = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  return !Number.isNaN(date.getTime()) && date.getTime() < Date.now();
}

function expiryFromDateInput(value: string): string | null {
  if (!value) return null;
  // End of the selected day, UTC — avoids a token expiring at the start of the
  // day the user picked.
  return new Date(`${value}T23:59:59.000Z`).toISOString();
}

async function copyText(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  } catch {
    toast.error('Could not copy — please select and copy manually');
  }
}

function TokenRevealModal({
  token,
  endpoint,
  onClose,
}: {
  token: McpTokenWithSecret;
  endpoint: string;
  onClose: () => void;
}) {
  const configSnippet = JSON.stringify(
    {
      mcpServers: {
        foro: {
          type: 'http',
          url: endpoint,
          headers: { Authorization: `Bearer ${token.token}` },
        },
      },
    },
    null,
    2,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Your MCP token is ready
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Copy it now — for security, you will not be able to see it again.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
            aria-label="Close"
          >
            <LuX className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Token
          </label>
          <div className="mt-1 flex items-center gap-2">
            <code className="flex-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200">
              {token.token}
            </code>
            <button
              type="button"
              onClick={() => void copyText(token.token, 'Token')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              <LuCopy className="h-4 w-4" /> Copy
            </button>
          </div>
        </div>

        <div className="mt-5">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Client configuration
          </label>
          <pre className="mt-1 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200">
            {configSnippet}
          </pre>
          <button
            type="button"
            onClick={() => void copyText(configSnippet, 'Configuration')}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <LuCopy className="h-4 w-4" /> Copy configuration
          </button>
        </div>

        <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
          In Claude, Cursor, or another MCP client, add this as a remote HTTP MCP server and use the
          Authorization header above.
        </p>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-300"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConnectionsSettingsTab() {
  const [config, setConfig] = useState<McpTokenConfig | null>(null);
  const [businesses, setBusinesses] = useState<McpBusinessOption[]>([]);
  const [tokens, setTokens] = useState<McpToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<McpToken | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [revealed, setRevealed] = useState<McpTokenWithSecret | null>(null);

  const endpoint = config?.endpoint ?? '';
  const canManage = config?.canManage ?? false;
  const activeTokenCount = tokens.filter((token) => !isExpired(token.expiresAt)).length;

  async function refresh() {
    const [nextConfig, nextBusinesses, nextTokens] = await Promise.all([
      mcpTokenService.getConfig(),
      mcpTokenService.listBusinesses(),
      mcpTokenService.listTokens(),
    ]);
    setConfig(nextConfig);
    setBusinesses(nextBusinesses);
    setTokens(nextTokens);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [nextConfig, nextBusinesses, nextTokens] = await Promise.all([
          mcpTokenService.getConfig(),
          mcpTokenService.listBusinesses(),
          mcpTokenService.listTokens(),
        ]);
        if (cancelled) return;
        setConfig(nextConfig);
        setBusinesses(nextBusinesses);
        setTokens(nextTokens);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load MCP connections');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      businessIds: businesses.length === 1 ? [businesses[0].id] : [],
    });
    setFormOpen(true);
  }

  function openEdit(token: McpToken) {
    const accessibleIds = new Set(businesses.map((business) => business.id));
    setEditing(token);
    setForm({
      name: token.name,
      businessIds: token.businesses
        .map((business) => business.id)
        .filter((id) => accessibleIds.has(id)),
      expiresAt: toDateInputValue(token.expiresAt),
    });
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
  }

  function toggleBusiness(id: number) {
    setForm((current) => ({
      ...current,
      businessIds: current.businessIds.includes(id)
        ? current.businessIds.filter((businessId) => businessId !== id)
        : [...current.businessIds, id],
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      toast.error('Give the token a name');
      return;
    }
    if (form.businessIds.length === 0) {
      toast.error('Select at least one business');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await mcpTokenService.update(editing.id, {
          name,
          businessIds: form.businessIds,
          expiresAt: expiryFromDateInput(form.expiresAt),
        });
        toast.success('MCP token updated');
        await refresh();
        setFormOpen(false);
        setEditing(null);
        setForm(EMPTY_FORM);
      } else {
        const created = await mcpTokenService.create({
          name,
          businessIds: form.businessIds,
          expiresAt: expiryFromDateInput(form.expiresAt),
        });
        setTokens((current) => [created, ...current]);
        setFormOpen(false);
        setEditing(null);
        setForm(EMPTY_FORM);
        setRevealed(created);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save the MCP token');
    } finally {
      setSaving(false);
    }
  }

  async function handleRevoke(token: McpToken) {
    if (!window.confirm(`Revoke “${token.name}”? Any client using it will stop working immediately.`)) {
      return;
    }
    try {
      await mcpTokenService.revoke(token.id);
      setTokens((current) => current.filter((item) => item.id !== token.id));
      toast.success('MCP token revoked');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not revoke the token');
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-800">
        <p className="text-sm text-slate-600 dark:text-slate-400">Loading connections…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 dark:border-red-900 dark:bg-red-950/40">
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Connections</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Connect Foro to the tools you already use. MCP lets assistants such as Claude and Cursor
          read and update your business data.
        </p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
              <LuKeyRound className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                MCP (Model Context Protocol)
              </h3>
              <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                Create a token for Claude, Cursor, or any MCP-compatible client. Each token can only
                access the businesses you choose, and never more than your own role allows.
              </p>
            </div>
          </div>
          {canManage && businesses.length > 0 ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
            >
              <LuPlus className="h-4 w-4" /> Create MCP token
            </button>
          ) : null}
        </div>

        <div className="mt-4">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            MCP endpoint
          </label>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <code className="flex-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200">
              {endpoint}
            </code>
            <button
              type="button"
              onClick={() => void copyText(endpoint, 'Endpoint URL')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <LuCopy className="h-4 w-4" /> Copy
            </button>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Use this URL in your MCP client, with <code>Authorization: Bearer &lt;token&gt;</code>.
          </p>
        </div>

        {!canManage ? (
          <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            Only owners and admins can create MCP tokens. Ask a business owner or admin if you need
            one.
          </div>
        ) : null}

        {canManage && businesses.length === 0 ? (
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
            You are not an owner or admin on any business yet, so there is nothing to connect.
          </div>
        ) : null}

        <div className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Your tokens
            </h4>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {activeTokenCount} active
              {activeTokenCount !== tokens.length ? ` · ${tokens.length - activeTokenCount} expired` : ''}
            </span>
          </div>

          {tokens.length === 0 ? (
            <div className="mt-3 rounded-lg border border-dashed border-slate-300 p-6 text-center dark:border-slate-600">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No MCP tokens yet. Create one to connect Claude or another MCP client.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-3">
              {tokens.map((token) => {
                const missingAccess = token.businesses.some(
                  (business) => business.roleKey === 'none',
                );
                return (
                  <li
                    key={token.id}
                    className="rounded-lg border border-slate-200 p-4 dark:border-slate-700"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {token.name}
                          </span>
                          {isExpired(token.expiresAt) ? (
                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
                              Expired
                            </span>
                          ) : null}
                          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                            {token.tokenPrefix}…
                          </code>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {token.businesses.map((business) => (
                            <span
                              key={business.id}
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                                business.roleKey === 'none'
                                  ? 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300'
                              }`}
                            >
                              {business.roleKey === 'none' ? (
                                <LuTriangleAlert className="h-3 w-3" />
                              ) : (
                                <LuCheck className="h-3 w-3" />
                              )}
                              {business.name}
                              <span className="opacity-70">· {business.roleKey}</span>
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(token)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          <LuPencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRevoke(token)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40"
                        >
                          <LuTrash2 className="h-3.5 w-3.5" /> Revoke
                        </button>
                      </div>
                    </div>

                    <dl className="mt-3 grid grid-cols-1 gap-2 text-xs text-slate-500 dark:text-slate-400 sm:grid-cols-3">
                      <div>
                        <dt className="font-medium text-slate-600 dark:text-slate-300">Created</dt>
                        <dd>{formatDate(token.createdAt)}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-slate-600 dark:text-slate-300">
                          Last used
                        </dt>
                        <dd>{formatDate(token.lastUsedAt)}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-slate-600 dark:text-slate-300">Expires</dt>
                        <dd className={isExpired(token.expiresAt) ? 'text-red-600 dark:text-red-400' : undefined}>
                          {token.expiresAt ? formatDate(token.expiresAt) : 'Never'}
                        </dd>
                      </div>
                    </dl>

                    {missingAccess ? (
                      <p className="mt-2 text-xs text-red-600 dark:text-red-400">
                        One or more selected businesses are no longer accessible to you. Edit the
                        token to restore access or remove them.
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {formOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {editing ? 'Edit MCP token' : 'Create MCP token'}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  Choose which businesses this token can access.
                </p>
              </div>
              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700"
                aria-label="Close"
              >
                <LuX className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="mcp-token-name"
                  className="text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Name
                </label>
                <input
                  id="mcp-token-name"
                  type="text"
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, name: event.target.value }))
                  }
                  placeholder="e.g. Claude desktop"
                  maxLength={100}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                  autoFocus
                />
              </div>

              <div>
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Businesses
                </span>
                <div className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-200 p-2 dark:border-slate-600">
                  {businesses.map((business) => (
                    <label
                      key={business.id}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={form.businessIds.includes(business.id)}
                        onChange={() => toggleBusiness(business.id)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <span className="flex-1">{business.name}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {business.roleKey}
                      </span>
                    </label>
                  ))}
                </div>
                {form.businessIds.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    Select at least one business.
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="mcp-token-expiry"
                  className="text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Expires <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <input
                  id="mcp-token-expiry"
                  type="date"
                  value={form.expiresAt}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, expiresAt: event.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-600 dark:bg-slate-900"
                />
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Leave empty for a token that does not expire. You can revoke it at any time.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Create token'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {revealed ? (
        <TokenRevealModal
          token={revealed}
          endpoint={endpoint}
          onClose={() => setRevealed(null)}
        />
      ) : null}
    </div>
  );
}

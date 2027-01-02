import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import LedgerService from '@/services/ledgerService';
import type { LedgerAccount, LedgerAccountType } from '@/types/ledger';

const TYPE_OPTIONS: { value: LedgerAccountType; label: string }[] = [
  { value: 'asset', label: 'Asset' },
  { value: 'liability', label: 'Liability' },
  { value: 'equity', label: 'Equity' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
];

export function ChartOfAccountsSection({
  businessId,
  canWrite,
}: {
  businessId: number;
  canWrite: boolean;
}) {
  const [accounts, setAccounts] = useState<LedgerAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<LedgerAccountType>('expense');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAccounts(await LedgerService.listAccounts(businessId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load accounts');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      toast.error('Code and name are required');
      return;
    }
    setSaving(true);
    try {
      await LedgerService.createAccount({
        businessId,
        code: code.trim(),
        name: name.trim(),
        type,
        description: description.trim() || null,
      });
      toast.success('Account added');
      setCode('');
      setName('');
      setDescription('');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add account');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (account: LedgerAccount) => {
    setBusyId(account.id);
    try {
      await LedgerService.updateAccount(account.id, { isActive: !account.isActive });
      toast.success(account.isActive ? 'Account deactivated' : 'Account reactivated');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update account');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {canWrite && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Add account
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <AppInputLabeled
              label="Code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. 6100"
              required
            />
            <AppInputLabeled
              label="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rent"
              required
            />
            <AppLabeledSelectInput
              label="Type"
              value={type}
              options={TYPE_OPTIONS}
              onChange={(e) => setType(e.target.value as LedgerAccountType)}
            />
            <AppInputLabeled
              label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="mt-3 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? 'Adding…' : 'Add account'}
          </button>
        </form>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-2">Code</th>
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Description</th>
                <th className="px-4 py-2">Status</th>
                {canWrite && <th className="px-4 py-2" />}
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {accounts.map((account) => (
                <tr key={account.id} className="border-t border-slate-100 dark:border-slate-700">
                  <td className="px-4 py-1.5 font-mono text-xs">{account.code}</td>
                  <td className="px-4 py-1.5 font-medium text-slate-800 dark:text-slate-100">
                    {account.name}
                    {account.isSystem && (
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-500 dark:bg-slate-700">
                        system
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-1.5 capitalize">{account.type}</td>
                  <td className="px-4 py-1.5 text-xs text-slate-500">{account.description || '—'}</td>
                  <td className="px-4 py-1.5">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                        account.isActive
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {account.isActive ? 'active' : 'inactive'}
                    </span>
                  </td>
                  {canWrite && (
                    <td className="px-4 py-1.5 text-right">
                      {!account.isSystem && (
                        <button
                          type="button"
                          disabled={busyId === account.id}
                          onClick={() => void toggleActive(account)}
                          className="text-xs font-medium text-indigo-600 hover:underline disabled:opacity-50 dark:text-indigo-400"
                        >
                          {account.isActive ? 'Deactivate' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
              {accounts.length === 0 && (
                <tr>
                  <td colSpan={canWrite ? 6 : 5} className="px-4 py-8 text-center text-slate-400">
                    {loading ? 'Loading accounts…' : 'No accounts yet.'}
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

export default ChartOfAccountsSection;

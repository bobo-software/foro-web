import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuPlus, LuTrash2, LuWarehouse } from 'react-icons/lu';
import WarehouseService from '@/services/warehouseService';
import { useSubscriptionLimits } from '@/hooks/useSubscriptionLimits';
import type { Warehouse } from '@/types/warehouse';

interface WarehouseManagerProps {
  businessId: number;
  warehouses: Warehouse[];
  selectedWarehouseId: number | null;
  onSelect: (warehouseId: number | null) => void;
  onChanged: () => Promise<void> | void;
}

const INPUT_CLS =
  'mt-1 block w-full rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 dark:bg-slate-800 shadow-sm focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none';

export function WarehouseManager({
  businessId,
  warehouses,
  selectedWarehouseId,
  onSelect,
  onChanged,
}: WarehouseManagerProps) {
  const { tier } = useSubscriptionLimits();
  const isPaid = tier !== 'free';
  const [showAdd, setShowAdd] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = warehouses.find((w) => w.id === selectedWarehouseId) ?? null;

  const openAdd = () => {
    setError(null);
    if (!isPaid) {
      setShowUpgrade(true);
      toast.error('Multiple warehouses are available on Bronze and above.');
      return;
    }
    setShowUpgrade(false);
    setShowAdd((open) => !open);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Warehouse name is required.');
      return;
    }
    setSaving(true);
    try {
      const created = await WarehouseService.create({
        business_id: businessId,
        name: name.trim(),
        code: code.trim() || undefined,
        address: address.trim() || undefined,
      });
      await onChanged();
      onSelect(created.id);
      setName('');
      setCode('');
      setAddress('');
      setShowAdd(false);
      toast.success(`Warehouse "${created.name}" added`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to add warehouse';
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selected || selected.is_default) return;
    if (!confirm(`Delete warehouse "${selected.name}"? This only works when it holds no stock.`)) {
      return;
    }
    setError(null);
    try {
      await WarehouseService.remove(selected.id, businessId);
      await onChanged();
      onSelect(null);
      toast.success(`Warehouse "${selected.name}" deleted`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to delete warehouse';
      setError(message);
      toast.error(message);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <LuWarehouse className="h-4 w-4" />
          Warehouse
        </span>
        <select
          aria-label="Warehouse"
          value={selectedWarehouseId ?? ''}
          onChange={(e) => onSelect(e.target.value ? Number(e.target.value) : null)}
          className="rounded-md border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-slate-800 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All warehouses (total)</option>
          {warehouses.map((warehouse) => (
            <option key={warehouse.id} value={warehouse.id}>
              {warehouse.name}
              {warehouse.is_default ? ' (default)' : ''}
              {!warehouse.is_active ? ' — inactive' : ''}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-600 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
        >
          <LuPlus className="h-3.5 w-3.5" />
          Add warehouse
        </button>
        {selected && !selected.is_default && (
          <button
            type="button"
            onClick={() => void handleDelete()}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
            title="Delete this empty warehouse"
          >
            <LuTrash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        )}
        {!isPaid && (
          <span className="rounded-full bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
            Free plan: 1 warehouse
          </span>
        )}
      </div>

      {showUpgrade && (
        <div className="rounded-md border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/40 p-3 text-xs text-indigo-900 dark:text-indigo-100">
          <p className="font-medium">Multiple warehouses are available from Bronze.</p>
          <p className="mt-1 text-indigo-800 dark:text-indigo-200">
            Free accounts get one default warehouse. Upgrade to Bronze or higher to add more warehouses and track stock per location.
          </p>
          <Link
            to="/app/billing"
            className="mt-2 inline-flex rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white no-underline hover:bg-indigo-500"
          >
            View plans
          </Link>
        </div>
      )}

      {showAdd && isPaid && (
        <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 gap-2 sm:grid-cols-4 items-end border-t border-slate-100 dark:border-slate-700 pt-2">
          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400" htmlFor="warehouse-name">
              Name
            </label>
            <input
              id="warehouse-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Cape Town branch"
              className={INPUT_CLS}
              required
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400" htmlFor="warehouse-code">
              Code (optional)
            </label>
            <input
              id="warehouse-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. CPT"
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-500 dark:text-slate-400" htmlFor="warehouse-address">
              Address (optional)
            </label>
            <input
              id="warehouse-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={INPUT_CLS}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save warehouse'}
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-md border border-slate-200 dark:border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default WarehouseManager;

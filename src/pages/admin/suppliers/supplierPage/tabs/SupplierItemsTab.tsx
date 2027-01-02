import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { LuPencil, LuTrash2 } from 'react-icons/lu';
import { AppDataTable, type AppDataTableColumn } from '@/components/elements/AppDataTable';
import {
  TableCount,
  TableCreateButton,
  TableSearchInput,
  TableToolbarEnd,
  TableToolbarStart,
  matchesSearch,
} from '@/components/elements/AppTableToolbar';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import AppLabeledCheckbox from '@/components/forms/AppLabeledCheckbox';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import SupplierItemService from '@/services/supplierItemService';
import { formatCurrency } from '@/utils/currency';
import { formatCalendarDate, RECURRENCE_INTERVAL_OPTIONS, suggestNextExpectedPaymentDate } from '@/utils/recurrence';
import { localDateISO } from '@/utils/localDateISO';
import type { CreateSupplierItemDto, SupplierItem, SupplierRecurrenceInterval } from '@/types/supplier';
import type { SupplierTabProps } from './types';

interface ItemDraft {
  sku: string;
  name: string;
  description: string;
  cost_price: number;
  currency: string;
  moq?: number;
  lead_time_days?: number;
  unit_type: 'qty' | 'hrs';
  is_subscription: boolean;
  recurrence_interval: SupplierRecurrenceInterval | null;
  next_expected_payment_date: string;
}

const blankDraft: ItemDraft = {
  sku: '',
  name: '',
  description: '',
  cost_price: 0,
  currency: 'ZAR',
  moq: undefined,
  lead_time_days: undefined,
  unit_type: 'qty',
  is_subscription: false,
  recurrence_interval: null,
  next_expected_payment_date: '',
};

const REPEAT_OPTIONS = [
  { value: '', label: 'Choose recurrence…' },
  ...RECURRENCE_INTERVAL_OPTIONS,
];

export function SupplierItemsTab({ supplier, items, loading, onItemsChange }: SupplierTabProps) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<ItemDraft>(blankDraft);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const today = localDateISO();

  const filtered = useMemo(
    () =>
      items.filter((item) =>
        matchesSearch(search, [item.sku, item.name, item.description, item.is_subscription ? 'subscription' : '']),
      ),
    [items, search],
  );

  const update = <K extends keyof ItemDraft>(key: K, value: ItemDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const resetForm = () => {
    setDraft(blankDraft);
    setEditingId(null);
    setAdding(false);
  };

  const startAdd = () => {
    setDraft(blankDraft);
    setEditingId(null);
    setAdding(true);
  };

  const startEdit = (item: SupplierItem) => {
    setEditingId(item.id ?? null);
    setDraft({
      sku: item.sku ?? '',
      name: item.name,
      description: item.description ?? '',
      cost_price: item.cost_price,
      currency: item.currency ?? 'ZAR',
      moq: item.moq,
      lead_time_days: item.lead_time_days,
      unit_type: item.unit_type ?? 'qty',
      is_subscription: Boolean(item.is_subscription),
      recurrence_interval: item.recurrence_interval ?? null,
      next_expected_payment_date: item.next_expected_payment_date ?? '',
    });
    setAdding(true);
  };

  const handleSubscriptionToggle = (checked: boolean) => {
    if (!checked) {
      setDraft((prev) => ({
        ...prev,
        is_subscription: false,
        recurrence_interval: null,
        next_expected_payment_date: '',
      }));
      return;
    }
    setDraft((prev) => {
      const interval = prev.recurrence_interval ?? 'monthly';
      return {
        ...prev,
        is_subscription: true,
        recurrence_interval: interval,
        next_expected_payment_date:
          prev.next_expected_payment_date || suggestNextExpectedPaymentDate(today, interval),
      };
    });
  };

  const handleIntervalChange = (value: string) => {
    if (value === '') {
      update('recurrence_interval', null);
      return;
    }
    if (value !== 'weekly' && value !== 'monthly' && value !== 'yearly') return;
    setDraft((prev) => {
      const previousSuggested =
        prev.recurrence_interval && prev.next_expected_payment_date
          ? suggestNextExpectedPaymentDate(today, prev.recurrence_interval)
          : '';
      const shouldResuggest =
        !prev.next_expected_payment_date || prev.next_expected_payment_date === previousSuggested;
      return {
        ...prev,
        recurrence_interval: value,
        next_expected_payment_date: shouldResuggest
          ? suggestNextExpectedPaymentDate(today, value)
          : prev.next_expected_payment_date,
      };
    });
  };

  const handleSave = async () => {
    if (!draft.name.trim()) {
      toast.error('Item name is required');
      return;
    }
    if (draft.is_subscription) {
      if (!draft.recurrence_interval) {
        toast.error('Choose how often the subscription repeats');
        return;
      }
      if (!draft.next_expected_payment_date) {
        toast.error('Set the next expected payment date');
        return;
      }
    }
    if (!supplier.id) return;
    setSaving(true);
    try {
      const payload: CreateSupplierItemDto = {
        supplier_id: supplier.id,
        sku: draft.sku.trim() || undefined,
        name: draft.name.trim(),
        description: draft.description.trim() || undefined,
        cost_price: draft.cost_price,
        currency: draft.currency || 'ZAR',
        moq: draft.moq,
        lead_time_days: draft.lead_time_days,
        unit_type: draft.unit_type,
        is_subscription: draft.is_subscription,
        recurrence_interval: draft.is_subscription ? draft.recurrence_interval : null,
        next_expected_payment_date: draft.is_subscription
          ? draft.next_expected_payment_date || null
          : null,
      };
      if (editingId != null) {
        await SupplierItemService.update(editingId, payload);
        toast.success('Item updated');
      } else {
        await SupplierItemService.create(payload);
        toast.success('Item added');
      }
      resetForm();
      onItemsChange?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save item');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      await SupplierItemService.delete(id);
      toast.success('Item removed');
      if (editingId === id) resetForm();
      onItemsChange?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove item');
    } finally {
      setDeletingId(null);
    }
  };

  const columns: AppDataTableColumn<SupplierItem>[] = [
    {
      id: 'sku',
      header: 'SKU',
      cellClassName: 'font-mono text-slate-500 dark:text-slate-400',
      render: (item) => item.sku || '—',
    },
    {
      id: 'name',
      header: 'Name',
      cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
      render: (item) => item.name,
    },
    {
      id: 'cost_price',
      header: 'Cost price',
      align: 'right',
      cellClassName: 'tabular-nums',
      render: (item) => formatCurrency(item.cost_price, item.currency),
    },
    {
      id: 'subscription',
      header: 'Subscription',
      render: (item) =>
        item.is_subscription ? (
          <div className="space-y-0.5">
            <span className="inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
              Subscription
            </span>
            {item.recurrence_interval && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {RECURRENCE_INTERVAL_OPTIONS.find((o) => o.value === item.recurrence_interval)?.label}
              </div>
            )}
          </div>
        ) : (
          <span className="text-slate-300 dark:text-slate-600">—</span>
        ),
    },
    {
      id: 'next_payment',
      header: 'Next payment',
      cellClassName: 'whitespace-nowrap',
      render: (item) => {
        if (!item.is_subscription || !item.next_expected_payment_date) {
          return <span className="text-slate-300 dark:text-slate-600">—</span>;
        }
        const overdue = item.next_expected_payment_date < today;
        const dueToday = item.next_expected_payment_date === today;
        return (
          <span
            className={
              overdue
                ? 'font-medium text-red-700 dark:text-red-300'
                : dueToday
                  ? 'font-medium text-amber-700 dark:text-amber-300'
                  : 'text-slate-600 dark:text-slate-300'
            }
          >
            {formatCalendarDate(item.next_expected_payment_date)}
            {overdue ? ' · overdue' : dueToday ? ' · today' : ''}
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: '',
      align: 'right',
      render: (item) => (
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => startEdit(item)}
            className="text-slate-400 hover:text-indigo-600 disabled:opacity-50"
            aria-label={`Edit ${item.name}`}
          >
            <LuPencil size={14} />
          </button>
          <button
            type="button"
            disabled={deletingId === item.id}
            onClick={() => item.id != null && void handleDelete(item.id)}
            className="text-slate-400 hover:text-red-600 disabled:opacity-50"
            aria-label={`Remove ${item.name}`}
          >
            <LuTrash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      {adding && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm p-4 space-y-3">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {editingId != null ? 'Edit supplier item' : 'New supplier item'}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <AppInputLabeled label="Item name *" required value={draft.name} onChange={(e) => update('name', e.target.value)} />
            <AppInputLabeled label="SKU" value={draft.sku} onChange={(e) => update('sku', e.target.value)} />
            <AppInputLabeled
              label="Cost price"
              type="number"
              min={0}
              step={0.01}
              value={String(draft.cost_price)}
              onChange={(e) => update('cost_price', Number(e.target.value) || 0)}
            />
            <AppInputLabeled
              label="MOQ"
              type="number"
              min={1}
              step={1}
              value={draft.moq != null ? String(draft.moq) : ''}
              onChange={(e) => update('moq', e.target.value ? Number(e.target.value) : undefined)}
            />
            <AppInputLabeled
              label="Lead time (days)"
              type="number"
              min={0}
              step={1}
              value={draft.lead_time_days != null ? String(draft.lead_time_days) : ''}
              onChange={(e) =>
                update('lead_time_days', e.target.value ? Number(e.target.value) : undefined)
              }
            />
            <div className="sm:col-span-2">
              <AppInputLabeled
                label="Description"
                value={draft.description}
                onChange={(e) => update('description', e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <AppLabeledCheckbox
              label="Subscription"
              checked={draft.is_subscription}
              onChange={handleSubscriptionToggle}
              helperText="Mark recurring catalog costs (VPS, backups, SaaS) as subscriptions so Record expense can pick them and track the next payment."
            />
            {draft.is_subscription && (
              <div className="grid gap-3 sm:grid-cols-2">
                <AppLabeledSelectInput
                  label="Repeats *"
                  value={draft.recurrence_interval ?? ''}
                  options={REPEAT_OPTIONS}
                  onChange={(e) => handleIntervalChange(e.target.value)}
                />
                <AppInputLabeled
                  label="Next expected payment *"
                  type="date"
                  value={draft.next_expected_payment_date}
                  onChange={(e) => update('next_expected_payment_date', e.target.value)}
                  required
                />
              </div>
            )}
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {saving ? 'Saving…' : editingId != null ? 'Save changes' : 'Save item'}
            </button>
            <button type="button" onClick={resetForm} className="text-xs text-slate-500">
              Cancel
            </button>
          </div>
        </div>
      )}

      <AppDataTable<SupplierItem>
        toolbar={
          <>
            <TableToolbarStart>
              <TableSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search SKU, name…"
                ariaLabel="Search supplier items"
              />
            </TableToolbarStart>
            <TableToolbarEnd>
              <TableCount count={filtered.length} noun="item" loading={loading} />
              <TableCreateButton label="Add item" onClick={startAdd} disabled={adding && editingId == null} />
            </TableToolbarEnd>
          </>
        }
        columns={columns}
        data={filtered}
        getRowKey={(row, index) => row.id ?? `item-${index}`}
        loading={loading}
        emptyMessage={search.trim() ? 'No items match your search.' : 'No items added for this supplier yet.'}
        pageSize={20}
        pageSizeOptions={[10, 20, 50]}
      />
    </div>
  );
}

export default SupplierItemsTab;

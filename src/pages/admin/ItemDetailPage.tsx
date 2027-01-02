import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ItemService from '@/services/itemService';
import StockItemBomService from '@/services/stockItemBomService';
import type { Item, StockItemBomLineWithComponent } from '@/types/item';
import { formatCurrency } from '@/utils/currency';
import { StockAssemblyPanel } from '@/components/elements/StockAssemblyPanel';
import WarehouseService from '@/services/warehouseService';
import type { StockLevel, Warehouse } from '@/types/warehouse';
import toast from 'react-hot-toast';

export function ItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [item, setItem] = useState<Item | null>(null);
  const [bomLines, setBomLines] = useState<StockItemBomLineWithComponent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stockLevels, setStockLevels] = useState<StockLevel[]>([]);
  const [warehouseDrafts, setWarehouseDrafts] = useState<Record<number, string>>({});
  const [savingWarehouseId, setSavingWarehouseId] = useState<number | null>(null);

  const reloadItem = useCallback(async () => {
    if (!id) return;
    const next = await ItemService.findById(Number(id));
    if (next) setItem(next);
  }, [id]);

  const loadWarehouseStock = useCallback(
    async (businessId: number, stockItemId: number) => {
      try {
        const [warehouseRows, levelRows] = await Promise.all([
          WarehouseService.list(businessId),
          WarehouseService.listStockLevels(businessId, { stockItemId }),
        ]);
        setWarehouses(warehouseRows);
        setStockLevels(levelRows);
        setWarehouseDrafts(
          Object.fromEntries(
            warehouseRows.map((warehouse) => {
              const level = levelRows.find((row) => row.warehouse_id === warehouse.id);
              return [warehouse.id, String(level?.quantity ?? 0)];
            })
          )
        );
      } catch (err: unknown) {
        console.error('Failed to load warehouse stock', err);
      }
    },
    []
  );

  useEffect(() => {
    if (item?.id == null || item.business_id == null) return;
    void loadWarehouseStock(item.business_id, item.id);
  }, [item?.id, item?.business_id, loadWarehouseStock]);

  const saveWarehouseStock = useCallback(
    async (warehouseId: number) => {
      if (item?.id == null || item.business_id == null) return;
      const raw = warehouseDrafts[warehouseId] ?? '0';
      const quantity = Number(raw);
      if (!Number.isInteger(quantity) || quantity < 0) {
        toast.error('Stock quantity must be a whole number of 0 or more.');
        return;
      }
      setSavingWarehouseId(warehouseId);
      try {
        await WarehouseService.setStockLevel(warehouseId, item.id, {
          business_id: item.business_id,
          quantity,
        });
        await Promise.all([
          reloadItem(),
          loadWarehouseStock(item.business_id, item.id),
        ]);
        toast.success('Warehouse stock updated');
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Failed to update warehouse stock');
      } finally {
        setSavingWarehouseId(null);
      }
    },
    [item?.id, item?.business_id, warehouseDrafts, reloadItem, loadWarehouseStock]
  );

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const itemId = Number(id);
    Promise.all([ItemService.findById(itemId), StockItemBomService.findByParentId(itemId)])
      .then(async ([data, lines]) => {
        if (cancelled) return;
        setItem(data);
        if (!data || data.item_type !== 'manufactured' || lines.length === 0) {
          setBomLines([]);
          return;
        }
        const enriched = await Promise.all(
          lines.map(async (l) => {
            const comp = await ItemService.findById(l.component_item_id);
            return {
              ...l,
              component_name: comp?.name,
              component_sku: comp?.sku,
            };
          }),
        );
        if (!cancelled) setBomLines(enriched);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load item');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return <div className="text-slate-500">Loading…</div>;
  }
  if (error || !item) {
    return (
      <div className="space-y-4">
        <p className="text-red-600">{error ?? 'Item not found.'}</p>
        <Link
          to="/app/items"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-500 no-underline"
        >
          ← Back to stock
        </Link>
      </div>
    );
  }

  const itemTypeLabel = item.item_type === 'manufactured' ? 'Manufactured' : 'Single';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            to="/app/items"
            className="shrink-0 text-sm font-medium text-indigo-600 hover:text-indigo-500 no-underline"
          >
            ← Back to stock
          </Link>
          <h1 className="truncate text-2xl font-bold text-slate-800">{item.name}</h1>
        </div>
        <Link
          to={`/app/items/${item.id}/edit`}
          className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white no-underline hover:bg-indigo-500"
        >
          Edit
        </Link>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-medium text-slate-500">Type</dt>
            <dd className="mt-1 text-slate-800">{itemTypeLabel}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500">SKU</dt>
            <dd className="mt-1 text-slate-800">{item.sku ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500">Quantity</dt>
            <dd className="mt-1 text-slate-800">{item.quantity ?? 0}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-slate-500">Selling price</dt>
            <dd className="mt-1 text-slate-800">{formatCurrency(item.unit_price)}</dd>
          </div>
          {item.cost_price != null && (
            <div>
              <dt className="text-sm font-medium text-slate-500">Cost price</dt>
              <dd className="mt-1 text-slate-800">{formatCurrency(item.cost_price)}</dd>
            </div>
          )}
          <div>
            <dt className="text-sm font-medium text-slate-500">Tax rate</dt>
            <dd className="mt-1 text-slate-800">{item.tax_rate != null ? `${item.tax_rate}%` : '—'}</dd>
          </div>
          {item.description && (
            <div className="sm:col-span-2">
              <dt className="text-sm font-medium text-slate-500">Description</dt>
              <dd className="mt-1 text-slate-800 whitespace-pre-wrap">{item.description}</dd>
            </div>
          )}
        </dl>
      </div>

      {item.business_id != null && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-800">Stock by warehouse</h2>
            <span className="text-sm text-slate-500">
              Total: <span className="font-semibold tabular-nums text-slate-800">{item.quantity ?? 0}</span>
            </span>
          </div>
          <p className="mb-3 text-sm text-slate-500">
            Set the quantity held in each warehouse. Saving records a stock adjustment and keeps the item total in sync.
          </p>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-4">Warehouse</th>
                  <th className="py-2 pr-4 text-right">Quantity</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {warehouses.map((warehouse) => {
                  const level = stockLevels.find((row) => row.warehouse_id === warehouse.id);
                  const unchanged = String(level?.quantity ?? 0) === (warehouseDrafts[warehouse.id] ?? '0');
                  return (
                    <tr key={warehouse.id} className="border-b border-slate-50 last:border-0">
                      <td className="py-2 pr-4">
                        <span className="font-medium text-slate-800">{warehouse.name}</span>
                        {warehouse.is_default && (
                          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            Default
                          </span>
                        )}
                        {!warehouse.is_active && (
                          <span className="ml-2 text-xs text-slate-400">Inactive</span>
                        )}
                      </td>
                      <td className="py-2 pr-4 text-right">
                        <input
                          type="number"
                          min={0}
                          step="1"
                          disabled={!warehouse.is_active}
                          value={warehouseDrafts[warehouse.id] ?? '0'}
                          onChange={(e) =>
                            setWarehouseDrafts((prev) => ({
                              ...prev,
                              [warehouse.id]: e.target.value,
                            }))
                          }
                          aria-label={`Quantity in ${warehouse.name}`}
                          className="w-24 rounded-md border border-slate-200 px-2 py-1 text-right text-sm tabular-nums text-slate-800 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                        />
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          disabled={savingWarehouseId === warehouse.id || unchanged || !warehouse.is_active}
                          onClick={() => void saveWarehouseStock(warehouse.id)}
                          className="rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {savingWarehouseId === warehouse.id ? 'Saving…' : 'Save'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {item.item_type === 'manufactured' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-800">Bill of materials</h2>
          <p className="mb-3 text-sm text-slate-500">Quantities are per one unit of this item.</p>
          {bomLines.length === 0 ? (
            <p className="text-sm text-slate-600">No components defined.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2 pr-4 font-medium">Component</th>
                    <th className="pb-2 pr-4 font-medium">SKU</th>
                    <th className="pb-2 pr-4 font-medium text-right">Qty per unit</th>
                    <th className="pb-2 font-medium text-right">Scrap %</th>
                  </tr>
                </thead>
                <tbody>
                  {bomLines.map((line) => (
                    <tr key={line.id ?? `${line.component_item_id}-${line.quantity_per}`} className="border-b border-slate-100">
                      <td className="py-2 pr-4 text-slate-800">{line.component_name ?? `Item #${line.component_item_id}`}</td>
                      <td className="py-2 pr-4 text-slate-600">{line.component_sku ?? '—'}</td>
                      <td className="py-2 pr-4 text-right tabular-nums text-slate-800">{line.quantity_per}</td>
                      <td className="py-2 text-right tabular-nums text-slate-800">{line.scrap_percent ?? 0}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {item.item_type === 'manufactured' && item.id != null && (
        <StockAssemblyPanel
          businessId={item.business_id}
          itemId={item.id}
          onChanged={reloadItem}
        />
      )}
    </div>
  );
}

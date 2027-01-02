import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import AppInputLabeled from '@/components/forms/AppLabledInput';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import InventoryService from '@/services/inventoryService';
import type { InventoryValuationReport, StockMovement } from '@/types/inventory';
import { formatCurrency } from '@/utils/currency';
import { ReportsTabs } from './ReportsTabs';

const MOVEMENT_LABELS: Record<string, string> = {
  purchase_receipt: 'Purchase receipt',
  invoice_issue: 'Invoice issue',
  invoice_reverse: 'Invoice reversal',
  credit_note_restore: 'Credit note return',
  credit_note_reverse: 'Credit note reversal',
};

function formatDate(value: string | null): string {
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

export function InventoryReportPage() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const [report, setReport] = useState<InventoryValuationReport | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [movementsLoading, setMovementsLoading] = useState(true);
  const [itemFilter, setItemFilter] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [itemDropdownOpen, setItemDropdownOpen] = useState(false);

  const load = useCallback(async () => {
    if (businessId == null) {
      setReport(null);
      setMovements([]);
      setLoading(false);
      setMovementsLoading(false);
      return;
    }
    setLoading(true);
    setMovementsLoading(true);
    try {
      const [valuation, movementRows] = await Promise.all([
        InventoryService.getValuation(businessId),
        InventoryService.listMovements(businessId, {
          limit: 100,
          ...(itemFilter ? { itemId: Number(itemFilter) } : {}),
        }),
      ]);
      setReport(valuation);
      setMovements(movementRows);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load inventory report');
    } finally {
      setLoading(false);
      setMovementsLoading(false);
    }
  }, [businessId, itemFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">Inventory valuation</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Stock quantity × weighted-average cost. Purchase receipts roll the average cost forward;
          invoice issues post COGS and credit notes reverse it.
        </p>
      </div>
      <ReportsTabs />

      {report && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Stock value
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
              {formatCurrency(report.totals.totalValue)}
            </p>
            <p className="text-xs text-slate-500">{report.totals.itemCount} items</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Units on hand
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
              {report.totals.totalQuantity}
            </p>
          </div>
          <div
            className={`rounded-lg border px-4 py-3 ${
              report.totals.lowStockCount > 0
                ? 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30'
                : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <p
              className={`text-[11px] font-semibold uppercase tracking-wide ${
                report.totals.lowStockCount > 0
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-slate-400'
              }`}
            >
              Low stock
            </p>
            <p
              className={`mt-1 text-lg font-semibold ${
                report.totals.lowStockCount > 0
                  ? 'text-amber-900 dark:text-amber-100'
                  : 'text-slate-800 dark:text-slate-100'
              }`}
            >
              {report.totals.lowStockCount}
            </p>
            <p
              className={`text-xs ${
                report.totals.lowStockCount > 0
                  ? 'text-amber-700/80 dark:text-amber-300/80'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              At or below reorder level
            </p>
          </div>
          <div
            className={`rounded-lg border px-4 py-3 ${
              report.totals.outOfStockCount > 0
                ? 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30'
                : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800'
            }`}
          >
            <p
              className={`text-[11px] font-semibold uppercase tracking-wide ${
                report.totals.outOfStockCount > 0
                  ? 'text-red-700 dark:text-red-300'
                  : 'text-slate-400'
              }`}
            >
              Out of stock
            </p>
            <p
              className={`mt-1 text-lg font-semibold ${
                report.totals.outOfStockCount > 0
                  ? 'text-red-900 dark:text-red-100'
                  : 'text-slate-800 dark:text-slate-100'
              }`}
            >
              {report.totals.outOfStockCount}
            </p>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2 dark:border-slate-700">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Stock on hand
          </h2>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-300"
          >
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-2">Item</th>
                <th className="px-4 py-2">SKU</th>
                <th className="px-4 py-2 text-right">Qty</th>
                <th className="px-4 py-2 text-right">Avg cost</th>
                <th className="px-4 py-2 text-right">Value</th>
                <th className="px-4 py-2 text-right">Reorder at</th>
                <th className="px-4 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {(report?.items ?? []).map((item) => (
                <tr
                  key={item.id}
                  className={`border-t border-slate-100 dark:border-slate-700 ${
                    item.lowStock ? 'bg-amber-50/40 dark:bg-amber-950/10' : ''
                  }`}
                >
                  <td className="px-4 py-1.5 font-medium text-slate-800 dark:text-slate-100">
                    {item.name}
                  </td>
                  <td className="px-4 py-1.5 font-mono text-xs text-slate-500">{item.sku || '—'}</td>
                  <td className="px-4 py-1.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="px-4 py-1.5 text-right tabular-nums">
                    {formatCurrency(item.costPrice)}
                  </td>
                  <td className="px-4 py-1.5 text-right font-medium tabular-nums">
                    {formatCurrency(item.value)}
                  </td>
                  <td className="px-4 py-1.5 text-right tabular-nums">
                    {item.reorderLevel || '—'}
                  </td>
                  <td className="px-4 py-1.5">
                    {item.outOfStock ? (
                      <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-red-700 dark:bg-red-900/30 dark:text-red-300">
                        out of stock
                      </span>
                    ) : item.lowStock ? (
                      <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                        low stock
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">ok</span>
                    )}
                  </td>
                </tr>
              ))}
              {report && report.items.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No stock items with a business yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 px-4 py-2 dark:border-slate-700">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Recent stock movements
          </h2>
          <div className="relative w-72">
            <AppInputLabeled
              label="Filter by item"
              type="text"
              value={itemSearch}
              onChange={(e) => {
                setItemSearch(e.target.value);
                setItemDropdownOpen(true);
                if (!e.target.value.trim()) setItemFilter('');
              }}
              onFocus={() => setItemDropdownOpen(true)}
              onBlur={() => setItemDropdownOpen(false)}
              placeholder="Search item name or SKU…"
            />
            {itemDropdownOpen && (
              <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setItemFilter('');
                    setItemSearch('');
                    setItemDropdownOpen(false);
                  }}
                  className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-700 ${
                    itemFilter === '' ? 'bg-indigo-50 font-medium dark:bg-indigo-950/40' : ''
                  }`}
                >
                  All items
                </button>
                {(report?.items ?? [])
                  .filter((item) => {
                    const query = itemSearch.trim().toLowerCase();
                    if (!query) return true;
                    return (
                      item.name.toLowerCase().includes(query) ||
                      (item.sku ?? '').toLowerCase().includes(query)
                    );
                  })
                  .slice(0, 12)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setItemFilter(String(item.id));
                        setItemSearch(item.sku ? `${item.name} (${item.sku})` : item.name);
                        setItemDropdownOpen(false);
                      }}
                      className={`block w-full px-3 py-1.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-700 ${
                        itemFilter === String(item.id)
                          ? 'bg-indigo-50 font-medium dark:bg-indigo-950/40'
                          : ''
                      }`}
                    >
                      <span className="block truncate text-slate-800 dark:text-slate-100">
                        {item.name}
                      </span>
                      {item.sku && (
                        <span className="block font-mono text-[10px] text-slate-400">{item.sku}</span>
                      )}
                    </button>
                  ))}
                {(report?.items ?? []).length === 0 && (
                  <p className="px-3 py-2 text-xs text-slate-400">No stock items.</p>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-1.5">Date</th>
                <th className="px-4 py-1.5">Item</th>
                <th className="px-4 py-1.5">Type</th>
                <th className="px-4 py-1.5 text-right">Qty</th>
                <th className="px-4 py-1.5 text-right">Unit cost</th>
                <th className="px-4 py-1.5 text-right">Value</th>
                <th className="px-4 py-1.5">Reference</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {movements.map((movement) => (
                <tr key={movement.id} className="border-t border-slate-100 dark:border-slate-700">
                  <td className="px-4 py-1.5 whitespace-nowrap">{formatDate(movement.date)}</td>
                  <td className="px-4 py-1.5">{movement.itemName}</td>
                  <td className="px-4 py-1.5">
                    {MOVEMENT_LABELS[movement.movementType] ?? movement.movementType}
                  </td>
                  <td
                    className={`px-4 py-1.5 text-right tabular-nums ${
                      movement.quantity >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {movement.quantity > 0 ? '+' : ''}
                    {movement.quantity}
                  </td>
                  <td className="px-4 py-1.5 text-right tabular-nums">
                    {movement.unitCost != null ? formatCurrency(Number(movement.unitCost)) : '—'}
                  </td>
                  <td className="px-4 py-1.5 text-right tabular-nums">
                    {movement.value != null ? formatCurrency(Number(movement.value)) : '—'}
                  </td>
                  <td className="px-4 py-1.5 text-slate-500">
                    {movement.referenceType
                      ? `${movement.referenceType}${movement.referenceId != null ? ` #${movement.referenceId}` : ''}`
                      : '—'}
                  </td>
                </tr>
              ))}
              {movements.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-400">
                    {movementsLoading ? 'Loading movements…' : 'No stock movements recorded yet.'}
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

export default InventoryReportPage;

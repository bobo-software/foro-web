import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import InventoryAssemblyService from '@/services/inventoryAssemblyService';
import type { AssemblyPreview, StockAssembly } from '@/types/inventory';
import { formatCurrency } from '@/utils/currency';
import { localDateISO } from '@/utils/localDateISO';

interface StockAssemblyPanelProps {
  businessId?: number;
  itemId: number;
  onChanged: () => void | Promise<void>;
}

export function StockAssemblyPanel({ businessId, itemId, onChanged }: StockAssemblyPanelProps) {
  const [preview, setPreview] = useState<AssemblyPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [assemblies, setAssemblies] = useState<StockAssembly[]>([]);
  const [assembliesLoading, setAssembliesLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [date, setDate] = useState(localDateISO());
  const [notes, setNotes] = useState('');
  const [assembling, setAssembling] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [disassembleQty, setDisassembleQty] = useState<Record<number, string>>({});

  const loadPreview = useCallback(async () => {
    if (businessId == null) return;
    const qty = Math.max(1, Math.floor(Number(quantity) || 1));
    setPreviewLoading(true);
    setError(null);
    try {
      setPreview(await InventoryAssemblyService.preview(businessId, itemId, qty));
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : 'Could not load assembly requirements');
    } finally {
      setPreviewLoading(false);
    }
  }, [businessId, itemId, quantity]);

  const loadAssemblies = useCallback(async () => {
    if (businessId == null) return;
    setAssembliesLoading(true);
    try {
      setAssemblies(await InventoryAssemblyService.list(businessId, itemId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load assembly history');
    } finally {
      setAssembliesLoading(false);
    }
  }, [businessId, itemId]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  useEffect(() => {
    void loadAssemblies();
  }, [loadAssemblies]);

  const assemble = async (e: React.FormEvent) => {
    e.preventDefault();
    if (businessId == null) return;
    const qty = Math.floor(Number(quantity));
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error('Enter a positive whole quantity');
      return;
    }
    setAssembling(true);
    try {
      const result = await InventoryAssemblyService.assemble({
        businessId,
        parentItemId: itemId,
        quantity: qty,
        date: date || null,
        notes: notes.trim() || null,
      });
      toast.success(
        `Assembled ${result.quantity} × ${result.parentName} at ${formatCurrency(result.unitCost)} each`,
      );
      setNotes('');
      await Promise.all([loadPreview(), loadAssemblies(), Promise.resolve(onChanged())]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not assemble stock');
    } finally {
      setAssembling(false);
    }
  };

  const disassemble = async (assembly: StockAssembly) => {
    if (businessId == null) return;
    const raw = disassembleQty[assembly.id] ?? '1';
    const qty = Math.floor(Number(raw));
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error('Enter a positive whole quantity to disassemble');
      return;
    }
    setBusyId(assembly.id);
    try {
      const result = await InventoryAssemblyService.disassemble(assembly.id, {
        businessId,
        quantity: qty,
        date: localDateISO(),
      });
      toast.success(
        `Disassembled ${qty} unit(s); components restored (${formatCurrency(result.totalCost)} cost basis)`,
      );
      setDisassembleQty((current) => ({ ...current, [assembly.id]: '1' }));
      await Promise.all([loadPreview(), loadAssemblies(), Promise.resolve(onChanged())]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not disassemble stock');
    } finally {
      setBusyId(null);
    }
  };

  if (businessId == null) {
    return null;
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">Assemble / disassemble</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Consumes BOM components at weighted-average cost and adds the finished item. No work orders or
              MRP — lightweight stock assembly only.
            </p>
          </div>
          <label className="text-xs font-medium text-slate-600">
            Quantity
            <input
              type="number"
              min={1}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="mt-1 block w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800"
            />
          </label>
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        {previewLoading && !preview ? (
          <p className="mt-3 text-sm text-slate-500">Checking component availability…</p>
        ) : preview ? (
          <div className="mt-4 space-y-3">
            {preview.warnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {preview.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            )}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Component</th>
                    <th className="px-3 py-2 text-right">Per unit</th>
                    <th className="px-3 py-2 text-right">Scrap %</th>
                    <th className="px-3 py-2 text-right">Required</th>
                    <th className="px-3 py-2 text-right">Available</th>
                    <th className="px-3 py-2 text-right">Unit cost</th>
                    <th className="px-3 py-2 text-right">Line cost</th>
                    <th className="px-3 py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {preview.components.map((component) => (
                    <tr key={component.componentItemId}>
                      <td className="px-3 py-1.5">
                        {component.name}
                        {component.sku ? (
                          <span className="ml-1 font-mono text-xs text-slate-400">{component.sku}</span>
                        ) : null}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{component.quantityPer}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{component.scrapPercent}%</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{component.requiredQuantity}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{component.availableQuantity}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {formatCurrency(component.unitCost)}
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums">
                        {formatCurrency(component.lineCost)}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            component.sufficient
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {component.sufficient ? 'OK' : `Short ${component.shortage}`}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <span className="text-slate-600">
                Estimated {preview.quantity} unit(s) cost:{' '}
                <strong className="text-slate-800">{formatCurrency(preview.totalEstimatedCost)}</strong>
                {' '}· per unit <strong className="text-slate-800">{formatCurrency(preview.estimatedUnitCost)}</strong>
              </span>
              <span className="text-xs text-slate-500">
                On hand: {preview.parentItem.quantity} · avg cost {formatCurrency(preview.parentItem.costPrice)}
              </span>
            </div>

            <form onSubmit={(e) => void assemble(e)} className="flex flex-wrap items-end gap-3">
              <label className="text-xs font-medium text-slate-600">
                Date
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 block rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800"
                />
              </label>
              <label className="min-w-[180px] flex-1 text-xs font-medium text-slate-600">
                Notes (optional)
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Batch for order #123"
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-800"
                />
              </label>
              <button
                type="submit"
                disabled={assembling || !preview.canAssemble}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {assembling ? 'Assembling…' : `Assemble ${preview.quantity} unit(s)`}
              </button>
            </form>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-800">Assembly history</h2>
        <p className="mt-0.5 text-sm text-slate-500">
          Each assembly snapshots component costs. Unassembly consumes finished stock and restores components at the
          removed cost, keeping inventory value conserved.
        </p>
        {assembliesLoading && assemblies.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Loading history…</p>
        ) : assemblies.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No assemblies recorded yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {assemblies.map((assembly) => (
              <li key={assembly.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">
                      {assembly.date} · {assembly.quantity} unit(s) @ {formatCurrency(assembly.unitCost)}
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        total {formatCurrency(assembly.totalCost)}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Disassembled {assembly.disassembledQuantity} · remaining {assembly.remainingQuantity}
                      {assembly.notes ? ` · ${assembly.notes}` : ''}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      {assembly.lines
                        .map(
                          (line) =>
                            `${line.componentName} × ${line.quantity} @ ${formatCurrency(line.unitCost)}`,
                        )
                        .join(' · ')}
                    </p>
                  </div>
                  {assembly.remainingQuantity > 0 && (
                    <div className="flex items-end gap-2">
                      <label className="text-xs font-medium text-slate-600">
                        Qty
                        <input
                          type="number"
                          min={1}
                          max={assembly.remainingQuantity}
                          step={1}
                          value={disassembleQty[assembly.id] ?? '1'}
                          onChange={(e) =>
                            setDisassembleQty((current) => ({
                              ...current,
                              [assembly.id]: e.target.value,
                            }))
                          }
                          className="mt-1 block w-20 rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-800"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busyId === assembly.id}
                        onClick={() => void disassemble(assembly)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        {busyId === assembly.id ? 'Working…' : 'Disassemble'}
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default StockAssemblyPanel;

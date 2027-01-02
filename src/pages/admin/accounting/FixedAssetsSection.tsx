import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import AppLabledInput from '@/components/forms/AppLabledInput';
import AppLabeledSelectInput from '@/components/forms/AppLabledSelectInput';
import FixedAssetService from '@/services/fixedAssetService';
import type {
  DepreciationRunResult,
  FixedAssetCategory,
  FixedAssetDetail,
  FixedAssetsListResponse,
} from '@/types/fixedAsset';
import { formatCurrency } from '@/utils/currency';
import { localDateISO } from '@/utils/localDateISO';
import { buildCsvLines, downloadCsvFile } from '@/utils/csvDownload';

const DEFAULT_CATEGORY_LABEL = 'Select category…';

function todayIso(): string {
  return localDateISO();
}

export function FixedAssetsSection({
  businessId,
  canWrite,
}: {
  businessId: number;
  canWrite: boolean;
}) {
  const [categories, setCategories] = useState<FixedAssetCategory[]>([]);
  const [register, setRegister] = useState<FixedAssetsListResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<FixedAssetDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(todayIso);
  const [cost, setCost] = useState('');
  const [usefulLifeMonths, setUsefulLifeMonths] = useState('');
  const [residualValue, setResidualValue] = useState('');
  const [saving, setSaving] = useState(false);

  const [runMonth, setRunMonth] = useState(() => todayIso().slice(0, 7));
  const [showRun, setShowRun] = useState(false);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<DepreciationRunResult | null>(null);

  const [showDispose, setShowDispose] = useState(false);
  const [disposalDate, setDisposalDate] = useState(todayIso);
  const [proceeds, setProceeds] = useState('0');
  const [disposing, setDisposing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [categoryRows, registerData] = await Promise.all([
        FixedAssetService.listCategories(businessId),
        FixedAssetService.list(businessId),
      ]);
      setCategories(categoryRows);
      setRegister(registerData);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load fixed assets';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = useCallback(
    async (id: number) => {
      setSelectedId(id);
      setDetailLoading(true);
      setShowDispose(false);
      try {
        setDetail(await FixedAssetService.getDetail(businessId, id));
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to load fixed asset');
        setDetail(null);
      } finally {
        setDetailLoading(false);
      }
    },
    [businessId],
  );

  const refreshAfterMutation = useCallback(
    async (assetId?: number) => {
      await load();
      if (assetId != null) await openDetail(assetId);
    },
    [load, openDetail],
  );

  const categoryOptions = useMemo(
    () => [
      { value: '', label: DEFAULT_CATEGORY_LABEL },
      ...categories.map((category) => ({
        value: String(category.id),
        label: `${category.name} (${category.usefulLifeMonths} mo, ${Number(category.residualPercent)}% residual)`,
      })),
    ],
    [categories],
  );

  const applyCategory = (value: string) => {
    setCategoryId(value);
    const category = categories.find((row) => String(row.id) === value);
    if (!category) return;
    setUsefulLifeMonths(String(category.usefulLifeMonths));
    const costNumber = Number(cost);
    if (Number.isFinite(costNumber) && costNumber > 0) {
      const residual = Math.round(costNumber * Number(category.residualPercent)) / 100;
      if (residual > 0) setResidualValue(residual.toFixed(2));
    }
  };

  const resetAddForm = () => {
    setName('');
    setDescription('');
    setCategoryId('');
    setPurchaseDate(todayIso());
    setCost('');
    setUsefulLifeMonths('');
    setResidualValue('');
  };

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Enter an asset name');
      return;
    }
    const costNumber = Number(cost);
    if (!Number.isFinite(costNumber) || costNumber <= 0) {
      toast.error('Enter a cost greater than 0');
      return;
    }
    if (!categoryId && !usefulLifeMonths) {
      toast.error('Pick a category or enter a useful life');
      return;
    }
    setSaving(true);
    try {
      const created = await FixedAssetService.create({
        businessId,
        name: name.trim(),
        description: description.trim() || undefined,
        categoryId: categoryId ? Number(categoryId) : null,
        purchaseDate,
        cost: costNumber,
        usefulLifeMonths: usefulLifeMonths ? Number(usefulLifeMonths) : null,
        residualValue: residualValue.trim() === '' ? null : Number(residualValue),
      });
      toast.success(`Added ${created.name}`);
      resetAddForm();
      setShowAdd(false);
      await refreshAfterMutation(created.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add fixed asset');
    } finally {
      setSaving(false);
    }
  };

  const submitRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}$/.test(runMonth)) {
      toast.error('Choose a month');
      return;
    }
    setRunning(true);
    setRunResult(null);
    try {
      const result = await FixedAssetService.runDepreciation(businessId, runMonth);
      setRunResult(result);
      toast.success(
        result.created > 0
          ? `Posted ${result.created} depreciation journal${result.created === 1 ? '' : 's'}`
          : 'Depreciation already up to date',
      );
      await refreshAfterMutation(selectedId ?? undefined);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Depreciation run failed');
    } finally {
      setRunning(false);
    }
  };

  const submitDispose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    const proceedsNumber = Number(proceeds);
    if (!Number.isFinite(proceedsNumber) || proceedsNumber < 0) {
      toast.error('Enter valid disposal proceeds');
      return;
    }
    setDisposing(true);
    try {
      const result = await FixedAssetService.dispose(detail.id, {
        businessId,
        disposalDate,
        proceeds: proceedsNumber,
      });
      const label =
        result.gainLoss >= 0
          ? `Gain ${formatCurrency(result.gainLoss)}`
          : `Loss ${formatCurrency(-result.gainLoss)}`;
      toast.success(`Disposed ${detail.name} — ${label}`);
      setShowDispose(false);
      await refreshAfterMutation(detail.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to dispose fixed asset');
    } finally {
      setDisposing(false);
    }
  };

  const exportCsv = () => {
    if (!register) return;
    const csv = buildCsvLines(
      [
        'Name',
        'Category',
        'Purchase date',
        'Cost',
        'Accumulated depreciation',
        'Net book value',
        'Monthly depreciation',
        'Useful life months',
        'Status',
        'Disposal date',
        'Disposal proceeds',
        'Gain/(loss)',
      ],
      register.assets.map((asset) => [
        asset.name,
        asset.categoryName ?? '',
        asset.purchaseDate,
        asset.cost.toFixed(2),
        asset.accumulatedDepreciation.toFixed(2),
        asset.netBookValue.toFixed(2),
        asset.monthlyDepreciation.toFixed(2),
        String(asset.usefulLifeMonths),
        asset.status,
        asset.disposalDate ?? '',
        asset.disposalProceeds != null ? asset.disposalProceeds.toFixed(2) : '',
        asset.disposalGainLoss != null ? asset.disposalGainLoss.toFixed(2) : '',
      ]),
    );
    downloadCsvFile(`foro-fixed-assets-${todayIso()}.csv`, csv);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Fixed assets</h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Straight-line depreciation starts in the purchase month. Acquisition posts Dr Fixed
            assets / Cr Bank; monthly runs post Dr Depreciation expense / Cr Accumulated
            depreciation.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite && (
            <>
              <button
                type="button"
                onClick={() => setShowAdd((open) => !open)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                disabled={loading}
              >
                {showAdd ? 'Close form' : 'Add asset'}
              </button>
              <button
                type="button"
                onClick={() => setShowRun((open) => !open)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {showRun ? 'Close run' : 'Run depreciation'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={exportCsv}
            disabled={!register || register.assets.length === 0}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {loading ? 'Loading…' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}

      {register && (
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: 'Total cost', amount: register.totals.cost },
            { label: 'Accumulated depreciation', amount: register.totals.accumulatedDepreciation },
            { label: 'Net book value', amount: register.totals.netBookValue },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800"
            >
              <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                {card.label}
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                {formatCurrency(card.amount)}
              </p>
            </div>
          ))}
        </div>
      )}

      {showAdd && canWrite && (
        <form
          onSubmit={(e) => void submitCreate(e)}
          className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Add fixed asset</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <AppLabledInput
              label="Asset name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. MacBook Pro 14"
              required
            />
            <AppLabeledSelectInput
              label="Category"
              value={categoryId}
              options={categoryOptions}
              onChange={(e) => applyCategory(e.target.value)}
            />
            <AppLabledInput
              label="Purchase date *"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              required
            />
            <AppLabledInput
              label="Cost *"
              type="number"
              min={0.01}
              step={0.01}
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              required
            />
            <AppLabledInput
              label="Useful life (months) *"
              type="number"
              min={1}
              max={600}
              step={1}
              value={usefulLifeMonths}
              onChange={(e) => setUsefulLifeMonths(e.target.value)}
              placeholder="e.g. 36"
              required={!categoryId}
            />
            <AppLabledInput
              label="Residual value"
              type="number"
              min={0}
              step={0.01}
              value={residualValue}
              onChange={(e) => setResidualValue(e.target.value)}
              placeholder="Defaults to category residual %"
            />
          </div>
          <AppLabledInput
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes (serial, location, etc.)"
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Saving posts the acquisition journal Dr 1500 Fixed assets / Cr 1000 Bank for the cost,
            dated the purchase date.
          </p>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save asset'}
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              disabled={saving}
              className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-600 dark:border-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {showRun && canWrite && (
        <form
          onSubmit={(e) => void submitRun(e)}
          className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800"
        >
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            Run monthly depreciation
          </h3>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
              Depreciate through month
              <input
                type="month"
                value={runMonth}
                onChange={(e) => setRunMonth(e.target.value)}
                required
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <button
              type="submit"
              disabled={running}
              className="mb-0.5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {running ? 'Posting…' : 'Run depreciation'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Posts any missing monthly journals for active assets through this month. Already-posted
            months are skipped; closed months reject the run.
          </p>
          {runResult && (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
              {runResult.throughMonth}: posted {runResult.created}, skipped {runResult.skipped},
              total depreciation {formatCurrency(runResult.totalDepreciation)}
            </p>
          )}
        </form>
      )}

      {register && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                <tr>
                  <th className="px-4 py-2">Asset</th>
                  <th className="px-4 py-2">Category</th>
                  <th className="px-4 py-2">Purchased</th>
                  <th className="px-4 py-2 text-right">Cost</th>
                  <th className="px-4 py-2 text-right">Accumulated</th>
                  <th className="px-4 py-2 text-right">Net book value</th>
                  <th className="px-4 py-2 text-right">Monthly</th>
                  <th className="px-4 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="text-slate-600 dark:text-slate-300">
                {register.assets.map((asset) => (
                  <tr
                    key={asset.id}
                    onClick={() => void openDetail(asset.id)}
                    className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40 ${
                      selectedId === asset.id ? 'bg-indigo-50/60 dark:bg-indigo-950/30' : ''
                    }`}
                  >
                    <td className="px-4 py-2 font-medium text-slate-800 dark:text-slate-100">
                      {asset.name}
                    </td>
                    <td className="px-4 py-2">{asset.categoryName ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-2">{asset.purchaseDate}</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {formatCurrency(asset.cost)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {formatCurrency(asset.accumulatedDepreciation)}
                    </td>
                    <td className="px-4 py-2 text-right font-medium tabular-nums">
                      {formatCurrency(asset.netBookValue)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {formatCurrency(asset.monthlyDepreciation)}
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          asset.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {asset.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {register.assets.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-xs text-slate-400">
                      No fixed assets yet.{canWrite ? ' Use Add asset to register one.' : ''}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detailLoading && <p className="text-xs text-slate-500">Loading asset…</p>}

      {detail && !detailLoading && (
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
                {detail.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {detail.categoryName ?? 'Uncategorised'} · purchased {detail.purchaseDate} ·{' '}
                {detail.usefulLifeMonths} months
                {detail.description ? ` · ${detail.description}` : ''}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {detail.status === 'active' && canWrite && (
                <button
                  type="button"
                  onClick={() => {
                    setDisposalDate(todayIso());
                    setProceeds('0');
                    setShowDispose((open) => !open);
                  }}
                  className="rounded-md border border-red-300 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-300"
                >
                  {showDispose ? 'Close disposal' : 'Dispose asset'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                  setShowDispose(false);
                }}
                className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-600 dark:text-slate-300"
              >
                Close
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Cost', amount: detail.cost },
              { label: 'Accumulated depreciation', amount: detail.accumulatedDepreciation },
              { label: 'Net book value', amount: detail.netBookValue },
              { label: 'Monthly depreciation', amount: detail.monthlyDepreciation },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 dark:border-slate-700 dark:bg-slate-900/40"
              >
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                  {card.label}
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                  {formatCurrency(card.amount)}
                </p>
              </div>
            ))}
          </div>

          {detail.status === 'disposed' && (
            <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-300">
              Disposed {detail.disposalDate} for {formatCurrency(detail.disposalProceeds ?? 0)} ·
              Gain/(loss): {formatCurrency(detail.disposalGainLoss ?? 0)}
            </p>
          )}

          {showDispose && detail.status === 'active' && canWrite && (
            <form
              onSubmit={(e) => void submitDispose(e)}
              className="space-y-3 rounded-lg border border-red-200 bg-red-50/50 p-3 dark:border-red-900/60 dark:bg-red-950/20"
            >
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                Dispose asset
              </p>
              <div className="flex flex-wrap items-end gap-3">
                <AppLabledInput
                  label="Disposal date *"
                  type="date"
                  value={disposalDate}
                  onChange={(e) => setDisposalDate(e.target.value)}
                  required
                />
                <AppLabledInput
                  label="Proceeds"
                  type="number"
                  min={0}
                  step={0.01}
                  value={proceeds}
                  onChange={(e) => setProceeds(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={disposing}
                  className="mb-0.5 rounded-md bg-red-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
                >
                  {disposing ? 'Disposing…' : 'Confirm disposal'}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Posts any missing depreciation up to the month before disposal, then writes off cost
                and accumulated depreciation and recognises the gain (4100) or loss (6120).
              </p>
            </form>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="border-b border-slate-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
                Depreciation schedule
              </div>
              <div className="max-h-80 overflow-auto">
                <table className="min-w-full text-xs">
                  <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-900">
                    <tr>
                      <th className="px-3 py-1.5">Month</th>
                      <th className="px-3 py-1.5 text-right">Amount</th>
                      <th className="px-3 py-1.5 text-right">Accumulated</th>
                      <th className="px-3 py-1.5 text-right">NBV</th>
                      <th className="px-3 py-1.5">Posted</th>
                    </tr>
                  </thead>
                  <tbody className="text-slate-600 dark:text-slate-300">
                    {detail.schedule.map((row) => (
                      <tr
                        key={row.month}
                        className="border-t border-slate-100 dark:border-slate-700"
                      >
                        <td className="px-3 py-1.5">{row.month}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatCurrency(row.amount)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatCurrency(row.accumulated)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums">
                          {formatCurrency(row.netBookValue)}
                        </td>
                        <td className="px-3 py-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              row.posted
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {row.posted ? 'Posted' : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
              <div className="border-b border-slate-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700">
                Ledger journals
              </div>
              <div className="max-h-80 space-y-2 overflow-auto p-3">
                {detail.journals.map((journal) => (
                  <div
                    key={journal.id}
                    className="rounded-md border border-slate-200 p-2 text-xs dark:border-slate-700"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {journal.entryDate} · {journal.memo}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {journal.sourceType}/{journal.sourceSubkey}
                      </span>
                    </div>
                    <ul className="mt-1 space-y-0.5 text-slate-500 dark:text-slate-400">
                      {journal.lines.map((line, index) => (
                        <li key={index} className="flex justify-between gap-2">
                          <span>
                            {line.accountCode} {line.accountName}
                            {line.memo ? ` — ${line.memo}` : ''}
                          </span>
                          <span className="whitespace-nowrap tabular-nums">
                            {line.debit > 0
                              ? `Dr ${formatCurrency(line.debit)}`
                              : `Cr ${formatCurrency(line.credit)}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                {detail.journals.length === 0 && (
                  <p className="text-xs text-slate-400">No journals posted yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default FixedAssetsSection;

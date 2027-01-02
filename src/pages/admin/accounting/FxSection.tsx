import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import FxService from '@/services/fxService';
import type {
  FxRate,
  FxRevaluationPreview,
  FxSettings,
} from '@/types/fx';
import { formatCurrency } from '@/utils/currency';
import { localDateISO } from '@/utils/localDateISO';

const COMMON_CURRENCIES = ['ZAR', 'USD', 'EUR', 'GBP'];

export function FxSection({ businessId, canWrite }: { businessId: number; canWrite: boolean }) {
  const [settings, setSettings] = useState<FxSettings | null>(null);
  const [rates, setRates] = useState<FxRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingBase, setSavingBase] = useState(false);
  const [baseCurrency, setBaseCurrency] = useState('ZAR');
  const [fromCurrency, setFromCurrency] = useState('USD');
  const [toCurrency, setToCurrency] = useState('ZAR');
  const [rate, setRate] = useState('');
  const [rateDate, setRateDate] = useState(localDateISO());
  const [savingRate, setSavingRate] = useState(false);
  const [asOf, setAsOf] = useState(localDateISO());
  const [preview, setPreview] = useState<FxRevaluationPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [posting, setPosting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [nextSettings, nextRates] = await Promise.all([
        FxService.getSettings(businessId),
        FxService.listRates(businessId),
      ]);
      setSettings(nextSettings);
      setBaseCurrency(nextSettings.baseCurrency);
      setToCurrency(nextSettings.baseCurrency);
      setRates(nextRates);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load FX settings');
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveBase = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBase(true);
    try {
      const next = await FxService.setBaseCurrency(businessId, baseCurrency);
      setSettings(next);
      setToCurrency(next.baseCurrency);
      toast.success('Base currency updated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update base currency');
    } finally {
      setSavingBase(false);
    }
  };

  const saveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rate || !(Number(rate) > 0)) {
      toast.error('Enter a positive FX rate');
      return;
    }
    setSavingRate(true);
    try {
      await FxService.saveRate({
        businessId,
        fromCurrency,
        toCurrency,
        rate,
        rateDate,
        source: 'manual',
      });
      setRate('');
      toast.success('FX rate saved');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save FX rate');
    } finally {
      setSavingRate(false);
    }
  };

  const loadPreview = async () => {
    setPreviewLoading(true);
    try {
      setPreview(await FxService.previewRevaluation(businessId, asOf));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not calculate revaluation');
    } finally {
      setPreviewLoading(false);
    }
  };

  const postRevaluation = async () => {
    setPosting(true);
    try {
      const result = await FxService.postRevaluation(businessId, asOf);
      setPreview(result.preview);
      toast.success(
        result.journal ? 'Unrealised FX revaluation posted' : 'No revaluation adjustment to post',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not post revaluation');
    } finally {
      setPosting(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
        Loading FX settings…
      </div>
    );
  }

  const currencies = Array.from(new Set([...COMMON_CURRENCIES, ...settings.currencies, baseCurrency]));
  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100';
  const labelClass = 'mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300';

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Base currency & FX rates</h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          The ledger keeps all journal amounts in the business base currency. Foreign invoices, bills and payments
          capture their rate to base; realised gains/losses post on settlement. Base currency is locked once journals
          exist.
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <form onSubmit={(e) => void saveBase(e)} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <label className={labelClass}>Base currency</label>
            <div className="flex gap-2">
              <select
                value={baseCurrency}
                onChange={(e) => setBaseCurrency(e.target.value)}
                disabled={!canWrite || savingBase}
                className={inputClass}
              >
                {currencies.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!canWrite || savingBase}
                className="shrink-0 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {savingBase ? 'Saving…' : 'Save'}
              </button>
            </div>
            {!canWrite && (
              <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">
                Read-only: only an owner or admin can change FX settings.
              </p>
            )}
          </form>

          <form onSubmit={(e) => void saveRate(e)} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Add / update daily rate</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <label className={labelClass}>
                From
                <select value={fromCurrency} onChange={(e) => setFromCurrency(e.target.value)} className={`${inputClass} mt-1`}>
                  {currencies.map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                To
                <select value={toCurrency} onChange={(e) => setToCurrency(e.target.value)} className={`${inputClass} mt-1`}>
                  {currencies.map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </select>
              </label>
              <label className={labelClass}>
                Rate
                <input
                  type="number"
                  min={0.00000001}
                  step={0.00000001}
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="e.g. 18.45"
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className={labelClass}>
                Date
                <input
                  type="date"
                  value={rateDate}
                  onChange={(e) => setRateDate(e.target.value)}
                  className={`${inputClass} mt-1`}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={!canWrite || savingRate}
              className="mt-3 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {savingRate ? 'Saving…' : 'Save rate'}
            </button>
          </form>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">FX rates</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">{rates.length} rate(s)</span>
        </div>
        {rates.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">No FX rates yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Pair</th>
                  <th className="px-3 py-2 text-right">Rate</th>
                  <th className="px-3 py-2">Source</th>
                </tr>
              </thead>
              <tbody className="text-slate-600 dark:text-slate-300">
                {rates.slice(0, 100).map((row) => (
                  <tr key={row.id} className="border-t border-slate-100 dark:border-slate-700">
                    <td className="px-3 py-1.5">{row.rateDate}</td>
                    <td className="px-3 py-1.5 font-mono text-xs">{row.fromCurrency} → {row.toCurrency}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{row.rate}</td>
                    <td className="px-3 py-1.5 text-xs text-slate-500">{row.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Period-end unrealised revaluation</h3>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Revalues open foreign-currency debtor and creditor balances at the latest rate on/before the date. Posting
          creates (or replaces) one <span className="font-mono">fx_revaluation</span> journal for the date using
          Foreign exchange gain (4200) and Foreign exchange loss (6200).
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="w-44 text-xs font-medium text-slate-600 dark:text-slate-300">
            As at date
            <input
              type="date"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
              className={`${inputClass} mt-1`}
            />
          </label>
          <button
            type="button"
            onClick={() => void loadPreview()}
            disabled={previewLoading}
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {previewLoading ? 'Calculating…' : 'Preview'}
          </button>
          <button
            type="button"
            onClick={() => void postRevaluation()}
            disabled={!canWrite || posting}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {posting ? 'Posting…' : 'Post revaluation'}
          </button>
        </div>

        {preview && (
          <div className="mt-4 space-y-3">
            {preview.warnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/20 dark:text-amber-300">
                {preview.warnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {[
                { label: 'Carrying base', value: preview.totals.carryingBase },
                { label: 'Revalued base', value: preview.totals.revaluedBase },
                { label: 'FX gain', value: preview.totals.gain },
                { label: 'FX loss', value: preview.totals.loss },
                { label: 'Net', value: preview.totals.net },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-slate-200 p-2 dark:border-slate-700">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{item.label}</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-100">
                    {formatCurrency(item.value, preview.baseCurrency)}
                  </p>
                </div>
              ))}
            </div>
            {preview.exposures.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No open foreign-currency invoices or bills as at {preview.asOf}.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                <table className="min-w-full text-xs">
                  <thead className="bg-slate-50 text-left text-slate-500 dark:bg-slate-700/60 dark:text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Document</th>
                      <th className="px-3 py-2">Party</th>
                      <th className="px-3 py-2">Currency</th>
                      <th className="px-3 py-2 text-right">Remaining</th>
                      <th className="px-3 py-2 text-right">Doc rate</th>
                      <th className="px-3 py-2 text-right">Closing rate</th>
                      <th className="px-3 py-2 text-right">Carrying</th>
                      <th className="px-3 py-2 text-right">Revalued</th>
                      <th className="px-3 py-2 text-right">Difference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-600 dark:divide-slate-700 dark:text-slate-300">
                    {preview.exposures.map((row) => (
                      <tr key={`${row.documentType}-${row.documentId}`}>
                        <td className="px-3 py-1.5">
                          {row.documentType === 'invoice' ? 'Invoice' : 'Bill'} {row.documentNumber}
                        </td>
                        <td className="px-3 py-1.5">{row.party}</td>
                        <td className="px-3 py-1.5">{row.currency}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{row.remainingForeign.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{row.documentRate}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{row.closingRate}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{row.carryingBase.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right tabular-nums">{row.revaluedBase.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right font-medium tabular-nums">{row.difference.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {preview.journalLines.length > 0 && (
              <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Revaluation journal preview</p>
                <ul className="mt-1 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {preview.journalLines.map((line) => (
                    <li key={`${line.accountCode}-${line.debit}-${line.credit}`} className="flex justify-between gap-3">
                      <span className="font-mono">{line.accountCode}</span>
                      <span className="tabular-nums">
                        {line.debit > 0 ? `Dr ${line.debit.toFixed(2)}` : `Cr ${line.credit.toFixed(2)}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default FxSection;

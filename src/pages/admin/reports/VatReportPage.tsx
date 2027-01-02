import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuDownload, LuMail } from 'react-icons/lu';
import AppLabledInput from '@/components/forms/AppLabledInput';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import vatReportService from '@/services/vatReportService';
import type { VatReport } from '@/types/vatReport';
import { TAX_CODE_LABELS } from '@/types/taxCodes';
import { formatCurrency } from '@/utils/currency';
import { downloadCsvFile } from '@/utils/csvDownload';
import { buildVat201Csv, vatReportFilename } from '@/utils/vatReportCsv';
import { buildVat201WorkingPaper, VAT201_WORKING_PAPER_DISCLAIMER } from '@/utils/vat201WorkingPaper';
import { EmailReportPackModal } from '@/components/modals/EmailReportPackModal';
import useAuthStore from '@/stores/data/AuthStore';
import { ReportsTabs } from './ReportsTabs';

function currentMonthBounds(): { start: string; end: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const start = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month + 1, 0).getDate();
  const end = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

export function VatReportPage() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const initialBounds = useMemo(() => currentMonthBounds(), []);
  const [periodStart, setPeriodStart] = useState(initialBounds.start);
  const [periodEnd, setPeriodEnd] = useState(initialBounds.end);
  const [report, setReport] = useState<VatReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userEmail = useAuthStore((s) => s.sessionUser?.email ?? '');

  const loadReport = useCallback(async () => {
    if (businessId == null || !periodStart || !periodEnd) {
      setReport(null);
      return;
    }
    if (periodEnd < periodStart) {
      setError('Period end must be on or after period start');
      setReport(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const next = await vatReportService.getReport(businessId, periodStart, periodEnd);
      setReport(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load the VAT report');
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [businessId, periodStart, periodEnd]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExport = () => {
    if (!report) return;
    downloadCsvFile(
      vatReportFilename(report.periodStart, report.periodEnd),
      buildVat201Csv(report),
    );
    toast.success('VAT201 working paper CSV downloaded');
  };

  const packAttachments = useMemo(() => {
    if (!report) return [];
    const csv = buildVat201Csv(report);
    return [
      {
        filename: vatReportFilename(report.periodStart, report.periodEnd),
        size: new TextEncoder().encode(csv).length,
      },
    ];
  }, [report]);

  const handleEmailPack = async (input: { to: string; message: string }) => {
    if (businessId == null || !report) throw new Error('Report is not ready');
    const result = await vatReportService.sendPack({
      businessId,
      periodStart: report.periodStart,
      periodEnd: report.periodEnd,
      to: input.to,
      message: input.message || undefined,
    });
    toast.success(`VAT pack emailed to ${result.to}`);
    return { to: result.to };
  };

  const v = report?.vat201;
  const currency = report?.currency ?? 'ZAR';
  const payable = (v?.vatPayable ?? 0) >= 0;

  const workingPaper = report ? buildVat201WorkingPaper(report) : null;
  const officialVat201Rows = workingPaper?.officialRows ?? [];
  const memoVat201Rows = workingPaper?.memoRows ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">VAT report</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Document-based VAT control and VAT201-shaped summary for the selected period. Output VAT
          comes from issued invoices and credit notes; input VAT from bills and expenses (standard
          expenses treated as VAT-inclusive).
        </p>
      </div>

      <ReportsTabs />

      <div className="flex flex-wrap items-end justify-end gap-3">
        <AppLabledInput
          label="Period start"
          type="date"
          className="w-44"
          value={periodStart}
          onChange={(e) => setPeriodStart(e.target.value)}
          disabled={loading}
        />
        <AppLabledInput
          label="Period end"
          type="date"
          className="w-44"
          value={periodEnd}
          onChange={(e) => setPeriodEnd(e.target.value)}
          disabled={loading}
        />
        <button
          type="button"
          onClick={handleExport}
          disabled={!report || loading}
          className="mb-0.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <LuDownload size={14} />
          Export VAT201 CSV
        </button>
        <button
          type="button"
          onClick={() => setEmailOpen(true)}
          disabled={!report || loading}
          className="mb-0.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <LuMail size={14} />
          Email pack
        </button>
      </div>

      {report && (
        <EmailReportPackModal
          isOpen={emailOpen}
          onClose={() => setEmailOpen(false)}
          title="Email VAT pack"
          description={`VAT201 field-mapped working paper CSV (manual capture, not an eFiling upload) for ${report.periodStart} to ${report.periodEnd}.`}
          defaultTo={userEmail}
          attachments={packAttachments}
          onSend={handleEmailPack}
        />
      )}

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      )}
      {loading && !report && (
        <p className="text-sm text-slate-500 dark:text-slate-400">Calculating VAT…</p>
      )}

      {report && v && (
        <>
          {report.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              <ul className="list-disc space-y-0.5 pl-4">
                {report.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Output VAT
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
                {formatCurrency(v.totalOutputVat, currency)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Supplies {formatCurrency(v.totalSupplies, currency)}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Input VAT
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
                {formatCurrency(v.totalInputVat, currency)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                Standard purchases {formatCurrency(v.purchasesStandardNet, currency)}
              </p>
            </div>
            <div
              className={`rounded-lg border px-4 py-3 ${
                payable
                  ? 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30'
                  : 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30'
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                {payable ? 'VAT payable' : 'VAT refundable'}
              </p>
              <p className="mt-1 text-lg font-semibold text-slate-800 dark:text-slate-100">
                {formatCurrency(Math.abs(v.vatPayable), currency)}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {report.periodStart} → {report.periodEnd}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                VAT registration
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {report.vatRegistered ? 'VAT registered' : 'Not marked VAT registered'}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {report.vatRegistrationSource === 'owner_company_vat_number' ? (
                  <>
                    From owner company VAT number —{' '}
                    <Link to="/app/tax/profile" className="text-indigo-600 underline dark:text-indigo-400">
                      complete tax profile
                    </Link>
                  </>
                ) : report.vatRegistrationSource === 'not_configured' ? (
                  <>
                    No tax profile yet —{' '}
                    <Link to="/app/tax/profile" className="text-indigo-600 underline dark:text-indigo-400">
                      set up tax profile
                    </Link>
                  </>
                ) : (
                  'From business tax profile'
                )}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
            {VAT201_WORKING_PAPER_DISCLAIMER}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <div className="border-b border-slate-200 px-4 py-2 dark:border-slate-700">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  VAT201 field-mapped working paper (manual capture)
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <tbody className="text-slate-600 dark:text-slate-300">
                    {officialVat201Rows.map((row) => (
                      <tr
                        key={`official-${row.field}`}
                        className={`border-t border-slate-100 dark:border-slate-700 ${
                          row.field === '20'
                            ? 'bg-slate-50 font-semibold text-slate-800 dark:bg-slate-800/60 dark:text-slate-100'
                            : ''
                        }`}
                        title={row.note}
                      >
                        <td className="w-12 px-4 py-1.5 text-xs text-slate-400">{row.field}</td>
                        <td className="px-2 py-1.5">
                          {row.description}
                          {row.note ? (
                            <span className="mt-0.5 block text-[11px] text-slate-400">{row.note}</span>
                          ) : null}
                        </td>
                        <td className="px-4 py-1.5 text-right tabular-nums">
                          {formatCurrency(row.amount, currency)}
                        </td>
                      </tr>
                    ))}
                    {memoVat201Rows.length > 0 && (
                      <tr className="border-t-2 border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60">
                        <td colSpan={3} className="px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Internal working-paper memos (not official VAT201 fields)
                        </td>
                      </tr>
                    )}
                    {memoVat201Rows.map((row, idx) => (
                      <tr
                        key={`memo-${idx}-${row.description}`}
                        className="border-t border-slate-100 dark:border-slate-700"
                        title={row.note}
                      >
                        <td className="w-12 px-4 py-1.5 text-xs text-slate-400">Memo</td>
                        <td className="px-2 py-1.5">{row.description}</td>
                        <td className="px-4 py-1.5 text-right tabular-nums">
                          {formatCurrency(row.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-4">
              {(['output', 'input'] as const).map((side) => (
                <div
                  key={side}
                  className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800"
                >
                  <div className="border-b border-slate-200 px-4 py-2 dark:border-slate-700">
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {side === 'output' ? 'Output VAT by code' : 'Input VAT by code'}
                    </h2>
                  </div>
                  <table className="min-w-full text-xs">
                    <thead className="bg-slate-50 text-left uppercase tracking-wide text-slate-400 dark:bg-slate-800">
                      <tr>
                        <th className="px-4 py-1.5">Code</th>
                        <th className="px-4 py-1.5 text-right">Net</th>
                        <th className="px-4 py-1.5 text-right">VAT</th>
                        <th className="px-4 py-1.5 text-right">Docs</th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-600 dark:text-slate-300">
                      {report[side].byCode.map((row) => (
                        <tr key={row.code} className="border-t border-slate-100 dark:border-slate-700">
                          <td className="px-4 py-1.5">{TAX_CODE_LABELS[row.code]}</td>
                          <td className="px-4 py-1.5 text-right tabular-nums">
                            {formatCurrency(row.net, currency)}
                          </td>
                          <td className="px-4 py-1.5 text-right tabular-nums">
                            {formatCurrency(row.vat, currency)}
                          </td>
                          <td className="px-4 py-1.5 text-right">{row.documents}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default VatReportPage;

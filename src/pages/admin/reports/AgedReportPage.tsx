import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  LuChevronDown,
  LuChevronRight,
  LuCircleAlert,
  LuCircleCheck,
  LuDownload,
  LuMail,
} from 'react-icons/lu';
import AppLabledInput from '@/components/forms/AppLabledInput';
import { useAgedReportStore } from '@/stores/data/AgedReportStore';
import agedReportService from '@/services/agedReportService';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import type { AgedBucket, AgedSection, AgedPartyRow } from '@/types/agedReport';
import { AGED_BUCKETS } from '@/types/agedReport';
import {
  AGED_BUCKET_LABELS,
  agedOverdueTotal,
} from '@/utils/agedReport';
import {
  agedCreditorsCsvFilename,
  agedDebtorsCsvFilename,
  agedReportFilename,
  buildAgedCreditorsCsv,
  buildAgedDebtorsCsv,
  buildAgedReportCsv,
} from '@/utils/agedReportCsv';
import { EmailReportPackModal } from '@/components/modals/EmailReportPackModal';
import useAuthStore from '@/stores/data/AuthStore';
import { formatCurrency } from '@/utils/currency';
import { downloadCsvFile } from '@/utils/csvDownload';
import { formatCalendarDate } from '@/utils/recurrence';
import { localDateISO } from '@/utils/localDateISO';
import { ReportsTabs } from './ReportsTabs';

type View = 'debtors' | 'creditors';

const VIEW_LABELS: Record<View, string> = {
  debtors: 'Debtors — owed to you',
  creditors: 'Creditors — you owe',
};

function SummaryCards({ section }: { section: AgedSection }) {
  if (section.currencyTotals.length === 0) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {section.currencyTotals.map((total) => (
        <div
          key={total.currency}
          className="rounded-lg border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Total outstanding
            </p>
            <span className="text-[10px] font-medium text-slate-400">{total.currency}</span>
          </div>
          <p className="mt-1 text-xl font-semibold text-slate-800 dark:text-slate-100">
            {formatCurrency(total.total, total.currency)}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span>Not yet due {formatCurrency(total.current, total.currency)}</span>
            <span className="text-red-600 dark:text-red-400">
              Overdue {formatCurrency(agedOverdueTotal(total), total.currency)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function DocumentDetails({ row }: { row: AgedPartyRow }) {
  return (
    <div className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900/40">
      <table className="min-w-full text-xs">
        <thead className="text-left uppercase tracking-wide text-slate-400">
          <tr>
            <th className="px-3 py-1.5">Document</th>
            <th className="px-3 py-1.5">Issued</th>
            <th className="px-3 py-1.5">Due</th>
            <th className="px-3 py-1.5 text-right">Total</th>
            <th className="px-3 py-1.5 text-right">Paid</th>
            <th className="px-3 py-1.5 text-right">Credited</th>
            <th className="px-3 py-1.5 text-right">Outstanding</th>
            <th className="px-3 py-1.5">Age</th>
          </tr>
        </thead>
        <tbody className="text-slate-600 dark:text-slate-300">
          {row.documents.map((doc) => (
            <tr key={doc.id} className="border-t border-slate-200 dark:border-slate-700">
              <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-100">
                {doc.documentNumber}
              </td>
              <td className="px-3 py-1.5">{formatCalendarDate(doc.issueDate)}</td>
              <td className="px-3 py-1.5">{formatCalendarDate(doc.dueDate)}</td>
              <td className="px-3 py-1.5 text-right">{formatCurrency(doc.total, row.currency)}</td>
              <td className="px-3 py-1.5 text-right">{formatCurrency(doc.paid, row.currency)}</td>
              <td className="px-3 py-1.5 text-right">{formatCurrency(doc.credited, row.currency)}</td>
              <td className="px-3 py-1.5 text-right font-medium">
                {formatCurrency(doc.remaining, row.currency)}
              </td>
              <td className="px-3 py-1.5">
                {doc.daysOverdue > 0 ? `${doc.daysOverdue} days overdue` : 'Not yet due'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AgedReportPage() {
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const report = useAgedReportStore((s) => s.report);
  const loading = useAgedReportStore((s) => s.loading);
  const error = useAgedReportStore((s) => s.error);
  const audit = useAgedReportStore((s) => s.audit);
  const auditLoading = useAgedReportStore((s) => s.auditLoading);
  const auditError = useAgedReportStore((s) => s.auditError);
  const fetchReport = useAgedReportStore((s) => s.fetchReport);
  const fetchAllocationAudit = useAgedReportStore((s) => s.fetchAllocationAudit);

  const [view, setView] = useState<View>('debtors');
  const [asOf, setAsOf] = useState(() => localDateISO());
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [emailOpen, setEmailOpen] = useState(false);
  const userEmail = useAuthStore((s) => s.sessionUser?.email ?? '');

  useEffect(() => {
    if (businessId != null) void fetchReport(asOf);
  }, [businessId, asOf, fetchReport]);

  useEffect(() => {
    void fetchAllocationAudit();
  }, [businessId, fetchAllocationAudit]);

  useEffect(() => {
    setExpanded(new Set());
  }, [view, report?.asOf, businessId]);

  const section: AgedSection | null = useMemo(
    () => (report ? report[view] : null),
    [report, view],
  );

  const toggleRow = (key: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleExport = () => {
    if (!report) return;
    downloadCsvFile(agedReportFilename(report.asOf), buildAgedReportCsv(report));
    toast.success('Aged report CSV downloaded');
  };

  const packAttachments = useMemo(() => {
    if (!report) return [];
    const encoder = new TextEncoder();
    return [
      {
        filename: agedDebtorsCsvFilename(report.asOf),
        size: encoder.encode(buildAgedDebtorsCsv(report)).length,
      },
      {
        filename: agedCreditorsCsvFilename(report.asOf),
        size: encoder.encode(buildAgedCreditorsCsv(report)).length,
      },
    ];
  }, [report]);

  const handleEmailPack = async (input: { to: string; message: string }) => {
    if (businessId == null || !report) throw new Error('Report is not ready');
    const result = await agedReportService.sendStatementPack({
      businessId,
      asOf: report.asOf,
      to: input.to,
      message: input.message || undefined,
    });
    toast.success(`Statement pack emailed to ${result.to}`);
    return { to: result.to };
  };

  const columns: AgedBucket[] = [...AGED_BUCKETS];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">
          Aged debtors &amp; creditors
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Outstanding customer invoices and supplier bills by how long they are overdue. Built from
          your documents, net of payments and credit notes.
        </p>
      </div>

      <ReportsTabs />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
          {(Object.keys(VIEW_LABELS) as View[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                view === key
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {VIEW_LABELS[key]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <AppLabledInput
            label="As at"
            type="date"
            className="w-44"
            value={asOf}
            onChange={(e) => setAsOf(e.target.value)}
            disabled={loading}
          />
          <button
            type="button"
            onClick={handleExport}
            disabled={!report || loading}
            className="mb-0.5 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <LuDownload size={14} />
            Export CSV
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
      </div>

      {report && (
        <EmailReportPackModal
          isOpen={emailOpen}
          onClose={() => setEmailOpen(false)}
          title="Email statement pack"
          description={`Aged debtors and creditors CSVs as at ${report.asOf}.`}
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

      {section && <SummaryCards section={section} />}

      {auditError && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Allocation check unavailable: {auditError}
        </p>
      )}
      {auditLoading && !audit && (
        <p className="text-xs text-slate-500 dark:text-slate-400">Checking payment allocations…</p>
      )}
      {audit && audit.ok && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
          <LuCircleCheck size={14} className="shrink-0" />
          <span>
            Allocation check passed — {audit.summary.payments} payments, {audit.summary.allocations}{' '}
            allocations, {audit.summary.creditNotes} credit notes and {audit.summary.bills} bills are
            consistent.
          </span>
        </div>
      )}
      {audit && !audit.ok && (
        <details className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <summary className="flex cursor-pointer items-center gap-2 font-medium">
            <LuCircleAlert size={14} className="shrink-0" />
            {audit.summary.issues} allocation issue{audit.summary.issues === 1 ? '' : 's'} found (
            {audit.summary.errors} error{audit.summary.errors === 1 ? '' : 's'},{' '}
            {audit.summary.warnings} warning{audit.summary.warnings === 1 ? '' : 's'}) — figures may
            be off until these are fixed
          </summary>
          <ul className="mt-2 space-y-1 border-t border-amber-200 pt-2 dark:border-amber-800">
            {audit.issues.map((issue) => (
              <li key={`${issue.type}-${issue.entityType}-${issue.entityId}`} className="flex gap-2">
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                    issue.severity === 'error'
                      ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                  }`}
                >
                  {issue.severity}
                </span>
                <span>
                  {issue.message}
                  {issue.reference ? ` (${issue.reference})` : ''}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-400 dark:bg-slate-800">
              <tr>
                <th className="px-4 py-2">Party</th>
                <th className="px-4 py-2">Currency</th>
                {columns.map((bucket) => (
                  <th key={bucket} className="px-4 py-2 text-right">
                    {AGED_BUCKET_LABELS[bucket]}
                  </th>
                ))}
                <th className="px-4 py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-300">
              {section?.rows.map((row) => {
                const isExpanded = expanded.has(row.key);
                return (
                  <RowPair
                    key={row.key}
                    row={row}
                    columns={columns}
                    expanded={isExpanded}
                    onToggle={() => toggleRow(row.key)}
                  />
                );
              })}
              {section && section.rows.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 3} className="px-4 py-8 text-center text-slate-400">
                    {loading
                      ? 'Loading report…'
                      : view === 'debtors'
                        ? 'No outstanding customer invoices as at this date.'
                        : 'No outstanding supplier bills as at this date.'}
                  </td>
                </tr>
              )}
              {!section && loading && (
                <tr>
                  <td colSpan={columns.length + 3} className="px-4 py-8 text-center text-slate-400">
                    Loading report…
                  </td>
                </tr>
              )}
              {!section && !loading && !error && (
                <tr>
                  <td colSpan={columns.length + 3} className="px-4 py-8 text-center text-slate-400">
                    Select a business to see its aged report.
                  </td>
                </tr>
              )}
            </tbody>
            {section && section.currencyTotals.length > 0 && (
              <tfoot className="bg-slate-50 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {section.currencyTotals.map((total) => (
                  <tr key={total.currency} className="border-t border-slate-200 dark:border-slate-700">
                    <td className="px-4 py-2" colSpan={2}>
                      Total ({total.currency})
                    </td>
                    {columns.map((bucket) => (
                      <td key={bucket} className="px-4 py-2 text-right">
                        {formatCurrency(total[bucket], total.currency)}
                      </td>
                    ))}
                    <td className="px-4 py-2 text-right">
                      {formatCurrency(total.total, total.currency)}
                    </td>
                  </tr>
                ))}
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}

function RowPair({
  row,
  columns,
  expanded,
  onToggle,
}: {
  row: AgedPartyRow;
  columns: AgedBucket[];
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <tr
        onClick={onToggle}
        className="cursor-pointer border-t border-slate-100 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-700/40"
      >
        <td className="px-4 py-2 font-medium text-slate-800 dark:text-slate-100">
          <span className="inline-flex items-center gap-1.5">
            {expanded ? <LuChevronDown size={14} /> : <LuChevronRight size={14} />}
            {row.name}
          </span>
        </td>
        <td className="px-4 py-2">{row.currency}</td>
        {columns.map((bucket) => (
          <td key={bucket} className="px-4 py-2 text-right">
            {row[bucket] !== 0 ? formatCurrency(row[bucket], row.currency) : '—'}
          </td>
        ))}
        <td className="px-4 py-2 text-right font-semibold">
          {formatCurrency(row.total, row.currency)}
        </td>
      </tr>
      {expanded && (
        <tr className="border-t border-slate-100 dark:border-slate-700">
          <td colSpan={columns.length + 3} className="px-4 py-3">
            <DocumentDetails row={row} />
          </td>
        </tr>
      )}
    </>
  );
}

export default AgedReportPage;

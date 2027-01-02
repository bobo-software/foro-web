import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { LuMail, LuPrinter } from 'react-icons/lu';
import SupplierService from '@/services/supplierService';
import { BillPaymentService } from '@/services/billService';
import { useBusinessStore } from '@/stores/data/BusinessStore';
import type { SupplierStatement } from '@/types/supplierStatement';
import { formatCurrency } from '@/utils/currency';
import { formatCalendarDate } from '@/utils/recurrence';
import type { SupplierTabProps } from './types';

export function SupplierStatementsTab({ supplier }: SupplierTabProps) {
  const business = useBusinessStore((s) => s.currentBusiness);
  const [statement, setStatement] = useState<SupplierStatement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emailing, setEmailing] = useState(false);
  const [remittingId, setRemittingId] = useState<number | null>(null);

  const loadStatement = useCallback(async () => {
    if (supplier.id == null) {
      setStatement(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const next = await SupplierService.getStatement(supplier.id);
      setStatement(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load supplier statement');
    } finally {
      setLoading(false);
    }
  }, [supplier.id]);

  useEffect(() => {
    void loadStatement();
  }, [loadStatement]);

  const balanceEntries = useMemo(
    () => Object.entries(statement?.balances ?? {}),
    [statement?.balances],
  );

  const handleEmailStatement = async () => {
    if (supplier.id == null) return;
    setEmailing(true);
    try {
      const result = await SupplierService.sendStatementEmail(supplier.id);
      toast.success(`Statement emailed to ${result.to}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to email supplier statement');
    } finally {
      setEmailing(false);
    }
  };

  const handleSendRemittance = async (paymentId: number) => {
    setRemittingId(paymentId);
    try {
      const result = await BillPaymentService.sendRemittance(paymentId);
      toast.success(`Remittance advice sent to ${result.to}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send remittance advice');
    } finally {
      setRemittingId(null);
    }
  };

  const handlePrint = () => {
    const prev = document.title;
    document.title = `supplier-statement-${supplier.name.replace(/[^\w.-]+/g, '-')}`;
    window.print();
    document.title = prev;
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800 print:hidden">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Account statement for <span className="font-medium">{supplier.name}</span> from bills
              and bill payments. Positive balance means you owe the supplier.
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Supplier email: {supplier.email || 'not set — add one in Edit to email statements or remittance advice.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleEmailStatement()}
              disabled={emailing || loading || !supplier.email}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <LuMail size={13} />
              {emailing ? 'Sending…' : 'Email statement'}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={loading || !statement}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              <LuPrinter size={13} />
              Print / Save PDF
            </button>
          </div>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        {!loading && !error && statement && (
          <div className="mt-4 flex flex-wrap gap-3">
            {balanceEntries.length === 0 ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                Account is settled — nothing owing.
              </div>
            ) : (
              balanceEntries.map(([currency, balance]) => (
                <div
                  key={currency}
                  className={`rounded-lg border px-4 py-2 text-xs ${
                    balance > 0
                      ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                  }`}
                >
                  <span className="uppercase tracking-wide text-[10px] opacity-70">
                    {balance > 0 ? 'You owe' : 'Credit balance'}
                  </span>
                  <p className="text-sm font-semibold">
                    {formatCurrency(Math.abs(balance), currency)}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading statement…</p>
      ) : statement ? (
        <div className="statement-print-root w-full max-w-[794px] mx-auto flex flex-col gap-4 print:max-w-none print:mx-0 print:gap-0">
          <div className="statement-print-page w-full min-h-[1123px] rounded-lg border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-700 dark:bg-slate-800 print:min-h-0 print:rounded-none print:border-none print:shadow-none">
            <div className="mb-4 flex items-start justify-between border-b-2 border-gray-300 pb-4 dark:border-gray-600">
              <div>
                <p className="text-sm font-bold text-gray-800 dark:text-gray-100">
                  {business?.name ?? '—'}
                </p>
                {business?.address && (
                  <p className="mt-0.5 whitespace-pre-line text-xs text-gray-500 dark:text-gray-400">
                    {business.address}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                  Supplier statement
                </p>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  Generated {formatCalendarDate(statement.generatedAt.slice(0, 10))}
                </p>
              </div>
            </div>

            <div className="mb-4 text-xs text-gray-600 dark:text-gray-300">
              <p className="mb-1 font-semibold uppercase tracking-wide text-gray-400">Supplier</p>
              <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">{supplier.name}</p>
              {supplier.address && (
                <p className="whitespace-pre-line text-gray-500 dark:text-gray-400">{supplier.address}</p>
              )}
              {supplier.vat_number && <p>VAT: {supplier.vat_number}</p>}
            </div>

            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-300 text-left uppercase tracking-wide text-gray-500 dark:border-gray-600 dark:text-gray-400">
                  <th className="py-2">Date</th>
                  <th className="py-2">Reference</th>
                  <th className="py-2">Type</th>
                  <th className="py-2 text-right">Charged</th>
                  <th className="py-2 text-right">Paid</th>
                  <th className="py-2 text-right">Balance</th>
                  <th className="py-2 print:hidden" />
                </tr>
              </thead>
              <tbody className="text-gray-700 dark:text-gray-200">
                {statement.rows.map((row) => (
                  <tr
                    key={`${row.type}-${row.paymentId ?? row.billId ?? row.reference}-${row.date}`}
                    className="border-b border-gray-100 dark:border-gray-700"
                  >
                    <td className="py-1.5 whitespace-nowrap">{formatCalendarDate(row.date)}</td>
                    <td className="py-1.5">{row.reference}</td>
                    <td className="py-1.5 capitalize">
                      {row.type === 'bill_payment' ? 'Payment' : 'Bill'}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {row.debit ? formatCurrency(row.debit, row.currency) : '—'}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {row.credit ? formatCurrency(row.credit, row.currency) : '—'}
                    </td>
                    <td className="py-1.5 text-right font-medium tabular-nums">
                      {formatCurrency(row.balance, row.currency)}
                    </td>
                    <td className="py-1.5 text-right print:hidden">
                      {row.type === 'bill_payment' && row.paymentId != null && (
                        <button
                          type="button"
                          onClick={() => void handleSendRemittance(row.paymentId!)}
                          disabled={remittingId === row.paymentId || !supplier.email}
                          className="rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-600 dark:text-indigo-400"
                        >
                          {remittingId === row.paymentId ? 'Sending…' : 'Remittance'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {statement.rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-400">
                      No bills or payments recorded for this supplier yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="mt-6 flex justify-end">
              <div className="min-w-[220px] space-y-1 text-xs">
                {balanceEntries.length === 0 ? (
                  <p className="text-right font-semibold text-gray-700 dark:text-gray-200">
                    Balance owing: {formatCurrency(0)}
                  </p>
                ) : (
                  balanceEntries.map(([currency, balance]) => (
                    <p
                      key={currency}
                      className="flex justify-between gap-4 font-semibold text-gray-800 dark:text-gray-100"
                    >
                      <span>Balance owing ({currency})</span>
                      <span>{formatCurrency(balance, currency)}</span>
                    </p>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default SupplierStatementsTab;

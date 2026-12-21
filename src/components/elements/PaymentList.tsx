import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AppDataTable,
  type AppDataTableColumn,
} from '@/components/elements/AppDataTable';
import {
  TableCount,
  TableCreateButton,
  TableSearchInput,
  TableToolbarEnd,
  TableToolbarStart,
  matchesSearch,
} from '@/components/elements/AppTableToolbar';
import type { Payment } from '../../types/payment';
import { PAYMENT_METHODS } from '../../types/payment';
import PaymentService from '../../services/paymentService';
import StorageService from '../../services/storageService';
import { formatCurrency } from '../../utils/currency';
import { toCalendarDate } from '../../utils/recurrence';
import { useBusinessStore } from '../../stores/data/BusinessStore';

function formatDate(dateString: string) {
  const date = toCalendarDate(dateString);
  if (!date) return dateString;
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', { timeZone: 'UTC' });
}

function paymentMethodLabel(value: string | undefined) {
  const method = PAYMENT_METHODS.find((item) => item.value === value);
  return method?.label ?? value ?? '—';
}

export function PaymentList() {
  const [searchParams] = useSearchParams();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const businessId = useBusinessStore((s) => s.currentBusiness?.id);
  const projectIdParam = searchParams.get('project_id');
  const projectId = projectIdParam ? Number(projectIdParam) : undefined;

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const where: Record<string, unknown> = {};
      if (businessId != null) where.business_id = businessId;
      if (projectId != null && Number.isFinite(projectId)) where.project_id = projectId;
      const data = await PaymentService.findAll({
        where: Object.keys(where).length > 0 ? where : undefined,
        orderBy: 'date',
        orderDirection: 'DESC',
      });
      setPayments(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load payments');
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, [businessId, projectId]);

  useEffect(() => {
    void fetchPayments();
  }, [fetchPayments]);

  const handleViewProof = useCallback(async (payment: Payment) => {
    if (!payment.attachment_url || payment.id == null) return;
    setDownloadingId(payment.id);
    try {
      const url = await StorageService.getFileDownloadUrl(payment.attachment_url);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch {
      setError('Failed to open proof of payment');
    } finally {
      setDownloadingId(null);
    }
  }, []);

  const filteredPayments = useMemo(
    () =>
      payments.filter((payment) =>
        matchesSearch(search, [
          payment.customer_name,
          payment.reference,
          payment.currency,
          paymentMethodLabel(payment.payment_method),
          formatDate(payment.date),
        ]),
      ),
    [payments, search],
  );

  const columns = useMemo<AppDataTableColumn<Payment>[]>(
    () => [
      {
        id: 'customer',
        header: 'Company',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100',
        render: (row) => row.customer_name,
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'right',
        cellClassName: 'font-medium text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap',
        render: (row) => formatCurrency(Number(row.amount), row.currency),
      },
      {
        id: 'currency',
        header: 'Currency',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) => row.currency ?? '—',
      },
      {
        id: 'date',
        header: 'Date',
        cellClassName: 'text-slate-600 dark:text-slate-300 whitespace-nowrap',
        render: (row) => formatDate(row.date),
      },
      {
        id: 'method',
        header: 'Method',
        cellClassName: 'text-slate-600 dark:text-slate-300',
        render: (row) => paymentMethodLabel(row.payment_method),
      },
      {
        id: 'reference',
        header: 'Reference',
        cellClassName: 'text-slate-500 dark:text-slate-400 max-w-xs truncate',
        render: (row) => row.reference?.trim() || '—',
      },
      {
        id: 'proof',
        header: 'Proof',
        render: (row) =>
          row.attachment_url ? (
            <button
              type="button"
              onClick={() => void handleViewProof(row)}
              disabled={downloadingId === row.id}
              className="cursor-pointer text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 underline disabled:opacity-50"
            >
              {downloadingId === row.id ? 'Opening…' : 'View'}
            </button>
          ) : (
            <span className="text-slate-300 dark:text-slate-600">—</span>
          ),
      },
    ],
    [downloadingId, handleViewProof],
  );

  return (
    <AppDataTable<Payment>
      toolbar={
          <>
            <TableToolbarStart>
              <TableSearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search customer, reference, method…"
                ariaLabel="Search payments"
              />
            </TableToolbarStart>
            <TableToolbarEnd>
              <TableCount count={filteredPayments.length} noun="payment" loading={loading} />
              <TableCreateButton to="/app/finance/payments/create" label="Record payment" />
            </TableToolbarEnd>
          </>
        }
        columns={columns}
        data={filteredPayments}
        getMonthDate={(row) => row.date}
        getRowKey={(row, index) => row.id ?? `payment-${index}`}
        loading={loading}
        error={error}
      emptyMessage={search.trim() ? 'No payments match your search.' : 'No payments yet.'}
      pageSize={20}
    />
  );
}

export default PaymentList;

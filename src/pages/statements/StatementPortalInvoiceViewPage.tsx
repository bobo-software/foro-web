import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { usePortalNoIndex } from '@/hooks/usePortalNoIndex';
import { ThemeToggleButton } from '@/components/elements/ThemeToggleButton';
import StatementPortalService, {
  type StatementPortalPaymentInfo,
} from '@/services/statementPortalService';
import type { BankingDetails } from '@/types/bankingDetails';
import type { Business } from '@/types/business';
import type { Invoice, InvoiceItem } from '@/types/invoice';
import { DocumentSheet } from '@/components/elements/DocumentSheet';
import { generateInvoicePdf } from '@/utils/invoicePdf';
import { isCreditNoteInvoice } from '@/utils/invoiceLedger';
import { formatCurrency } from '@/utils/currency';

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString(undefined, { dateStyle: 'long' });
}

export function StatementPortalInvoiceViewPage() {
  usePortalNoIndex();
  const navigate = useNavigate();
  const { companyId: companyIdParam, invoiceId: invoiceIdParam } = useParams<{
    companyId: string;
    invoiceId: string;
  }>();
  const companyId = Number(companyIdParam);
  const invoiceId = Number(invoiceIdParam);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [lineItems, setLineItems] = useState<InvoiceItem[]>([]);
  const [business, setBusiness] = useState<Business | null>(null);
  const [bankingDetails, setBankingDetails] = useState<BankingDetails | null>(null);
  const [payment, setPayment] = useState<StatementPortalPaymentInfo | null>(null);
  const [paying, setPaying] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<{
    kind: 'success' | 'error' | 'pending';
    text: string;
  } | null>(null);
  const [searchParams] = useSearchParams();
  const returnReference = searchParams.get('reference') ?? searchParams.get('trxref');

  const loadInvoice = useCallback(async () => {
    const result = await StatementPortalService.getInvoice(companyId, invoiceId);
    setInvoice(result.invoice);
    setLineItems(result.lineItems);
    setBusiness(result.business);
    setBankingDetails(result.bankingDetails);
    setPayment(result.payment);
  }, [companyId, invoiceId]);

  useEffect(() => {
    if (!StatementPortalService.hasSession()) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadInvoice()
      .catch((err: unknown) => {
        if (cancelled) return;
        const status = (err as { status?: number })?.status;
        if (status === 401) {
          navigate('/statements');
        } else {
          setError('This invoice is not available.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadInvoice, navigate]);

  useEffect(() => {
    if (!returnReference || !invoice) return;
    let cancelled = false;
    setPaymentNotice({ kind: 'pending', text: 'Confirming your payment with Paystack…' });
    StatementPortalService.verifyInvoicePayment(companyId, invoiceId, returnReference)
      .then(async (result) => {
        if (cancelled) return;
        if (result.status === 'success') {
          setPaymentNotice({ kind: 'success', text: 'Payment received — thank you!' });
          await loadInvoice();
        } else if (result.status === 'failed') {
          setPaymentNotice({
            kind: 'error',
            text: 'That payment was not completed. You can try again below.',
          });
        } else {
          setPaymentNotice({
            kind: 'pending',
            text: 'Payment is still pending confirmation. Refresh this page in a moment.',
          });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setPaymentNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Could not verify the payment.',
        });
      });
    return () => {
      cancelled = true;
    };
  }, [returnReference, invoice, companyId, invoiceId, loadInvoice]);

  const handlePayOnline = async () => {
    setPaying(true);
    setPaymentNotice(null);
    try {
      const checkout = await StatementPortalService.createInvoicePayment(companyId, invoiceId);
      window.location.assign(checkout.authorizationUrl);
    } catch (err) {
      setPaymentNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not start the online payment.',
      });
      setPaying(false);
    }
  };

  const handleDownloadPdf = useCallback(async () => {
    if (!invoice) return;
    await generateInvoicePdf(invoice, lineItems, business);
  }, [invoice, lineItems, business]);

  if (!StatementPortalService.hasSession()) {
    return <Navigate to="/statements" replace />;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading invoice…</p>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
        <p className="text-slate-700 dark:text-slate-200 text-center max-w-md text-sm">{error ?? 'Not available.'}</p>
        <Link to={`/statements/${companyId}`} className="mt-6 text-indigo-600 dark:text-indigo-400 hover:underline text-sm">
          Back to statement
        </Link>
      </div>
    );
  }

  const isCn = isCreditNoteInvoice(invoice);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 print:bg-white print:text-black">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur print:hidden">
        <div className="max-w-3xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to={`/statements/${companyId}`} className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline">
              ← Back to statement
            </Link>
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
              {isCn ? 'Credit note' : 'Invoice'} {invoice.invoice_number}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!isCn && payment?.payable && (
              <button
                type="button"
                onClick={() => void handlePayOnline()}
                disabled={paying}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {paying
                  ? 'Opening Paystack…'
                  : `Pay ${formatCurrency(payment.amountOutstanding, payment.currency)} online`}
              </button>
            )}
            <ThemeToggleButton />
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              className="rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              Download PDF
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {paymentNotice && (
          <div
            className={`mb-4 rounded-lg border px-4 py-2 text-sm ${
              paymentNotice.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                : paymentNotice.kind === 'error'
                  ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200'
                  : 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200'
            }`}
          >
            {paymentNotice.text}
          </div>
        )}
        {!isCn && payment && !payment.payable && payment.amountOutstanding > 0 && !payment.paystackEnabled && (
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Online card payment is not enabled by this business. Use the banking details on the invoice.
          </p>
        )}
        <DocumentSheet
          business={business}
          bankingDetails={bankingDetails}
          dateLine={`Issued ${formatDate(invoice.issue_date)} · Due ${formatDate(invoice.due_date)}`}
          status={invoice.status}
          customerName={invoice.customer_name}
          customerAddress={invoice.customer_address}
          lines={lineItems}
          subtotal={Number(invoice.subtotal) || 0}
          taxRate={invoice.tax_rate}
          currency={invoice.currency}
          notes={invoice.notes}
        />
      </main>
    </div>
  );
}

export default StatementPortalInvoiceViewPage;

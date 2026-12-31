import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowRight, LuDownload, LuPlus, LuTrash2 } from 'react-icons/lu';
import { MarketingLayout } from './MarketingLayout';
import { usePageSeo } from '@/hooks/usePageSeo';
import {
  calculateInvoiceTemplateTotals,
  formatZarTool,
  type InvoiceTemplateLine,
} from '@/utils/publicTools';
import { trackEvent, trackOnce } from '@/utils/analytics';

const VAT_RATE = 15;

interface EditableLine extends InvoiceTemplateLine {
  id: number;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatDateLabel(isoDate: string): string {
  if (!isoDate) return '—';
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-ZA', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

let nextLineId = 2;

export function InvoiceGeneratorPage() {
  const [businessName, setBusinessName] = useState('');
  const [businessDetails, setBusinessDetails] = useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientDetails, setClientDetails] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('INV-0001');
  const [issueDate, setIssueDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(() => addDaysIso(todayIso(), 30));
  const [notes, setNotes] = useState('Payment is due within 30 days. EFT preferred.');
  const [addVat, setAddVat] = useState(false);
  const [lines, setLines] = useState<EditableLine[]>([
    { id: 1, description: '', quantity: 1, unitPrice: 0 },
  ]);
  const [downloading, setDownloading] = useState(false);

  usePageSeo({
    title: 'Free Invoice Template South Africa — Download PDF | Foro',
    description:
      'Create a free South African invoice and download it as a PDF. Add your business details, line items and optional 15% VAT — no signup required.',
    path: '/tools/invoice-generator',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'What should a South African invoice include?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Include your business name and address, a unique invoice number, the invoice date, your client’s name and address, a description of the goods or services, quantities, prices, the total and any VAT. VAT vendors must label it “Tax Invoice” and show their VAT number.',
          },
        },
        {
          '@type': 'Question',
          name: 'Is this invoice template free?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. You can fill in the template and download a PDF for free, with no account required. Your details stay in your browser and are not uploaded.',
          },
        },
        {
          '@type': 'Question',
          name: 'How do I add VAT to the invoice?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Tick the “Add 15% VAT” box. The template calculates the VAT from the subtotal and shows the VAT-exclusive amount, VAT and total on the PDF.',
          },
        },
      ],
    },
  });

  useEffect(() => {
    trackOnce('invoice_generator_viewed', 'tool_viewed', { tool: 'invoice_generator' });
  }, []);

  const totals = useMemo(
    () => calculateInvoiceTemplateTotals(lines, addVat, VAT_RATE),
    [lines, addVat],
  );

  const updateLine = (id: number, patch: Partial<EditableLine>) => {
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };

  const addLine = () => {
    setLines((current) => [...current, { id: nextLineId++, description: '', quantity: 1, unitPrice: 0 }]);
  };

  const removeLine = (id: number) => {
    setLines((current) => (current.length <= 1 ? current : current.filter((line) => line.id !== id)));
  };

  const handleDownload = async (e: FormEvent) => {
    e.preventDefault();
    if (!businessName.trim() || !clientName.trim()) {
      toast.error('Add your business name and your client’s name first');
      return;
    }
    const usedLines = lines.filter(
      (line) => line.description.trim() || line.quantity * line.unitPrice > 0,
    );
    if (usedLines.length === 0) {
      toast.error('Add at least one line item with a description or price');
      return;
    }

    setDownloading(true);
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'pt', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 48;
      let y = 56;

      const ensureSpace = (needed: number) => {
        if (y + needed > pageHeight - 56) {
          doc.addPage();
          y = 56;
        }
      };

      // Header
      doc.setTextColor(17, 24, 39);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.text('INVOICE', margin, y);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(`Invoice number: ${invoiceNumber || 'INV-0001'}`, pageWidth - margin, y - 14, { align: 'right' });
      if (addVat) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(79, 70, 229);
        doc.text('TAX INVOICE', pageWidth - margin, y, { align: 'right' });
      }

      y += 26;
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y, pageWidth - margin, y);
      y += 22;

      // Parties
      const colRight = margin + (pageWidth - margin * 2) / 2 + 12;
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('FROM', margin, y);
      doc.text('BILL TO', colRight, y);
      y += 14;
      doc.setTextColor(17, 24, 39);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(businessName.trim().slice(0, 60), margin, y);
      doc.text(clientName.trim().slice(0, 60), colRight, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      let leftY = y + 14;
      const supplierLines = [businessDetails.trim(), vatNumber.trim() ? `VAT No: ${vatNumber.trim()}` : '']
        .filter(Boolean)
        .join('\n')
        .split('\n');
      for (const line of supplierLines) {
        const wrapped = doc.splitTextToSize(line, (pageWidth - margin * 2) / 2 - 16);
        for (const w of wrapped) {
          doc.text(w, margin, leftY);
          leftY += 12;
        }
      }
      let rightY = y + 14;
      for (const line of clientDetails.split('\n').filter(Boolean)) {
        const wrapped = doc.splitTextToSize(line, (pageWidth - margin * 2) / 2 - 16);
        for (const w of wrapped) {
          doc.text(w, colRight, rightY);
          rightY += 12;
        }
      }
      y = Math.max(leftY, rightY) + 8;

      doc.setFontSize(9.5);
      doc.setTextColor(71, 85, 105);
      doc.text(`Issue date: ${formatDateLabel(issueDate)}`, margin, y);
      doc.text(`Due date: ${formatDateLabel(dueDate)}`, margin + 170, y);
      y += 26;

      // Table header
      ensureSpace(40);
      const tableRight = pageWidth - margin;
      const qtyX = margin + 300;
      const priceX = margin + 390;
      doc.setFillColor(241, 245, 249);
      doc.rect(margin, y - 14, tableRight - margin, 24, 'F');
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text('DESCRIPTION', margin + 8, y + 2);
      doc.text('QTY', qtyX, y + 2, { align: 'right' });
      doc.text('UNIT PRICE', priceX, y + 2, { align: 'right' });
      doc.text('AMOUNT', tableRight - 8, y + 2, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      y += 28;

      doc.setTextColor(17, 24, 39);
      doc.setFontSize(10);
      for (const line of usedLines) {
        const description = line.description.trim() || 'Item';
        const wrapped = doc.splitTextToSize(description, 260);
        const rowHeight = Math.max(wrapped.length * 13, 18);
        ensureSpace(rowHeight + 10);
        doc.text(wrapped, margin + 8, y);
        const qty = Number.isFinite(line.quantity) ? line.quantity : 0;
        const unitPrice = Number.isFinite(line.unitPrice) ? line.unitPrice : 0;
        doc.text(String(qty), qtyX, y, { align: 'right' });
        doc.text(formatZarTool(unitPrice), priceX, y, { align: 'right' });
        doc.text(formatZarTool(qty * unitPrice), tableRight - 8, y, { align: 'right' });
        y += rowHeight + 8;
        doc.setDrawColor(241, 245, 249);
        doc.line(margin, y - 12, tableRight, y - 12);
      }

      // Totals
      y += 8;
      ensureSpace(100);
      const totalsLabelX = pageWidth - margin - 190;
      const totalsValueX = tableRight - 8;
      doc.setFontSize(10);
      doc.setTextColor(71, 85, 105);
      doc.text('Subtotal', totalsLabelX, y);
      doc.text(formatZarTool(totals.subtotal), totalsValueX, y, { align: 'right' });
      y += 16;
      if (addVat) {
        doc.text(`VAT (${VAT_RATE}%)`, totalsLabelX, y);
        doc.text(formatZarTool(totals.vat), totalsValueX, y, { align: 'right' });
        y += 16;
      }
      doc.setDrawColor(203, 213, 225);
      doc.line(totalsLabelX, y - 4, totalsValueX, y - 4);
      y += 10;
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(17, 24, 39);
      doc.text('Total', totalsLabelX, y);
      doc.text(formatZarTool(totals.total), totalsValueX, y, { align: 'right' });

      if (notes.trim()) {
        y += 32;
        ensureSpace(50);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text('NOTES', margin, y);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(71, 85, 105);
        const wrappedNotes = doc.splitTextToSize(notes.trim(), pageWidth - margin * 2);
        for (const w of wrappedNotes) {
          ensureSpace(14);
          doc.text(w, margin, y + 14);
          y += 12;
        }
      }

      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text('Created with the free Foro invoice template · foro.co.za', margin, pageHeight - 28);

      const safeNumber = (invoiceNumber || 'INV-0001').replace(/[^a-z0-9._-]+/gi, '-');
      doc.save(`invoice-${safeNumber}.pdf`);
      trackEvent('invoice_template_downloaded', {
        with_vat: addVat,
        line_count: usedLines.length,
      });
      toast.success('Invoice PDF downloaded');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create the PDF';
      toast.error(message);
    } finally {
      setDownloading(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white';

  return (
    <MarketingLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
          Free tool · No signup required
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Free invoice template for South African businesses
        </h1>
        <p className="mt-3 max-w-3xl text-lg text-slate-600 dark:text-slate-400">
          Fill in your details and line items, add VAT if you’re VAT-registered, and download a clean PDF
          invoice. Your details stay in your browser — nothing is uploaded.
        </p>

        <form onSubmit={handleDownload} className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Your business
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="inv-business" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Business name *
                  </label>
                  <input
                    id="inv-business"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Acme Trading (Pty) Ltd"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="inv-vat" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    VAT number (optional)
                  </label>
                  <input
                    id="inv-vat"
                    value={vatNumber}
                    onChange={(e) => setVatNumber(e.target.value)}
                    placeholder="4123456789"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="inv-business-details" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Address / email / phone
                  </label>
                  <textarea
                    id="inv-business-details"
                    rows={2}
                    value={businessDetails}
                    onChange={(e) => setBusinessDetails(e.target.value)}
                    placeholder="12 Long Street, Cape Town&#10;hello@acme.co.za"
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Bill to
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="inv-client" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Client name *
                  </label>
                  <input
                    id="inv-client"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Client Business"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="inv-details" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Client address / email
                  </label>
                  <input
                    id="inv-details"
                    value={clientDetails}
                    onChange={(e) => setClientDetails(e.target.value)}
                    placeholder="client@email.co.za"
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="inv-number" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Invoice number
                  </label>
                  <input id="inv-number" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="inv-issue" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Issue date
                  </label>
                  <input id="inv-issue" type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="inv-due" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Due date
                  </label>
                  <input id="inv-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
                </div>
              </div>

              <div className="space-y-3">
                {lines.map((line, index) => {
                  const lineTotal = (Number(line.quantity) || 0) * (Number(line.unitPrice) || 0);
                  return (
                    <div key={line.id} className="grid grid-cols-12 items-end gap-2">
                      <div className="col-span-12 sm:col-span-6">
                        <label htmlFor={`inv-line-desc-${line.id}`} className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                          {index === 0 ? 'Description' : `Description ${index + 1}`} *
                        </label>
                        <input
                          id={`inv-line-desc-${line.id}`}
                          value={line.description}
                          onChange={(e) => updateLine(line.id, { description: e.target.value })}
                          placeholder="Website design / consulting / goods"
                          className={inputClass}
                        />
                      </div>
                      <div className="col-span-3 sm:col-span-2">
                        <label htmlFor={`inv-line-qty-${line.id}`} className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Qty
                        </label>
                        <input
                          id={`inv-line-qty-${line.id}`}
                          type="number"
                          min={0}
                          step="any"
                          value={line.quantity}
                          onChange={(e) => updateLine(line.id, { quantity: Number(e.target.value) })}
                          className={inputClass}
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <label htmlFor={`inv-line-price-${line.id}`} className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                          Unit price
                        </label>
                        <input
                          id={`inv-line-price-${line.id}`}
                          type="number"
                          min={0}
                          step="0.01"
                          value={line.unitPrice}
                          onChange={(e) => updateLine(line.id, { unitPrice: Number(e.target.value) })}
                          className={inputClass}
                        />
                      </div>
                      <div className="col-span-5 sm:col-span-2">
                        <span className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">Line total</span>
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {formatZarTool(lineTotal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeLine(line.id)}
                            disabled={lines.length <= 1}
                            aria-label={`Remove line ${index + 1}`}
                            className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 dark:hover:bg-red-950/40"
                          >
                            <LuTrash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={addLine}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <LuPlus size={15} /> Add line item
              </button>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={addVat}
                    onChange={(e) => setAddVat(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>
                    Add {VAT_RATE}% VAT
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Only tick this if you’re a registered VAT vendor.
                    </span>
                  </span>
                </label>
                <div>
                  <label htmlFor="inv-notes" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Notes / payment terms
                  </label>
                  <textarea
                    id="inv-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </section>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5 shadow-sm dark:border-indigo-900/60 dark:bg-indigo-950/30">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                Invoice summary
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-600 dark:text-slate-400">Subtotal</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{formatZarTool(totals.subtotal)}</dd>
                </div>
                {addVat && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-600 dark:text-slate-400">VAT ({VAT_RATE}%)</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white">{formatZarTool(totals.vat)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3 border-t border-indigo-200 pt-3 dark:border-indigo-900/60">
                  <dt className="font-semibold text-indigo-800 dark:text-indigo-200">Total</dt>
                  <dd className="text-xl font-extrabold text-indigo-700 dark:text-indigo-300">{formatZarTool(totals.total)}</dd>
                </div>
              </dl>

              <button
                type="submit"
                disabled={downloading}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 hover:bg-indigo-500 disabled:opacity-60"
              >
                <LuDownload size={16} />
                {downloading ? 'Creating PDF…' : 'Download PDF invoice'}
              </button>
              <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
                Free · No signup · Nothing leaves your browser
              </p>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="font-semibold text-slate-900 dark:text-white">Want Foro to number, send and track it for you?</p>
              <p className="mt-1 text-slate-600 dark:text-slate-400">
                Create quotes, invoices, payments and statements in one place — free to start.
              </p>
              <Link
                to="/register"
                onClick={() => trackEvent('cta_clicked', { location: 'invoice_generator', label: 'Start free' })}
                className="mt-3 inline-flex items-center gap-1.5 font-semibold text-indigo-700 no-underline hover:text-indigo-600 dark:text-indigo-300"
              >
                Try Foro free <LuArrowRight size={15} />
              </Link>
            </div>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="font-semibold text-slate-900 dark:text-white">Helpful reading</p>
              <ul className="mt-2 space-y-2 text-slate-600 dark:text-slate-400">
                <li>
                  <Link to="/guides/how-to-create-an-invoice-south-africa" className="text-indigo-700 no-underline hover:underline dark:text-indigo-300">
                    How to create an invoice in South Africa
                  </Link>
                </li>
                <li>
                  <Link to="/tools/vat-calculator" className="text-indigo-700 no-underline hover:underline dark:text-indigo-300">
                    VAT calculator
                  </Link>
                </li>
              </ul>
            </div>
          </aside>
        </form>
      </div>
    </MarketingLayout>
  );
}

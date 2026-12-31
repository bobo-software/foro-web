import { Link } from 'react-router-dom';
import { LuArrowRight, LuCheck } from 'react-icons/lu';
import { MarketingLayout } from './MarketingLayout';
import { usePageSeo } from '@/hooks/usePageSeo';
import { trackEvent } from '@/utils/analytics';

const CHECKLIST = [
  'The words “Invoice” or “Tax Invoice” at the top',
  'Your business name, address and contact details',
  'Your VAT number if you are a registered VAT vendor',
  'A unique, sequential invoice number',
  'The invoice date and payment due date',
  'Your client’s name, address and email',
  'A clear description of the goods or services',
  'Quantity, unit price and line totals',
  'The VAT rate and VAT amount (if VAT applies)',
  'The total amount due and how to pay',
];

export function GuideInvoiceSouthAfricaPage() {
  usePageSeo({
    title: 'How to Create an Invoice in South Africa (Free Template) | Foro',
    description:
      'A practical guide to creating an invoice in South Africa: what to include, when to use a tax invoice, VAT at 15%, numbering, payment terms and a free PDF invoice template.',
    path: '/guides/how-to-create-an-invoice-south-africa',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'How to create an invoice in South Africa',
      description:
        'What to include on a South African invoice, when to use a tax invoice, how VAT works and how to get paid faster.',
      author: { '@type': 'Organization', name: 'Foro' },
      publisher: { '@type': 'Organization', name: 'Foro' },
      mainEntityOfPage: 'https://foro.co.za/guides/how-to-create-an-invoice-south-africa',
    },
  });

  return (
    <MarketingLayout>
      <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
          Guide · South Africa
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          How to create an invoice in South Africa
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-600 dark:text-slate-400">
          A clear invoice gets you paid faster and keeps your records in order. Here’s what to put on a
          South African invoice, when it needs to be a tax invoice, and how to create one for free.
        </p>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">What to include on an invoice</h2>
          <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {CHECKLIST.map((item) => (
              <li key={item} className="flex gap-2">
                <LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-8 space-y-6 text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
          <section>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Tax invoice vs normal invoice</h2>
            <p className="mt-2">
              If your business is registered for VAT, you generally need to issue a <strong>tax invoice</strong>{' '}
              that clearly shows the words “Tax Invoice”, your VAT number and the VAT charged. If you are not
              VAT-registered, a normal invoice without VAT is usually used — don’t charge or display VAT unless
              you are registered.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">How VAT works on an invoice</h2>
            <p className="mt-2">
              The standard VAT rate in South Africa is 15%. Most invoices show line prices excluding VAT, then
              add the VAT amount before the final total. If you quote customers VAT-inclusive prices, make sure
              the invoice clearly shows the VAT portion inside the total.
            </p>
            <p className="mt-2">
              Not sure of the numbers? Use our free{' '}
              <Link to="/tools/vat-calculator" className="font-semibold text-indigo-700 no-underline hover:underline dark:text-indigo-300">
                VAT calculator
              </Link>{' '}
              to add or remove 15% VAT.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Number and keep every invoice</h2>
            <p className="mt-2">
              Give every invoice a unique, sequential number (for example INV-0001, INV-0002) so you can track
              payments and avoid duplicates. Keep copies of invoices and proof of payment with your business
              records — SARS generally expects tax records to be kept for five years.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Set clear payment terms</h2>
            <p className="mt-2">
              State when payment is due (for example “Due within 30 days”), how the client should pay (EFT
              details or an online payment link), and who to contact with questions. Send the invoice as a PDF
              or share an online link as soon as the work is delivered, then follow up politely when it becomes
              overdue.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Common invoice mistakes to avoid</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Missing or repeating invoice numbers</li>
              <li>Charging VAT without being a registered VAT vendor</li>
              <li>Forgetting the due date or payment details</li>
              <li>Vague line descriptions that the client disputes later</li>
              <li>Not keeping a copy for your records</li>
            </ul>
          </section>
        </div>

        <div className="mt-10 rounded-2xl bg-[linear-gradient(120deg,#4f46e5,#7c3aed,#4338ca,#6366f1)] p-8 text-center">
          <h2 className="text-2xl font-bold text-white">Create your next invoice for free</h2>
          <p className="mx-auto mt-2 max-w-xl text-indigo-100">
            Download a PDF with our free invoice template, or use Foro to create, send and track invoices,
            quotes, payments and client statements in one place.
          </p>
          <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/tools/invoice-generator"
              onClick={() => trackEvent('cta_clicked', { location: 'guide_invoice', label: 'Free invoice template' })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-700 no-underline hover:bg-indigo-50"
            >
              Open the free invoice template <LuArrowRight size={15} />
            </Link>
            <Link
              to="/register"
              onClick={() => trackEvent('cta_clicked', { location: 'guide_invoice', label: 'Start free on Foro' })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/40 px-5 py-3 text-sm font-semibold text-white no-underline hover:bg-white/10"
            >
              Start free on Foro <LuArrowRight size={15} />
            </Link>
          </div>
        </div>

        <p className="mt-6 text-xs text-slate-500 dark:text-slate-500">
          This guide is general information, not tax or legal advice. VAT treatment and record-keeping rules can
          depend on your business — confirm with a registered tax practitioner or accountant.
        </p>
      </article>
    </MarketingLayout>
  );
}

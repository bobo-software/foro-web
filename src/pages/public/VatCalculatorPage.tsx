import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { LuArrowRight, LuCheck, LuCopy } from 'react-icons/lu';
import { MarketingLayout } from './MarketingLayout';
import { usePageSeo } from '@/hooks/usePageSeo';
import { calculateVat, formatZarTool, type VatMode } from '@/utils/publicTools';
import { trackEvent, trackOnce } from '@/utils/analytics';

const FAQS = [
  {
    question: 'What is the VAT rate in South Africa?',
    answer:
      'The standard VAT rate in South Africa is 15%. Some supplies are zero-rated or exempt, so always check your specific situation or ask your accountant.',
  },
  {
    question: 'How do I add VAT to an amount?',
    answer:
      'Multiply the VAT-exclusive amount by 15% (0.15) to get the VAT, then add it to the original amount. For example, R100 excluding VAT is R115 including VAT.',
  },
  {
    question: 'How do I remove VAT from an inclusive amount?',
    answer:
      'Divide the VAT-inclusive amount by 1.15 to get the amount excluding VAT, then subtract that from the inclusive amount to get the VAT portion. For example, R115 including VAT is R100 excluding VAT plus R15 VAT.',
  },
];

export function VatCalculatorPage() {
  const [amount, setAmount] = useState('1000');
  const [rate, setRate] = useState('15');
  const [mode, setMode] = useState<VatMode>('add');

  usePageSeo({
    title: 'VAT Calculator South Africa (15%) — Add or Remove VAT | Foro',
    description:
      'Free South African VAT calculator. Add or remove 15% VAT from any amount in rand and see the VAT-exclusive, VAT and VAT-inclusive totals instantly.',
    path: '/tools/vat-calculator',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    },
  });

  useEffect(() => {
    trackOnce('vat_calculator_viewed', 'tool_viewed', { tool: 'vat_calculator' });
  }, []);

  const parsedAmount = Number(amount.replace(/[^0-9.]/g, ''));
  const parsedRate = Number(rate.replace(/[^0-9.]/g, ''));
  const result = useMemo(
    () => calculateVat(parsedAmount, parsedRate, mode),
    [parsedAmount, parsedRate, mode],
  );

  const handleCopy = async () => {
    const summary =
      mode === 'add'
        ? `Excluding VAT: ${formatZarTool(result.excl)} | VAT (${parsedRate || 0}%): ${formatZarTool(result.vat)} | Including VAT: ${formatZarTool(result.incl)}`
        : `Including VAT: ${formatZarTool(result.incl)} | VAT (${parsedRate || 0}%): ${formatZarTool(result.vat)} | Excluding VAT: ${formatZarTool(result.excl)}`;
    try {
      await navigator.clipboard.writeText(summary);
      toast.success('Calculation copied');
      trackEvent('vat_calculator_copied', { mode, rate: parsedRate || 0 });
    } catch {
      toast.error('Could not copy — select and copy the values manually');
    }
  };

  return (
    <MarketingLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
          Free tool · South Africa
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          VAT calculator
        </h1>
        <p className="mt-3 max-w-2xl text-lg text-slate-600 dark:text-slate-400">
          Add or remove South African VAT from any rand amount. The standard VAT rate is 15%, and you can
          change it below if you need another rate.
        </p>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="VAT calculation mode">
              {(
                [
                  { id: 'add', label: 'Add VAT' },
                  { id: 'remove', label: 'Remove VAT' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setMode(option.id)}
                  aria-pressed={mode === option.id}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    mode === option.id
                      ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <label htmlFor="vat-amount" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  {mode === 'add' ? 'Amount excluding VAT (R)' : 'Amount including VAT (R)'}
                </label>
                <input
                  id="vat-amount"
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-lg font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div>
                <label htmlFor="vat-rate" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                  VAT rate (%)
                </label>
                <input
                  id="vat-rate"
                  type="text"
                  inputMode="decimal"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  className="w-32 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <span className="ml-3 text-sm text-slate-500 dark:text-slate-400">Standard SA rate: 15%</span>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 shadow-sm dark:border-indigo-900/60 dark:bg-indigo-950/30" aria-live="polite">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
              Result
            </h2>
            <dl className="mt-5 space-y-4">
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-sm text-slate-600 dark:text-slate-400">Excluding VAT</dt>
                <dd className="text-lg font-semibold text-slate-900 dark:text-white">{formatZarTool(result.excl)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt className="text-sm text-slate-600 dark:text-slate-400">VAT ({parsedRate || 0}%)</dt>
                <dd className="text-lg font-semibold text-slate-900 dark:text-white">{formatZarTool(result.vat)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-t border-indigo-200 pt-4 dark:border-indigo-900/60">
                <dt className="font-semibold text-indigo-800 dark:text-indigo-200">Including VAT</dt>
                <dd className="text-2xl font-extrabold tracking-tight text-indigo-700 dark:text-indigo-300">
                  {formatZarTool(result.incl)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-300 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300 dark:hover:bg-slate-800"
            >
              <LuCopy size={15} />
              Copy calculation
            </button>

            <div className="mt-6 rounded-xl border border-indigo-200 bg-white/70 p-4 text-sm dark:border-indigo-900/60 dark:bg-slate-950/40">
              <p className="font-semibold text-slate-900 dark:text-white">Need VAT-ready invoices?</p>
              <p className="mt-1 text-slate-600 dark:text-slate-400">
                Foro creates quotes, VAT-ready invoices, payments and client statements for South African
                small businesses. Start free — no card required.
              </p>
              <Link
                to="/register"
                onClick={() => trackEvent('cta_clicked', { location: 'vat_calculator', label: 'Start free' })}
                className="mt-3 inline-flex items-center gap-1.5 font-semibold text-indigo-700 no-underline hover:text-indigo-600 dark:text-indigo-300"
              >
                Try Foro free <LuArrowRight size={15} />
              </Link>
            </div>
          </section>
        </div>

        <section className="mt-12 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">How VAT is calculated in South Africa</h2>
          <ul className="mt-4 space-y-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            <li className="flex gap-2">
              <LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <span><strong>Adding VAT:</strong> VAT = amount excluding VAT × 15%; total = amount + VAT.</span>
            </li>
            <li className="flex gap-2">
              <LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <span><strong>Removing VAT:</strong> amount excluding VAT = inclusive amount ÷ 1.15; VAT = inclusive amount − exclusive amount.</span>
            </li>
            <li className="flex gap-2">
              <LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <span>VAT vendors must issue tax invoices showing their VAT number, invoice number, date, line items and VAT amount.</span>
            </li>
          </ul>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-500">
            This calculator is a quick estimation tool, not tax advice. Always confirm your VAT treatment
            with a registered tax practitioner or accountant.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="mb-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">VAT questions, answered</h2>
          <div className="space-y-3">
            {FAQS.map((faq) => (
              <details key={faq.question} className="rounded-2xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
                <summary className="cursor-pointer list-none text-base font-semibold text-slate-900 dark:text-white">
                  {faq.question}
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </MarketingLayout>
  );
}

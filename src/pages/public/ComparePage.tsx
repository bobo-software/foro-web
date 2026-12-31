import { Link, Navigate, useParams } from 'react-router-dom';
import { LuArrowRight, LuCheck } from 'react-icons/lu';
import { MarketingLayout } from './MarketingLayout';
import { usePageSeo } from '@/hooks/usePageSeo';
import { COMPARISONS } from './compareData';
import { trackEvent } from '@/utils/analytics';

export function ComparePage() {
  const { slug } = useParams<{ slug: string }>();
  const comparison = COMPARISONS.find((item) => item.slug === slug);

  usePageSeo({
    title: comparison?.title ?? 'Compare Foro',
    description:
      comparison?.description ??
      'Compare Foro with other invoicing and accounting tools for South African small businesses.',
    path: `/compare/${comparison?.slug ?? 'foro-vs-sage'}`,
  });

  if (!comparison) {
    return <Navigate to="/compare/foro-vs-sage" replace />;
  }

  const otherComparisons = COMPARISONS.filter((item) => item.slug !== comparison.slug);

  return (
    <MarketingLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
          Comparison
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Foro vs {comparison.competitor}
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-600 dark:text-slate-400">
          {comparison.intro}
        </p>

        <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full min-w-[640px] text-left text-sm">
            <caption className="sr-only">Foro compared with {comparison.competitor}</caption>
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th scope="col" className="w-1/5 px-5 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Compare
                </th>
                <th scope="col" className="px-5 py-4 text-base font-bold text-indigo-700 dark:text-indigo-300">
                  Foro
                </th>
                <th scope="col" className="px-5 py-4 text-base font-bold text-slate-900 dark:text-white">
                  {comparison.competitor}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {comparison.rows.map((row) => (
                <tr key={row.label} className="align-top">
                  <th scope="row" className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {row.label}
                  </th>
                  <td className="px-5 py-4 leading-relaxed text-slate-700 dark:text-slate-300">{row.foro}</td>
                  <td className="px-5 py-4 leading-relaxed text-slate-600 dark:text-slate-400">{row.competitor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 dark:border-indigo-900/60 dark:bg-indigo-950/30">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Foro may suit you if…</h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {comparison.foroFit.map((point) => (
                <li key={point} className="flex gap-2">
                  <LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <Link
              to="/register"
              onClick={() =>
                trackEvent('cta_clicked', {
                  location: `compare_${comparison.slug}`,
                  label: 'Start free',
                })
              }
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white no-underline shadow-sm shadow-indigo-500/25 hover:bg-indigo-500"
            >
              Start free on Foro <LuArrowRight size={15} />
            </Link>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {comparison.competitor} may suit you if…
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {comparison.competitorFit.map((point) => (
                <li key={point} className="flex gap-2">
                  <LuCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">What to check before switching</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            <li>List the features you actually use every week — don’t pay for modules you never open.</li>
            <li>Ask your accountant which reports or exports they need from your invoicing tool.</li>
            <li>Check how you’ll move existing clients, open invoices and VAT details across.</li>
            <li>Confirm the total monthly cost in rand, including any add-ons or per-user charges.</li>
            <li>Test the workflow with one real invoice before committing to a migration.</li>
          </ol>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-500">
            Foro is not affiliated with {comparison.competitor}. Competitor features, pricing and availability
            can change — confirm current details on {comparison.competitor}’s website before deciding.
          </p>
        </div>

        <div className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            More comparisons
          </h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {otherComparisons.map((item) => (
              <Link
                key={item.slug}
                to={`/compare/${item.slug}`}
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 no-underline hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-indigo-300"
              >
                Foro vs {item.competitor}
              </Link>
            ))}
            <Link
              to="/tools/vat-calculator"
              className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 no-underline hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-indigo-300"
            >
              VAT calculator
            </Link>
          </div>
        </div>
      </div>
    </MarketingLayout>
  );
}

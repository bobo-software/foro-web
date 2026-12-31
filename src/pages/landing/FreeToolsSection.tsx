import { Link } from 'react-router-dom';
import { LuArrowRight, LuFileText, LuReceipt, LuScrollText, LuWallet } from 'react-icons/lu';
import { Reveal, fadeUp, stagger } from './motionPrimitives';
import { motion } from 'motion/react';
import { trackEvent } from '@/utils/analytics';

const RESOURCES = [
  {
    icon: LuReceipt,
    title: 'VAT calculator',
    description: 'Add or remove 15% South African VAT from any rand amount in seconds.',
    to: '/tools/vat-calculator',
    cta: 'Calculate VAT',
    key: 'vat_calculator',
  },
  {
    icon: LuFileText,
    title: 'Free invoice template',
    description: 'Fill in your details and line items, then download a clean PDF invoice. No signup.',
    to: '/tools/invoice-generator',
    cta: 'Create an invoice',
    key: 'invoice_generator',
  },
  {
    icon: LuScrollText,
    title: 'How to invoice in SA',
    description: 'What to include, when to use a tax invoice, and how VAT and payment terms work.',
    to: '/guides/how-to-create-an-invoice-south-africa',
    cta: 'Read the guide',
    key: 'invoice_guide',
  },
  {
    icon: LuWallet,
    title: 'Foro vs alternatives',
    description: 'See how Foro compares with Sage, Xero and QuickBooks for small SA businesses.',
    to: '/compare/foro-vs-sage',
    cta: 'Compare options',
    key: 'compare',
  },
] as const;

/** Public free tools and guides — internal links for prospects researching invoicing tools. */
export function FreeToolsSection() {
  return (
    <section id="resources" className="max-w-6xl mx-auto w-full mt-32 sm:mt-40 scroll-mt-24">
      <Reveal className="text-center mb-12">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 mb-3">
          Free resources
        </p>
        <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight mb-4">
          Free tools for South African businesses
        </h2>
        <p className="mx-auto max-w-2xl text-lg text-slate-600 dark:text-slate-400">
          No signup needed — use these free tools to calculate VAT, create an invoice, or compare your
          options before you choose software.
        </p>
      </Reveal>

      <motion.div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-80px' }}
        variants={stagger(0.08)}
      >
        {RESOURCES.map((resource) => (
          <motion.div key={resource.key} variants={fadeUp}>
            <Link
              to={resource.to}
              onClick={() => trackEvent('resource_clicked', { resource: resource.key, location: 'landing_resources' })}
              className="group flex h-full flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 p-5 no-underline shadow-sm transition hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-800"
            >
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
                <resource.icon size={20} aria-hidden />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-1.5">{resource.title}</h3>
              <p className="flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {resource.description}
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                {resource.cta}
                <LuArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}

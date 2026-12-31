import type { IconType } from 'react-icons';
import { motion } from 'motion/react';
import { LuFileText, LuReceipt, LuWallet } from 'react-icons/lu';
import { Reveal, fadeUp, stagger } from './motionPrimitives';

const REASONS: { icon: IconType; title: string; description: string }[] = [
  {
    icon: LuWallet,
    title: 'Priced for small businesses',
    description:
      'Start on the Free plan with no card required, then upgrade only when you need more room for clients, team members or invoices.',
  },
  {
    icon: LuReceipt,
    title: 'Made for South African paperwork',
    description:
      'Quotes, VAT-ready invoices, credit notes and client statements in rand — built around how South African businesses bill their customers.',
  },
  {
    icon: LuFileText,
    title: 'One workspace, fewer tools',
    description:
      'Turn accepted quotes into invoices, record payments and keep statements up to date in one place. Matthew AI can draft invoices and scan receipts for you.',
  },
];

export function WhyForoSection() {
  return (
    <section id="why-foro" className="max-w-6xl mx-auto w-full mt-32 sm:mt-40 scroll-mt-24">
      <Reveal className="text-center mb-12">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 mb-3">
          Why Foro
        </p>
        <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight mb-4">
          Built for small businesses, not enterprise budgets
        </h2>
        <p className="mx-auto max-w-2xl text-lg text-slate-600 dark:text-slate-400">
          Foro started because the tools small South African businesses rely on were often priced for
          big companies. We built a complete way to quote, invoice, get paid and keep statements —
          at a price a small business can actually afford.
        </p>
      </Reveal>

      <motion.div
        className="grid grid-cols-1 md:grid-cols-3 gap-6"
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: '-80px' }}
        variants={stagger(0.1)}
      >
        {REASONS.map((reason) => (
          <motion.div
            key={reason.title}
            variants={fadeUp}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 p-6 shadow-sm"
          >
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <reason.icon size={22} aria-hidden />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">{reason.title}</h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {reason.description}
            </p>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}

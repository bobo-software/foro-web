import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  LuArrowRight,
  LuCheck,
  LuFileText,
  LuMessageSquare,
  LuMic,
  LuReceipt,
  LuShieldCheck,
  LuSparkles,
} from 'react-icons/lu';
import { Reveal } from './motionPrimitives';

const MotionLink = motion.create(Link);

const AI_FEATURES = [
  {
    icon: LuMessageSquare,
    title: 'Ask your books anything',
    description:
      '“Who still owes me?” or “What did Harbour Café buy last month?” — answers come straight from your live invoices, customers and expenses.',
  },
  {
    icon: LuReceipt,
    title: 'Snap receipts & invoices',
    description:
      'Upload a photo or PDF. The assistant reads the supplier, VAT and totals, then prepares an expense, supplier bill or draft invoice for you.',
  },
  {
    icon: LuFileText,
    title: 'Draft in plain English',
    description:
      'Describe the job and amount — get an editable invoice or quotation draft in seconds, with VAT and line totals worked out.',
  },
  {
    icon: LuMic,
    title: 'Speak instead of typing',
    description:
      'Dictate your prompt by voice; the transcript lands in the chat box for you to tweak before sending.',
  },
];

/** Illustrative assistant conversation + editable invoice preview for the homepage. */
function AssistantChatMockup() {
  return (
    <div className="relative mx-auto w-full max-w-lg" aria-hidden>
      <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-indigo-500/25 via-violet-500/15 to-emerald-400/20 blur-2xl" />
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-700/70 bg-white/95 dark:bg-slate-900/95 shadow-2xl shadow-indigo-500/10 dark:shadow-indigo-500/20 backdrop-blur-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-700/70 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
              <LuSparkles size={16} />
            </span>
            <div>
              <p className="text-sm font-semibold leading-tight text-slate-900 dark:text-white">
                AI Assistant
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Included on every plan
              </p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/30 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
            Preview mode
          </span>
        </div>

        {/* Conversation */}
        <div className="space-y-4 bg-slate-50/70 dark:bg-slate-950/40 p-4">
          <div className="flex justify-end">
            <p className="max-w-[88%] rounded-2xl rounded-br-sm bg-indigo-600 px-3 py-2 text-[13px] leading-relaxed text-white shadow-sm">
              Create a draft invoice for Harbour Café for R1,500 total for December consulting,
              including 15% VAT.
            </p>
          </div>

          <div className="flex items-start gap-2">
            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300">
              <LuSparkles size={13} />
            </span>
            <div className="min-w-0 flex-1 space-y-1 rounded-2xl rounded-tl-sm border border-slate-200/80 dark:border-slate-700/70 bg-white dark:bg-slate-900 px-3 py-2 text-[12px] leading-relaxed text-slate-700 dark:text-slate-200 shadow-sm">
              <p className="text-slate-500 dark:text-slate-400">
                I&apos;ll look up Harbour Café first.
              </p>
              <p>
                I&apos;ve prepared a draft invoice preview for you to review and confirm:
              </p>
            </div>
          </div>

          {/* Preview card */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white dark:bg-slate-900 p-3.5 shadow-md">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                Invoice draft preview
              </p>
              <span className="rounded-full bg-indigo-100 dark:bg-indigo-900/40 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300">
                Needs your confirmation
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-3 text-[11px]">
              <span className="font-medium text-slate-800 dark:text-slate-100">Harbour Café</span>
              <span className="text-slate-500 dark:text-slate-400">
                No. 0002 (assigned on confirm)
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 px-2.5 py-1.5">
                <p className="text-[9px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Issue date
                </p>
                <p className="text-[11px] font-medium text-slate-800 dark:text-slate-100">
                  19 Dec 2026
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 px-2.5 py-1.5">
                <p className="text-[9px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Due date
                </p>
                <p className="text-[11px] font-medium text-slate-800 dark:text-slate-100">
                  18 Jan 2027
                </p>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 px-2.5 py-2">
              <p className="text-[11px] font-medium text-slate-800 dark:text-slate-100">
                Consulting services — December 2026
              </p>
              <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] text-slate-500 dark:text-slate-400">
                <span>Qty 1 · Unit price R1,304.35 · VAT 15%</span>
                <span className="font-medium tabular-nums text-slate-700 dark:text-slate-200">
                  R1,304.35
                </span>
              </div>
            </div>

            <div className="mt-3 space-y-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 px-2.5 py-2 text-[11px]">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Subtotal</span>
                <span className="tabular-nums">R1,304.35</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>VAT (15%)</span>
                <span className="tabular-nums">R195.65</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1 text-xs font-semibold text-slate-900 dark:text-white">
                <span>Total</span>
                <span className="tabular-nums">R1,500.00</span>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-end gap-2">
              <span className="rounded-lg border border-slate-200 dark:border-slate-600 px-3 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Cancel
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-medium text-white shadow-sm">
                <LuCheck size={12} />
                Confirm &amp; create invoice
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Floating chips */}
      <motion.div
        className="absolute -bottom-5 left-3 sm:-left-8 z-10 hidden sm:block"
        initial={{ opacity: 0, y: 16, scale: 0.9 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true }}
        transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.35 }}
      >
        <motion.div
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          className="flex items-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/95 dark:bg-slate-900/95 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shadow-lg backdrop-blur"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <LuReceipt size={14} />
          </span>
          Receipt photo <LuArrowRight size={11} className="inline opacity-60" /> Expense preview
        </motion.div>
      </motion.div>
      <motion.div
        className="absolute -top-4 right-2 sm:-right-6 z-10 hidden sm:block"
        initial={{ opacity: 0, y: -16, scale: 0.9 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true }}
        transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.5 }}
      >
        <motion.div
          animate={{ y: [0, 4, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
          className="flex items-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/95 dark:bg-slate-900/95 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shadow-lg backdrop-blur"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
            <LuMic size={14} />
          </span>
          Voice prompt transcribed
        </motion.div>
      </motion.div>
    </div>
  );
}

export function AiAssistantSection() {
  return (
    <section id="ai-assistant" className="max-w-6xl mx-auto w-full mt-24 sm:mt-32 scroll-mt-24">
      <Reveal className="text-center mb-12">
        <p className="inline-flex items-center gap-2 rounded-full border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/80 dark:bg-indigo-950/40 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-indigo-700 dark:text-indigo-300">
          <LuSparkles size={13} />
          New — AI Assistant
        </p>
        <h2 className="mt-4 text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
          Your books, now conversational.
        </h2>
        <p className="mt-4 max-w-2xl mx-auto text-lg text-slate-600 dark:text-slate-400">
          Ask questions, scan receipts &amp; invoices, draft documents from plain English and
          dictate prompts by voice — with an editable preview you confirm before anything is
          saved.
        </p>
      </Reveal>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-10 items-center">
        <Reveal>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {AI_FEATURES.map(({ icon: Icon, title, description }) => (
              <li
                key={title}
                className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 p-4 shadow-sm transition-[box-shadow,border-color] hover:border-indigo-200 dark:hover:border-indigo-900/60 hover:shadow-lg hover:shadow-indigo-500/5"
              >
                <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 transition-transform duration-300 group-hover:scale-110">
                  <Icon size={20} strokeWidth={1.8} />
                </span>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
                  {title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {description}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/20 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <LuShieldCheck size={18} />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                You stay in control
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Every draft appears as an editable preview. Nothing is created until you confirm —
                and the assistant never sends emails, marks invoices paid or deletes records.
              </p>
            </div>
          </div>

          <p className="mt-5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Included on every plan. Monthly allowances grow as you upgrade — from{' '}
            <span className="font-medium text-slate-700 dark:text-slate-200">10 messages</span> on
            Free to <span className="font-medium text-slate-700 dark:text-slate-200">500 messages</span>{' '}
            on Gold, plus scanned pages and voice minutes.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <MotionLink
              to="/register"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="group inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors shadow-md shadow-indigo-500/25 no-underline"
            >
              Try it free
              <LuArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
            </MotionLink>
            <motion.a
              href="#pricing"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/50 backdrop-blur px-5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-white dark:hover:bg-slate-800 transition-colors no-underline"
            >
              See plan allowances
            </motion.a>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <AssistantChatMockup />
        </Reveal>
      </div>
    </section>
  );
}

export default AiAssistantSection;

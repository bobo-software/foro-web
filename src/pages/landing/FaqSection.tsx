import { LuChevronDown } from 'react-icons/lu';
import { Reveal } from './motionPrimitives';

const FAQS = [
  {
    question: 'What is Foro?',
    answer:
      'Foro is a South African business management app for quotes, invoices, credit notes, payments, purchasing, expenses, projects and client statements — all in one place.',
  },
  {
    question: 'Is Foro free to use?',
    answer:
      'Yes. Foro has a free plan for small businesses, with paid plans available monthly or yearly as your team and client base grow.',
  },
  {
    question: 'Can I convert a quote into an invoice?',
    answer:
      'Yes. Create a quote, send it to your client, and convert an accepted quote into a draft invoice in one click, keeping the same customer, line items and totals.',
  },
  {
    question: 'Does Foro handle VAT and South African pricing?',
    answer:
      'Yes. Foro supports VAT settings and tax rates on invoices and quotes, with pricing in South African rand (ZAR).',
  },
  {
    question: 'Can my clients view statements online?',
    answer:
      'Yes. Client statements include a running balance and can be shared with customers, with PDF export available from the app.',
  },
] as const;

/** Accessible, crawlable FAQ content matching the FAQPage JSON-LD in index.html. */
export function FaqSection() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="max-w-3xl mx-auto w-full mt-32 sm:mt-40 scroll-mt-24">
      <Reveal className="text-center mb-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400 mb-3">FAQ</p>
        <h2 id="faq-heading" className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
          Questions, answered
        </h2>
      </Reveal>

      <div className="space-y-3">
        {FAQS.map((item) => (
          <details
            key={item.question}
            className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/50 px-5 py-4 sm:px-6 shadow-sm open:shadow-md transition-shadow"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base sm:text-lg font-semibold text-slate-900 dark:text-white marker:content-none [&::-webkit-details-marker]:hidden">
              <span>{item.question}</span>
              <LuChevronDown
                size={18}
                aria-hidden
                className="shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180"
              />
            </summary>
            <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
              {item.answer}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

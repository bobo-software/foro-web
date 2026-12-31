import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LuArrowRight } from 'react-icons/lu';
import { SiteFooter } from '@/components/elements/SiteFooter';
import { trackEvent } from '@/utils/analytics';

interface MarketingLayoutProps {
  children: ReactNode;
}

/** Header/footer shell for public tools, guides and comparison pages. */
export function MarketingLayout({ children }: MarketingLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 text-slate-900 dark:text-white no-underline">
            <img src="/favicon.png" alt="" className="h-8 w-8 rounded-lg object-contain" />
            <span className="text-lg font-bold tracking-tight">Foro</span>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Public pages">
            <Link
              to="/tools/vat-calculator"
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white no-underline md:inline-flex"
            >
              VAT calculator
            </Link>
            <Link
              to="/tools/invoice-generator"
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white no-underline md:inline-flex"
            >
              Invoice generator
            </Link>
            <Link
              to="/compare/foro-vs-sage"
              className="hidden rounded-full px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white no-underline lg:inline-flex"
            >
              Compare
            </Link>
            <Link
              to="/login"
              className="rounded-full border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 no-underline"
            >
              Log in
            </Link>
            <Link
              to="/register"
              onClick={() => trackEvent('cta_clicked', { location: 'marketing_header', label: 'Start free' })}
              className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-500/25 hover:bg-indigo-500 no-underline"
            >
              Start free
              <LuArrowRight size={14} />
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

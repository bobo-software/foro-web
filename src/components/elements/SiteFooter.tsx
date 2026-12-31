import { Link, useLocation } from 'react-router-dom';
import { LuArrowUp } from 'react-icons/lu';

const PRODUCT_LINKS = [
  { label: 'Features', hash: '#features' },
  { label: 'How it works', hash: '#how-it-works' },
  { label: 'Pricing', hash: '#pricing' },
  { label: 'FAQ', hash: '#faq' },
] as const;

/** Site-wide dark footer used on the landing page and public legal pages. */
export function SiteFooter() {
  const { pathname } = useLocation();
  const homePrefix = pathname === '/' ? '' : '/';
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 overflow-hidden border-t border-white/10 bg-slate-950 text-slate-300">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-0 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />

      <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-14 sm:px-6">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
          <div className="col-span-2 max-w-sm space-y-4 md:col-span-1">
            <Link to="/" className="inline-flex items-center gap-2.5 text-white no-underline">
              <img
                src="/favicon.png"
                alt=""
                className="h-10 w-10 rounded-xl object-contain shadow-lg shadow-emerald-500/20"
              />
              <span className="text-xl font-bold tracking-tight">Foro</span>
            </Link>
            <p className="text-sm leading-relaxed text-slate-400">
              Quotes, invoices, payments and client statements — simple business tools built for South Africa.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Built for South African businesses
            </div>
          </div>

          <nav aria-label="Product">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Product</h2>
            <ul className="space-y-2.5">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.hash}>
                  <a
                    href={`${homePrefix}${link.hash}`}
                    className="text-sm text-slate-400 no-underline transition-colors hover:text-white"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Free resources">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Resources</h2>
            <ul className="space-y-2.5">
              <li>
                <Link to="/tools/vat-calculator" className="text-sm text-slate-400 no-underline transition-colors hover:text-white">
                  VAT calculator
                </Link>
              </li>
              <li>
                <Link to="/tools/invoice-generator" className="text-sm text-slate-400 no-underline transition-colors hover:text-white">
                  Invoice template
                </Link>
              </li>
              <li>
                <Link
                  to="/guides/how-to-create-an-invoice-south-africa"
                  className="text-sm text-slate-400 no-underline transition-colors hover:text-white"
                >
                  Invoice guide
                </Link>
              </li>
              <li>
                <Link to="/compare/foro-vs-sage" className="text-sm text-slate-400 no-underline transition-colors hover:text-white">
                  Compare Foro
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Account">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Account</h2>
            <ul className="space-y-2.5">
              <li>
                <Link to="/login" className="text-sm text-slate-400 no-underline transition-colors hover:text-white">
                  Log in
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-sm text-slate-400 no-underline transition-colors hover:text-white">
                  Create account
                </Link>
              </li>
              <li>
                <Link
                  to="/forgot-password"
                  className="text-sm text-slate-400 no-underline transition-colors hover:text-white"
                >
                  Forgot password
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label="Legal">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">Legal</h2>
            <ul className="space-y-2.5">
              <li>
                <Link to="/privacy" className="text-sm text-slate-400 no-underline transition-colors hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-sm text-slate-400 no-underline transition-colors hover:text-white">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  to="/account-deletion"
                  className="text-sm text-slate-400 no-underline transition-colors hover:text-white"
                >
                  Account Deletion
                </Link>
              </li>
              <li>
                <Link to="/support" className="text-sm text-slate-400 no-underline transition-colors hover:text-white">
                  Support
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row">
          <p className="text-xs text-slate-500">© {year} Foro by Bobo Softwares. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link to="/privacy" className="text-xs text-slate-500 no-underline transition-colors hover:text-slate-300">
              Privacy Policy
            </Link>
            <Link to="/terms" className="text-xs text-slate-500 no-underline transition-colors hover:text-slate-300">
              Terms of Service
            </Link>
            <Link
              to="/account-deletion"
              className="text-xs text-slate-500 no-underline transition-colors hover:text-slate-300"
            >
              Account Deletion
            </Link>
            <Link to="/support" className="text-xs text-slate-500 no-underline transition-colors hover:text-slate-300">
              Support
            </Link>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              Back to top
              <LuArrowUp size={13} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

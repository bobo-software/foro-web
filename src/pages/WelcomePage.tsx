import { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LuArrowRight, LuCheck, LuSparkles } from 'react-icons/lu';
import { trackEvent } from '@/utils/analytics';

const STEPS = [
  {
    title: 'Create your free Foro account',
    body: 'No card needed. Sign up with your email, verify the code, and you’re in.',
  },
  {
    title: 'Finish your profile',
    body: 'Add your business name, logo and banking details, then create your first invoice. It takes about 15 minutes — we can help you do it.',
  },
  {
    title: 'Unlock your Silver trial',
    body: 'Once your account exists, send us your business name. We’ll send your personal code to enter in Billing → Have a promo code? to unlock Silver free for 35 days.',
  },
];

export function WelcomePage() {
  const location = useLocation();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const rawName = params.get('name')?.trim() ?? '';
  // Keep the display name short and on one line; React escapes it safely.
  const name = rawName.replace(/\s+/g, ' ').slice(0, 60);
  const campaign = params.get('utm_campaign') ?? undefined;
  const source = params.get('utm_source') ?? undefined;

  useEffect(() => {
    trackEvent('campaign_welcome_viewed', {
      campaign: campaign ?? null,
      source: source ?? null,
      personalized: name ? 'yes' : 'no',
    });
  }, [campaign, source, name]);

  const registerHref = useMemo(() => {
    const next = new URLSearchParams();
    if (name) next.set('name', name);
    for (const key of [
      'utm_source',
      'utm_medium',
      'utm_campaign',
      'utm_term',
      'utm_content',
      'utm_id',
      'gclid',
      'fbclid',
    ]) {
      const value = params.get(key);
      if (value) next.set(key, value);
    }
    const qs = next.toString();
    return qs ? `/register?${qs}` : '/register';
  }, [name, params]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2 no-underline">
            <img src="/favicon.png" alt="Foro" className="h-8 w-8 rounded-lg" />
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">Foro</span>
          </Link>
          <Link
            to="/login"
            className="text-sm font-medium text-slate-600 no-underline hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400"
          >
            Log in
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-900">
            <LuSparkles className="h-3.5 w-3.5" />
            Foro startup campaign
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            {name ? (
              <>
                {name}, thank you for <span className="text-indigo-600 dark:text-indigo-400">taking part</span>
              </>
            ) : (
              <>
                Thank you for <span className="text-indigo-600 dark:text-indigo-400">taking part</span>
              </>
            )}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            We’re helping local businesses get their quotes, invoices and payments sorted.
            Finish these three quick steps and we’ll unlock a free Silver trial for your business.
          </p>
        </div>

        <ol className="mt-10 space-y-4">
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">
                {index + 1}
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">{step.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-8 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 dark:border-indigo-900 dark:bg-indigo-950/40">
          <div className="flex items-start gap-3">
            <LuCheck className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <p className="text-sm leading-relaxed text-indigo-900 dark:text-indigo-100">
              <strong>Your free Silver trial includes:</strong> more companies, team members, invoices, projects, payroll, tax, time tracking, budgets, custom branding and the client portal — no card required.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            to={registerHref}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white no-underline shadow-sm transition hover:bg-indigo-500 sm:w-auto"
          >
            Create my free account
            <LuArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/login"
            className="inline-flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 no-underline transition hover:bg-slate-50 sm:w-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            I already have an account
          </Link>
        </div>

        <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">
          Already created your account? Send us your business name and we’ll reply with your promo code.
          Enter it under <Link to="/app/billing" className="font-medium text-indigo-600 underline dark:text-indigo-400">Billing → Have a promo code?</Link>
        </p>

        <p className="mt-6 text-center text-xs text-slate-400 dark:text-slate-500">
          Need a hand? Reply to the message we sent you or WhatsApp us on 071 244 2080 — happy to help you set it up.
        </p>
      </main>
    </div>
  );
}

export default WelcomePage;

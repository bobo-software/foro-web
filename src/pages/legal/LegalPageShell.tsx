import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ThemeToggleButton } from '@/components/elements/ThemeToggleButton';
import { SiteFooter } from '@/components/elements/SiteFooter';

interface LegalPageShellProps {
  title: string;
  description: string;
  path: string;
  children: ReactNode;
}

/** Shared chrome for public legal pages: header, title card, footer and page metadata. */
export function LegalPageShell({ title, description, path, children }: LegalPageShellProps) {
  useEffect(() => {
    const previousTitle = document.title;
    const descriptionEl = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const canonicalEl = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const previousDescription = descriptionEl?.content ?? null;
    const previousCanonical = canonicalEl?.getAttribute('href') ?? null;

    let origin = window.location.origin;
    try {
      if (previousCanonical) origin = new URL(previousCanonical).origin;
    } catch {
      // Keep the current window origin if the canonical tag cannot be parsed.
    }

    document.title = `${title} — Foro`;
    if (descriptionEl) descriptionEl.content = description;
    if (canonicalEl) canonicalEl.href = `${origin}${path}`;

    return () => {
      document.title = previousTitle;
      if (descriptionEl && previousDescription != null) descriptionEl.content = previousDescription;
      if (canonicalEl && previousCanonical != null) canonicalEl.setAttribute('href', previousCanonical);
    };
  }, [title, description, path]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 text-slate-900 no-underline dark:text-white">
            <img src="/favicon.png" alt="" className="h-9 w-9 rounded-lg object-contain" />
            <span className="text-xl font-bold tracking-tight">Foro</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center rounded-full px-3.5 py-2 text-sm font-medium text-slate-600 no-underline transition-colors hover:bg-slate-900/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              Back to home
            </Link>
            <ThemeToggleButton />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">Legal</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">{title}</h1>
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Last updated: 19 December 2026</p>

          <div className="mt-8 space-y-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/70 sm:p-10">
            {children}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white sm:text-xl">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[15px]">
        {children}
      </div>
    </section>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5 marker:text-indigo-400">{children}</ul>;
}

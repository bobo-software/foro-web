import { useEffect } from 'react';
import { normalizeSiteOrigin } from '@/utils/seo';

export const DEFAULT_PAGE_TITLE = 'Foro — Matthew AI, invoicing & statements for South African businesses';
export const DEFAULT_PAGE_DESCRIPTION =
  "Quotes, VAT-ready invoices, payments and client statements for South African small businesses — with Matthew AI, ZAR pricing and Paystack-secured card payments. Start free, no card required.";

interface PageSeo {
  title: string;
  description: string;
  /** Public path beginning with "/" used for canonical + og:url. */
  path: string;
  jsonLd?: Record<string, unknown>;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

/** Sets per-page title/description/canonical/social tags for public marketing pages. */
export function usePageSeo({ title, description, path, jsonLd }: PageSeo): void {
  const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : null;

  useEffect(() => {
    const origin = normalizeSiteOrigin(import.meta.env.VITE_SITE_URL as string | undefined);
    const url = `${origin}${path}`;

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', url);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertCanonical(url);

    let script: HTMLScriptElement | null = null;
    if (jsonLdKey) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.id = 'page-jsonld';
      script.textContent = jsonLdKey;
      document.head.appendChild(script);
    }

    return () => {
      script?.remove();
    };
  }, [title, description, path, jsonLdKey]);
}

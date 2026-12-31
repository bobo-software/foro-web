/** Canonical public origin used when `VITE_SITE_URL` is not provided at build time. */
export const DEFAULT_SITE_ORIGIN = 'https://foro.co.za';

/** Trims whitespace and trailing slashes; falls back to the production origin. */
export function normalizeSiteOrigin(raw: string | null | undefined): string {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  return trimmed || DEFAULT_SITE_ORIGIN;
}

/** Public routes hidden from crawlers (private app, auth, portal and invite flows). */
export const ROBOTS_DISALLOW = [
  '/app/',
  '/onboard',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-otp',
  '/portal',
  '/statements',
  '/sign/',
  '/invite/',
  '/company-invite/',
  '/payment/',
] as const;

/** Builds robots.txt with the sitemap absolute URL for the public origin. */
export function buildRobotsTxt(origin: string): string {
  const normalized = normalizeSiteOrigin(origin);
  return [
    'User-agent: *',
    'Allow: /',
    ...ROBOTS_DISALLOW.map((route) => `Disallow: ${route}`),
    '',
    `Sitemap: ${normalized}/sitemap.xml`,
    '',
  ].join('\n');
}

/** Indexable public pages included in sitemap.xml. */
export const SITEMAP_PAGES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/tools/vat-calculator', changefreq: 'monthly', priority: '0.8' },
  { path: '/tools/invoice-generator', changefreq: 'monthly', priority: '0.8' },
  { path: '/guides/how-to-create-an-invoice-south-africa', changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/foro-vs-sage', changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/foro-vs-xero', changefreq: 'monthly', priority: '0.7' },
  { path: '/compare/foro-vs-quickbooks', changefreq: 'monthly', priority: '0.7' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
  { path: '/terms', changefreq: 'yearly', priority: '0.3' },
  { path: '/account-deletion', changefreq: 'yearly', priority: '0.3' },
  { path: '/support', changefreq: 'yearly', priority: '0.3' },
] as const;

/** Builds sitemap.xml for the indexable public pages. */
export function buildSitemapXml(origin: string): string {
  const normalized = normalizeSiteOrigin(origin);
  const entries = SITEMAP_PAGES.map(
    (page) => `  <url>
    <loc>${normalized}${page.path}</loc>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`,
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;
}

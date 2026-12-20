import { buildRobotsTxt, buildSitemapXml, DEFAULT_SITE_ORIGIN, normalizeSiteOrigin, ROBOTS_DISALLOW } from './seo';

describe('seo helpers', () => {
  it('normalizes a configured site origin and falls back to the production origin', () => {
    expect(normalizeSiteOrigin('https://app.foro.co.za/')).toBe('https://app.foro.co.za');
    expect(normalizeSiteOrigin('  https://example.test///  ')).toBe('https://example.test');
    expect(normalizeSiteOrigin('')).toBe(DEFAULT_SITE_ORIGIN);
    expect(normalizeSiteOrigin(undefined)).toBe(DEFAULT_SITE_ORIGIN);
  });

  it('builds robots.txt that allows the landing page, blocks private routes and points to the sitemap', () => {
    const robots = buildRobotsTxt('https://app.foro.co.za/');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    for (const route of ROBOTS_DISALLOW) expect(robots).toContain(`Disallow: ${route}`);
    expect(robots).toContain('Sitemap: https://app.foro.co.za/sitemap.xml');
  });

  it('builds absolute sitemap entries for the landing page and legal pages', () => {
    const sitemap = buildSitemapXml('https://app.foro.co.za');
    expect(sitemap).toContain('<loc>https://app.foro.co.za/</loc>');
    expect(sitemap).toContain('<loc>https://app.foro.co.za/privacy</loc>');
    expect(sitemap).toContain('<loc>https://app.foro.co.za/terms</loc>');
    expect(sitemap).toContain('<loc>https://app.foro.co.za/account-deletion</loc>');
    expect(sitemap).toContain('<loc>https://app.foro.co.za/support</loc>');
    expect(sitemap).toContain('<priority>1.0</priority>');
    expect(sitemap).not.toContain('localhost');
  });
});

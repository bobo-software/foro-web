// Builds the nginx security-header snippet after Vite has emitted dist/index.html.
// The index contains one inline JSON-LD script; hash it so CSP can stay strict
// without unsafe-inline for scripts (inline styles still need unsafe-inline
// because the React UI uses style attributes extensively).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve(process.cwd(), 'dist');
const indexPath = resolve(distDir, 'index.html');
if (!existsSync(indexPath)) {
  console.error('generate-security-headers: dist/index.html not found; run vite build first');
  process.exit(1);
}

const html = readFileSync(indexPath, 'utf8');
const inlineScriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const scriptHashes = [];
for (const match of html.matchAll(inlineScriptRe)) {
  const attrs = match[1] ?? '';
  if (/\bsrc\s*=/i.test(attrs)) continue;
  const body = match[2] ?? '';
  if (!body.trim()) continue;
  const hash = createHash('sha256').update(body, 'utf8').digest('base64');
  scriptHashes.push(`'sha256-${hash}'`);
}

const scriptSrc = [
  "'self'",
  ...scriptHashes,
  'https://owlee.bobosoftware.co.za',
  'https://accounts.google.com',
  'https://maps.googleapis.com',
  'https://maps.gstatic.com',
  // Optional ad measurement (Google Ads/tag + Meta Pixel)
  'https://www.googletagmanager.com',
  'https://www.googleadservices.com',
  'https://googleads.g.doubleclick.net',
  'https://connect.facebook.net',
].join(' ');

const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  `script-src ${scriptSrc}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://api.foro.co.za wss://api.foro.co.za https://forouatapi.bobosoftware.co.za wss://forouatapi.bobosoftware.co.za https://*.bobosoftware.co.za wss://*.bobosoftware.co.za https://accounts.google.com https://maps.googleapis.com https://maps.gstatic.com https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://pagead2.googlesyndication.com https://connect.facebook.net https://www.facebook.com",
  "frame-src 'self' https://accounts.google.com https://*.paystack.co https://td.doubleclick.net https://www.googletagmanager.com https://www.facebook.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  'upgrade-insecure-requests',
].join('; ');

const snippet = `# Generated at build time by scripts/generate-security-headers.mjs
add_header Content-Security-Policy "${csp}" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
add_header Cross-Origin-Opener-Policy "same-origin-allow-popups" always;
add_header Cross-Origin-Resource-Policy "same-origin" always;
`;
writeFileSync(resolve(distDir, 'security-headers.conf'), snippet, 'utf8');
console.log(`generate-security-headers: wrote dist/security-headers.conf (${scriptHashes.length} inline script hash${scriptHashes.length === 1 ? '' : 'es'})`);

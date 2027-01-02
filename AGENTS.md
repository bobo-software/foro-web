# AGENTS.md

## Cursor Cloud specific instructions

Product and module docs live in the **Dira** workspace `foro` (MCP `dira`). Do not recreate a git `docs/` tree — see `docs/README.md` in this repo for the pointer.

### Overview

Foro is a React + TypeScript SPA (rolldown-Vite dev server on port 5178) for invoicing, quotations, accounting and document signing. Its backend is the sibling **foro-api** Node/Express + Drizzle/MySQL service in `../foro-api` (plus some legacy Skaftin-backed routes); there are no backend services or databases inside this repo.

### Environment variables

A `.env.local` (or `.env`) is required at the project root with at least the API base URL and Skaftin credentials while any legacy routes remain:

```
VITE_API_URL=http://localhost:4003
VITE_SKAFTIN_API_URL=http://localhost:4006
VITE_SKAFTIN_API_KEY=sk_your_api_key_here
```

The `.env*` files are gitignored. Without valid API/Skaftin credentials, the frontend will load but API calls (auth, CRUD) will fail.

### Key commands

| Task | Command |
|------|---------|
| Install deps | `npm install` |
| Dev server | `npm run dev` (port 5178) |
| Build | `npm run build` |
| Lint | `npm run lint` |
| Preview prod build | `npm run preview` |

### Testing

The project uses Vitest + React Testing Library. Tests live alongside source files (`*.test.ts` / `*.test.tsx`).

| Task | Command |
|------|---------|
| Run tests | `npm test` |
| Watch mode | `npm run test:watch` |
| Coverage | `npm run test:coverage` |

### Architecture notes

- **Code splitting**: Authenticated `/app/*` routes are lazy-loaded via `React.lazy` in `App.tsx`. The landing page, login, and register routes are eagerly loaded. Notable lazy app routes: **`/app/projects`** (business projects overview), **`/app/tasks`**. Other **public** lazy routes include invites, **`/portal`**, and **`/portal/v/:portalToken`** (read-only project view for invite tokens).
- **Error Boundary**: `src/components/ErrorBoundary.tsx` wraps the entire app in `App.tsx`. It shows a recovery UI with "Try again" and "Go to Dashboard" buttons.
- **Environment validation**: `src/config/env.ts` uses Zod to validate `VITE_*` env vars at startup. In dev mode it falls back to defaults; in production it throws on invalid config.
- **Validation schemas**: `src/validation/schemas.ts` exports Zod schemas for all entities (invoice, quotation, company, item, payment, auth). Import and use `schema.safeParse(data)` in forms/services.
- **API client**: `SkaftinClient` has retry with exponential backoff (3 retries, jitter), 30s request timeout via AbortController, and GET request deduplication.
- **Accessibility**: Skip-to-content link in `main.tsx`, `id="main-content"` on the main content area in `AppLayout.tsx`.
- **Foro brand mark**: `public/favicon.png` (512×512 Mint Monogram rounded tile) is the favicon and inline Foro logo across auth, landing, portal, signing and invite screens. Matching assets: `public/apple-touch-icon.png` (180×180 full-bleed) and `public/og-image.png` (1200×630 social card). Keep in sync with `../foro-mobile/assets/images/logo-mark.png`.
- **SEO**: `index.html` carries primary meta, Open Graph/Twitter tags, canonical, JSON-LD (Organization, WebSite, SoftwareApplication, FAQPage) and `__SITE_ORIGIN__` placeholders. `vite.config.ts` (`seoPlugin`) replaces the placeholder with `VITE_SITE_URL` (default `https://foro.co.za`) and emits/serves `robots.txt` + `sitemap.xml` via `src/utils/seo.ts`. Landing includes a crawlable FAQ matching the JSON-LD; private/auth/portal routes are disallowed in robots.txt.

### Gotchas

- The ESLint config was renamed from `eslint.config.js` to `eslint.config.cjs` because the project uses `"type": "module"` in `package.json` but the ESLint config uses CommonJS `require()` syntax. If you see ESLint failures about `require is not defined`, ensure the config file has the `.cjs` extension.
- `eslint-plugin-react` is needed as a devDependency (it's referenced in the ESLint config). If `npm install` doesn't install it, run `npm install --save-dev eslint-plugin-react`.
- The project uses `rolldown-vite` (aliased as `vite` via npm overrides). This requires Node 20.19+ or 22.12+.
- The project uses Zod v4, which has a different API from v3. Use `{ message: '...' }` instead of `{ required_error: '...' }` in schema constructors.

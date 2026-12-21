# CLAUDE.md

"what does grok know?" loads an xAI Grok conversation export and shows it as a 3D map, timeline,
topics, insights, memories and search. Fully client-side: parsing and analysis run in Web Workers,
data lives in IndexedDB. Live at https://what-does-grok-know.shiftbloom.studio. MIT.

## Stack

Next.js 16 (static export, `out/`), React 19, Tailwind CSS 4, Three.js with react-three-fiber and
drei, Recharts, Dexie, motion, TypeScript 7, Biome, Vitest + Testing Library. Hosted as a
Cloudflare Worker with static assets. Node 26+ (`.node-version`, `engines`).

## Layout

- `src/app/(dashboard)/` brain, timeline, topics, insights, memories, search, conversation pages;
  `src/app/(info)/` faq, how-to, privacy-info.
- `src/components/` per-view components. `src/config/` site and FAQ config.
- `src/lib/workers/` `parse-worker.ts`, `analysis-worker.ts`, `search-worker.ts`;
  `src/lib/upload/` ZIP reader; `src/lib/storage/` Dexie schema and queries (`GrokBrainDB`); `src/lib/analysis`,
  `visualization`, `demo`, `context`, `hooks`, `types`, `utils`.
- `worker/` Cloudflare Worker in front of the static files: legal pages (`legal.ts`), font proxy,
  security headers. `public/_headers` carries the same headers for static files.
- `tests/` components, lib and worker tests. `docs/screenshots/` README images.

## Commands

```sh
npm install
npm run dev           # http://localhost:3000
npm test              # vitest run
npm run lint          # biome check src/ worker/ tests/
npm run type-check    # tsc for the app and worker/tsconfig.json
npm run build         # static export into out/
cp .dev.vars.example .dev.vars && npm run preview   # build + wrangler dev on :8787
npm run deploy        # next build + wrangler deploy
```

CI runs install, lint, type-check, tests, build and a `wrangler deploy --dry-run`. Production is
deployed by Cloudflare builds (`npm run build`, then `npx wrangler deploy`).

## Conventions

- Short imperative commit subjects (Conventional Commits are fine), squash merge, English.
- Add tests in `tests/` for new behaviour. UI follows the shiftbloom brandbook v2 (Bloom Red
  `#FF2E52`, Clash Display / General Sans / JetBrains Mono, no gradients outside the logo).

## Gotchas

- Privacy is the product: no analytics, no external requests, no network calls with user data.
  The CSP (`public/_headers`, `worker/index.ts`) allows only `connect-src 'self'`; keep it so.
- Static export: no API routes, server actions, or dynamic segments without static params.
- Operator details for imprint/privacy come from the `LEGAL` Worker secret (JSON), never the repo;
  the legal pages return 404 while it is unset. Never commit real names, addresses or tokens.
- `wrangler.jsonc` deliberately has no routes and `workers.dev` is off; the domain is attached in
  the dashboard. `NEXT_PUBLIC_SITE_URL` is read at build time for canonical URLs and the sitemap.
- Never attach a real Grok export to issues or fixtures; use the demo data in `src/lib/demo`.
- Analysis is heuristic (TF-IDF, word lists, pattern matching): no AI model, no API.

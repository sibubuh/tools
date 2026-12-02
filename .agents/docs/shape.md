# Shape

updated: 2026-12-02T14:30:00+0700

The repository's shape: the layout, the toolchain, and the commands. Read once; return when a path or a command is needed.

## Layout

Status is what the tree holds today. A row marked "not built" names the `plan-00001` phase that builds it.

| Path | Status | Role |
| --- | --- | --- |
| `AGENTS.md` | built | Always-on rules. The root document; every other agent doc hangs off it. |
| `.agents/docs/` | built | The agent ledger and core documents (`index.md` is the map). |
| `.agents/skills/` | built | Project skills: `agent-docs`, `deep-audit`, `ship`. `.claude/skills` links here. |
| `.claude/` | built | Claude Code settings, the format hook (`hooks/format.sh`), the project agents, and `CLAUDE.md`, a shim that imports the root `AGENTS.md`. |
| `.llms/plans/` | built | Claude Code's own plan-mode scratch files. Git-ignored. Not the ledger; the ledger is `.agents/docs/plans/`. |
| `README.md`, `PRODUCT.md`, `DESIGN.md` | built | Human docs: what the tool is and how to run it; purpose and principles; tokens and layout. `DESIGN.md` describes the screens as built. |
| `package.json`, `pnpm-lock.yaml` | built | The package `sibubuh-tools`, version 0.1.0, private, ESM. Every dependency is pinned exactly. Approved dependencies are listed in `rules.md` ("Dependencies"). |
| `vite.config.ts` | built | Vite with the Tailwind plugin (`tailwindcss()`), the TanStack Start plugin (`tanstackStart()`), and the React plugin (`viteReact()`), in that order. |
| `tsconfig.json` | built | TypeScript, strict. Includes `src`, `tests`, and the two config files. Types: `node`, `vite/client`. |
| `vitest.config.ts` | built | Vitest, node environment, tests discovered under `tests/**/*.test.ts`. |
| `biome.json` | built | Format and lint. Four-space indent, single quotes, no semicolons, trailing commas. `noExplicitAny` is an error. `routeTree.gen.ts` is excluded. CSS is parsed with Tailwind directives on (`css.parser.tailwindDirectives`), so `@theme` and `@import "tailwindcss"` format. |
| `.gitignore` | built | Ignores `node_modules/`, the build output `dist/`, the TanStack and Vite caches, `.env*` (except `.env.example`), and `.llms/`. |
| `src/router.tsx` | built | `getRouter()`: creates the router from the generated route tree, with scroll restoration. |
| `src/routeTree.gen.ts` | built, generated | TanStack's route tree, written by `vite dev` and `vite build`. Committed, so `tsc` runs on a fresh clone. Do not edit by hand. |
| `src/routes/__root.tsx` | built | The root route: the document shell, the head (charset, viewport, title), and the stylesheet link. |
| `src/routes/index.tsx` | built | The tool index at `/`: one card per tool, with a link into each (`/compare`, `/speed`). |
| `src/routes/compare.index.tsx` | built | The comparison form at `/compare`: the scan form (`ScanForm`). It submits `runScan` and navigates to the result on success. |
| `src/routes/speed.index.tsx` | built | The speed check's form at `/speed`: `SpeedForm`. It submits `runCheck` and navigates to the report on success. |
| `src/routes/speed.$checkId.tsx` | built | The report page at `/speed/<id>`: header, the delivery score, the measurement table and its disclosure, and the finding list. `ok: false` renders the address, the message, and a link back to `/speed`, with no score at all; an unknown or expired id renders the same wording `/compare/$scanId` uses. No search params: the finding list has no filters. |
| `src/styles.css` | built | The Tailwind v4 entry and the design tokens in `@theme`: severity, surfaces, text, rules, the two site accents, the diff colours, the delivery-grade pair (`good`), and the monospace family. Each colour is a `light-dark()` pair. The tokens are described in `DESIGN.md`. |
| `tests/` | built | Vitest files, one per module. Today: `tests/home.test.ts`, a smoke test that the index, compare form, compare result, speed form, and speed result routes each declare a component; `tests/http.test.ts`, each network-boundary rule `http.ts` enforces, against a stubbed `fetch` and DNS; `tests/types.test.ts`, the type-level shape of the domain types; `tests/rest.test.ts`, `sitemap.test.ts`, `html.test.ts`, `wxr.test.ts`, and `fetchSite.test.ts`, each source against a stubbed fetcher; `tests/security.test.ts`, each passive check against positive and negative fixtures; `tests/support/stub.ts`, the stubbed `Fetcher` and the fixture reader the source tests share; `tests/compare.test.ts` (the self-scan, stable ids, an empty side), `match.test.ts`, `content.test.ts`, `url.test.ts`, `seo.test.ts`, and `typos.test.ts` (each rule positive and negative, and the Indonesian misfires as passing tests); `tests/support/pages.ts`, page builders for the comparison tests; `tests/report.test.ts`, the Markdown escaping read the way a renderer reads it, with a hostile fixture, and the JSON; `tests/security.test.ts` (site-suffixed ids), `tests/content.test.ts` (`diffSegments`); `tests/scan.test.ts`, the scan function against a `createServerFn` stub (the authorization refusal, the store, one site failing, the two sites read concurrently); `tests/names.test.ts`, the page slugs and the names a site-wide finding lists; `tests/repo.test.ts`, two rules across the tree (no `dangerouslySetInnerHTML`, and `fetch(` only in `src/server/http.ts`); `tests/scanForm.test.ts`, the scan form's reading of one site field (the scheme it adds to a bare host, and the empty field); `tests/perfAssets.test.ts`, `perfRules.test.ts`, and `perfScore.test.ts`, the speed check's pure half; `tests/perfMeasure.test.ts`, `measurePage` against a stubbed fetcher and a scripted clock (the document pass before any asset, the 6/6/12 budget, each of the four failure paths, and the byte-accounting rule); `tests/store.test.ts`, `createStore`'s cap and TTL, and that the scan store and the check store do not interfere; `tests/perfCheck.test.ts`, the speed check's server functions against a `createServerFn` stub (the authorization refusal, the input validator, a held report, a held failure); `tests/perfReport.test.ts`, the speed report's Markdown escaping and fencing, its disclosure and coverage lines, and its JSON; `tests/speedForm.test.ts`, the speed form's reading of the page address field (the scheme it adds to a bare host, and the empty field). |
| `src/server/http.ts` | built | The only module that requests a scanned site. `createFetcher()` returns the one `Fetcher` a scan holds: `GET` and `HEAD` only, the address and scheme refusals (D7), a 10s timeout, 6 concurrent requests, a 2 MiB streamed body cap, one retry on a network error, redirects followed by hand up to 5 hops, and `accept-encoding: gzip, deflate, br` sent explicitly (Node's default omits `br`). |
| `src/server/perf/measure.ts` | built | `measurePage(fetcher, url, { now })`: the speed check's own measurement. Three serial GETs to the document before any asset request (`coldMs` discarded, `documentMs` the minimum of two warm samples), then the budgeted assets (`assetBudget`) in one batch on the same fetcher, text by `GET` and images by `HEAD`. Never throws: a hard document failure is `{ ok: false, message }`; an oversize document, an off-site asset redirect, and an unmeasurable byte count each degrade to a gap instead of a finding. |
| `src/lib/types.ts` | built | The domain types, types only: `Finding`, `PageRecord`, `LivePage`, `SiteSnapshot` (a `live` and a `wxr` variant), `ScanInput`, and the `Fetcher` interface the adapters take. |
| `src/server/sources/` | built | One adapter per data source, each taking an injected `Fetcher`: `rest.ts` (the WP REST API, paginated), `sitemap.ts` (`wp-sitemap.xml`, `sitemap_index.xml`, `sitemap.xml`, gzip and nested indexes), `html.ts` (a page's head and body, charset-aware), `wxr.ts` (an uploaded export, XML hardened), `common.ts` (the XML parser and its refusal of a document type declaration). |
| `src/server/fetchSite.ts` | built | Builds one `SiteSnapshot`: REST first under `auto` and the sitemap on fallback (with a notice), the same-site filter, the `maxPages` cap, the page reads, and the WXR path. The security checks (`security.ts`) are not called from here yet; the scan function labels the two sites and calls them. |
| `src/server/security.ts` | built | The passive checks of one live site, `checkSecurity(fetcher, origin, site)`: a fixed list of 11 `GET` requests (the home page, its plain-http address, `readme.html`, the users endpoint, `?author=1`, `xmlrpc.php`, the uploads folder, four exposed files). Headers, version disclosure, enumeration, exposed files by signature, secrets by line and kind, plugin and theme versions as inventory. Returns findings and errors; never throws. |
| `src/lib/compare/` | built | The comparison rules, pure and I/O-free: `match.ts` (pairing by path or title), `content.ts` (word diff, missing and thin pages), `url.ts` (duplicate paths, dead ends, error statuses, chrome links), `seo.ts` (head rules on a live page), `typos.ts` (heuristic typo rules), `names.ts` (page slugs and the names a site-wide finding lists), and `index.ts`, which runs them all over a pair. |
| `src/server/scan.ts` | built | The server functions `runScan` (zod-validated, refused without `authorized: true`), `getScan`, `getPairDiff`, and `getReport` (the findings as Markdown or JSON). Reads both sites concurrently on one fetcher, labels each site's security checks `a` or `b`, and records a site that fails as an error on its snapshot. |
| `src/server/store.ts` | built | `createStore<T>({ ttlMs, max })`: a `Map` keyed by `crypto.randomUUID()`, expired entries dropped first, then the oldest when the cap is reached. `holdScan`/`heldScan` (one hour TTL, `SCAN_TTL_MS`, at most 20, `MAX_SCANS`) and `holdCheck`/`heldCheck` (one hour, `CHECK_TTL_MS`, at most 50, `MAX_CHECKS`) are two-line wrappers over their own store. |
| `src/server/perf/check.ts` | built | The speed check's server functions, shaped like `scan.ts`: `runCheck` (zod-validated, refused without `authorized: true`, one fresh `createFetcher()` per check), `getCheck` (a `CheckView`, a discriminated union of a measured report and a failed document read, or null), and `getCheckReport` (the report as Markdown or JSON, null for a failed check). |
| `src/lib/perf/report.ts` | built | `toPerfMarkdown` and `toPerfJson`, pure. Reuses `inline` and `fenced` from `src/lib/report.ts`; the document structure (score, aspects, coverage, findings, the timing disclosure) is its own, since the two-site `toMarkdown` is not a fit for one page. |
| `src/components/` | built | `ScanForm`, `ScoreHeader`, `SiteSummary`, `PairTable`, `PairDiff` (the inline word diff, with the truncation notice), `ReportDownload` (the two download buttons, taking an id and the server function to fetch its report), `SecurityMatrix`, `FindingList` (filters in the URL, show-more batches of 50), `Finding` (`FindingCard`, whose prop is the five-field structural subset both tools' findings share, and `SeverityBadge`), `SpeedForm` (the one-address form), `SpeedScore` (the delivery score headline and its aspect bars), `MeasurementTable` (the raw numbers and the measurement disclosure, with the "cannot see" list printed on the page), and `SpeedFindingList` (no filters, no paging). |
| `src/routes/compare.$scanId.tsx` | built | The result page at `/compare/<id>`: header, score tiles, the two site cards, the pages table and its diff, the security matrix, and the filtered finding list. The search params hold the category, the severity, and the pair. |
| `src/lib/report.ts` | built | A `Finding[]` as Markdown or JSON. `toMarkdown` escapes text outside a block and fences quoted evidence; `toJson` is the findings as data. Pure. |
| `CHANGELOG.md` | built | Keep a Changelog. The `[Unreleased]` section is what `ship` reads. |
| `tests/fixtures/` | built | Real-shaped WordPress output: `hogwarts.test` (REST JSON, core sitemaps, a post page with its head, a WXR export with a draft, an attachment, and a page; `security/` holds the probe answers for the passive checks) and `gringotts.test` (a 401 REST answer, a plugin sitemap index with a gzipped child, a client-rendered empty page). `knockturn.test` holds an XXE export, a billion-laughs export, and a windows-1252 page labelled UTF-8 (the `knockturn/` directory). |
| `docs/` | built | Human docs for the people who read a report: `index.md` (how to read one, linking both tools), one page per comparison category: `content.md`, `links.md`, `typos.md`, `seo.md`, `security.md`, and `speed.md` (the delivery check: one section per finding, how the score works, and what it cannot see). No paths, no internals. |

Tests and fixtures are added with their modules, one test file per pure module. The app keeps no database: a scan is held in memory and only the report the browser downloads is written (`rules.md`, "The network boundary").

## Toolchain

- Node 22 and pnpm 10. Checked 2026-11-30: Node v22.23.2, pnpm 10.34.5. The `packageManager` field in `package.json` pins pnpm.
- TypeScript 7.0.2 (`typescript`, the native port). `tsc --noEmit` and the route-tree generation both run on it.
- TanStack Start 1.170.0 with `@tanstack/react-router` 1.170.46. Start's Vite plugin generates the route tree itself, so `@tanstack/router-plugin` is not installed. `@vitejs/plugin-react` 6.3.0 is: `@tanstack/react-start` 1.170.0 pins `@tanstack/start-plugin-core` 1.173.0, whose dev client entry refuses to load unless `/@react-refresh` resolves. Without it `pnpm dev` serves a page that never hydrates, so every form on it is dead while the build and the preview stay green.
- Vite 8.4.0 (Start's peer range is `>=8.0.0`), React 19.3.1, Tailwind CSS 4.3.5 with `@tailwindcss/vite`.
- Biome 2.6.9 for formatting and linting, configured in `biome.json`. Vitest 5.1.2 for tests.
- `@types/node` is pinned to the Node 22 line (22.20.7). `@types/react` and `@types/react-dom` are pinned to the React 19 line.
- The Claude Code `PostToolUse` hook (`.claude/hooks/format.sh`) formats each edited `.ts`, `.tsx`, `.js`, `.jsx`, `.json`, `.jsonc`, and `.css` file with Biome, and each edited `.md` file with `rumdl fmt` when it is installed.
- Tools: `jq` (the hook needs it), `rumdl` (optional: the Markdown branch of the hook skips it when missing), Rex (the `rex` skill: live runs of the dev server). Check that a tool is installed before relying on it; do not install one unasked.

## Commands

Run from the repository root.

| Gate | Command | Notes |
| --- | --- | --- |
| Verify | `pnpm verify` | Runs format check, lint, typecheck, test, and build in that order, and stops at the first failure. The gate a change passes before claiming done. |
| Format | `pnpm format:check` | Reports drift; `pnpm format` writes the fix. Covers `.ts`, `.tsx`, `.js`, `.jsx`, `.json`, `.jsonc`, and `.css`. |
| Lint | `pnpm lint` | `biome lint --error-on-warnings`: warnings are errors. |
| Types | `pnpm typecheck` | `tsc --noEmit`, strict. |
| Test | `pnpm test` | `vitest run`, one run. `pnpm test:watch` while working. |
| Build | `pnpm build` | `vite build`: the client to `dist/client`, the server to `dist/server`. The build prints `MODULE_LEVEL_DIRECTIVE` warnings about `"use client"` lines in `@tanstack/react-router`; they do not fail it. |
| Start | `pnpm start` | `vite preview` serves the last build on port 4173, server-rendered. Run `pnpm build` first. |
| Dev | `pnpm dev` | `vite dev` on port 5173. Pass a port with `pnpm dev --port <n>`. Drive it through a browser or the `run` skill, not through a pipe. |

A change claims done only when `pnpm verify` passes. A change to what is drawn or to how input is handled also gets a live run (`AGENTS.md`, "Validation").

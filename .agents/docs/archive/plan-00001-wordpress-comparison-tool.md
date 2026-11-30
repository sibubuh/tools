---
status: done
created: 2026-11-30T15:11:00+07:00
updated: 2026-11-30T16:53:04+07:00
phases:
  - id: 1
    title: Scaffold and the verify gate
    status: committed (35db81c)
  - id: 2
    title: Domain types and the network boundary
    status: committed (5c65e48)
  - id: 3
    title: The source adapters
    status: committed (8c9961f)
  - id: 4
    title: The passive security checks
    status: committed (5e6fe64)
  - id: 5
    title: The comparison rules
    status: committed (1c16103)
  - id: 6
    title: The scan function and the screens
    status: committed (38cc95d)
  - id: 7
    title: The report export, docs sync, and ledger close
    status: committed
---

# Plan 00001: the WordPress comparison tool

## Objective

Scan two WordPress sites and produce one list of findings across content, URLs, typos, SEO, and security, each with its evidence quoted and its fix named. The tool reads sites it does not own, inside the network boundary (`rules.md`).

## Current state

As of the start of phase 2 (the scaffold is committed at `35db81c`):

- The agent system: `AGENTS.md`, `.agents/docs/`, `.agents/skills/`, `.claude/`, plus the human docs `PRODUCT.md`, `DESIGN.md`, `README.md`.
- The app scaffold: `package.json` (version 0.1.0, pinned dependencies), `vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, `biome.json`. One route at `/`, a placeholder, in `src/routes/` with `src/router.tsx` and `src/styles.css`.
- One smoke test, `tests/home.test.ts`. `pnpm verify` is the gate and is green.
- No domain code yet: no `src/lib/`, no `src/server/`, no fetch layer. `DESIGN.md` still carries its draft notice, and `typescript.md` its "not verified yet" notice.
- Node v22.23.2 and pnpm 10.34.5 on the owner's machine, checked 2026-11-30.

## Decisions

Each of these is recorded in `architecture.md` with its rejected alternatives; the short form is here.

- **D1 (owner, 2026-11-30): TanStack Start, not a browser-only SPA.** A browser cannot fetch an arbitrary third-party site (CORS), and the security checks need raw response headers.
- **D2 (owner, 2026-11-30): three sources — REST API, sitemap + HTML crawl, WXR upload — with `auto` preferring REST for the inventory and always fetching HTML for the metadata.** REST carries no `<head>`, and SEO comparison is half the product. Cost: a scan is two passes.
- **D3 (owner, 2026-11-30): typo detection is heuristic.** No dictionary (false positives on every brand name in a bilingual corpus), no model (a key, a per-scan cost, and a client's content sent to a third party).
- **D4 (owner, 2026-11-30): both matching modes ship**, chosen on the form: `strict` by path for staging against production, `fuzzy` by title for two different sites.
- **D5 (owner, 2026-11-30): a scan result lives in memory, keyed by id, with a TTL.** Lost on restart; recorded as a shortcut below.
- **D6 (2026-11-30): every rule emits the same `Finding` shape** (`typescript.md`, "Findings"), so the UI is one component and the report is one function. `suggestion` is mandatory and never generic.
- **D7 (owner, 2026-11-30): the fetcher refuses private and loopback addresses by default, with `SIBUBUH_ALLOW_PRIVATE_HOSTS=1` for the initial target only.** A redirect to a private address is refused even with the flag set. Schemes other than `http` and `https`, and URLs with credentials, are refused. The addresses are checked on what each name resolves to. A redirect is followed only within the same site: the same port, the host with or without `www.`, and the scheme equal or upgraded to https. Recorded in `architecture.md` with its rejected alternatives.
- **D7 consequences (owner, 2026-11-30): DNS rebinding is accepted.** `undici` is not approved; the attacker needs a DNS answer for a host the owner typed, which is weaker than the metadata attack the guard closes. Trigger to pin the connection: R-4 (`roadmap-00001`) lands as a public deployment with a form strangers can submit.

## Execution rules

- `src/lib/**` stays pure: no `fetch`, no `fs`, no clock. Every file there has a test file.
- Only `src/server/http.ts` requests a scanned site, and it enforces the network boundary (`rules.md`). No other module calls `fetch`.
- Only the dependencies approved in `rules.md` ("Approved for plan-00001"). Anything else stops the phase and asks.
- One commit per phase, explicit paths, the message the phase names. `pnpm verify` green before each commit.
- A phase that changes a screen also gets a live run (`AGENTS.md`, "Validation").

## Phases

### Phase 1 — Scaffold and the verify gate

TanStack Start with Vite, Tailwind v4 via `@tailwindcss/vite`, TypeScript strict, Biome, Vitest. One route rendering. `pnpm verify` wired as format-check, lint, typecheck, test, build. Then `shape.md` is rewritten from the real tree and its notice removed.

- Validation: `pnpm verify` exits 0; `pnpm dev` serves the route in a browser; every path in `shape.md` resolves.
- Commit: `chore: scaffold the app and the verify gate`

### Phase 2 — Domain types and the network boundary

`src/lib/types.ts`: `PageRecord`, `SiteSnapshot`, `Finding`, `ScanInput`. `src/server/http.ts`: the single fetch layer — `GET` and `HEAD` only (a refusal, not a convention), declared user agent, 10s timeout, concurrency 6 shared across both sites, capped body, one retry, redirect hops recorded, an off-origin redirect reported and not followed.

- Validation: `pnpm test tests/http.test.ts` — a `POST` throws before any request; the concurrency cap holds under 20 queued URLs; a body over the cap stops reading; three hops are recorded and a sixth is refused.
- Commit: `feat(http): the fetch layer and its boundary`

### Phase 3 — The source adapters

`src/server/sources/rest.ts`, `sitemap.ts`, `html.ts`, `wxr.ts`, wired through `src/server/fetchSite.ts`. Each adapter takes an injected fetcher. REST paginates and falls back to requesting until a short page when `X-WP-TotalPages` is missing. Sitemap tries `/wp-sitemap.xml`, `/sitemap_index.xml`, `/sitemap.xml`, following a sitemap index. HTML parses head and body with cheerio. WXR parses an uploaded export, with external entities off and a size cap.

- Validation: `pnpm test` — each adapter against its fixtures in `tests/fixtures/` (`hogwarts.test`, `gringotts.test`); a site with REST disabled falls back to the sitemap; a failed URL lands on `snapshot.errors` and the scan continues.
- Commit: `feat(sources): read a site through REST, the sitemap, or an export`

### Phase 4 — The passive security checks

`src/server/security.ts`: HTTPS enforcement and the HTTP→HTTPS redirect; HSTS, CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`; version disclosure (`X-Powered-By`, `Server`, `<meta name="generator">`, `/readme.html`); user enumeration (`/wp-json/wp/v2/users`, `/?author=1`); `/xmlrpc.php`; directory listing on `/wp-content/uploads/`; the fixed list of exposed files; plugin and theme versions from asset `?ver=` parameters, as inventory only.

- Validation: `pnpm test tests/security.test.ts` — each check has a positive and a negative fixture; the probe list is fixed and counted (no path is constructed from site content); a secret found in a fixture is reported by location and kind, never by value.
- Commit: `feat(security): the passive checks of one site`

### Phase 5 — The comparison rules

`src/lib/compare/`: `match.ts` (strict by path, fuzzy by Dice coefficient over title bigrams at 0.6, greedy), `content.ts` (word-level diff, similarity, missing and thin pages), `url.ts`, `seo.ts`, `typos.ts`, and `index.ts` running them all.

- Validation: `pnpm test` — every rule has a positive and a negative case; a self-scan fixture yields 100% similarity and zero content findings; the Indonesian fixtures in `tests/fixtures/` produce no typo finding (reduplication, decimal separators, acronym runs).
- Commit: `feat(compare): the five rule families`

### Phase 6 — The scan function and the screens

`src/server/scan.ts` (zod-validated input, the authorization assertion checked server-side) and `src/server/store.ts` (a `Map` with a TTL and an unguessable id). The routes: the scan form, and `/scan/$scanId` with its category and severity filters (links that set the URL, not tabs), the score header, the finding list, the inline diff view, and the security matrix, against `DESIGN.md`. `DESIGN.md` is then rewritten from what shipped.

- Validation: `pnpm verify` green; a live run — scan one site against itself at 5 pages and confirm 100% similarity and identical page sets, then two different sites and confirm the missing-page findings populate; an unreachable host shows an error and does not crash; a scan request without the authorization flag is refused by the server function, tested directly.
- Commit: `feat(scan): the scan function and the result screens`
- Phase note (2026-11-30, at `38cc95d`): the wording was changed after the commit to match what shipped. The original named category tabs and a validation that `onlyInA`/`onlyInB` populate. What shipped: category and severity filters are links that set the URL, and the live run checked missing-page findings, because the result has no `onlyInA`/`onlyInB` fields. The code is the reference.

### Phase 7 — The report export, docs sync, and ledger close

`src/lib/report.ts` (Markdown and JSON, with page text escaped). `docs/` gets its first pages. `index.md`, `rules.md`, `typescript.md`, and `architecture.md` are swept; the plan is archived with a handover.

- Validation: `pnpm verify` green; a downloaded Markdown report opens with no live markup from a scanned page; every path named in the agent docs resolves (`grep`).
- Commit: `feat(report): export a scan, and close the plan`

## Test matrix

| Case | Where | Status |
| --- | --- | --- |
| `http.ts` refuses every method but `GET` and `HEAD` | `tests/http.test.ts` | built |
| Concurrency, timeout, body cap, retry, redirect hops | `tests/http.test.ts` | built |
| Addresses, schemes, credentials, the development flag | `tests/http.test.ts` | built |
| The domain types' shape, WXR variant without security | `tests/types.test.ts` | built |
| REST pagination, including a missing `X-WP-TotalPages` | `tests/rest.test.ts` | built |
| Sitemap: core path, plugin path, nested index, none at all | `tests/sitemap.test.ts` | built |
| HTML: entities decoded once, missing canonical, duplicate canonical, non-UTF-8 | `tests/html.test.ts` | built |
| WXR: external entities off, size cap, missing metadata | `tests/wxr.test.ts` | built |
| `fetchSite`: REST fallback, a failed URL, off-site links, `maxPages` | `tests/fetchSite.test.ts` | built |
| Each security check, positive and negative | `tests/security.test.ts` | built |
| Matching: strict, fuzzy, duplicate titles, zero pages on one side | `tests/match.test.ts` | built |
| Each comparison rule, positive and negative | `tests/{content,url,seo,typos}.test.ts` | built |
| Indonesian copy produces no typo finding | `tests/typos.test.ts` | built |
| A scan without the authorization flag is refused | `tests/scan.test.ts` | built |
| E2E in a browser | live run, phase 6 | built (live `pnpm dev` run, phase 6) |
| The Markdown report escapes scanned text; the JSON is the findings | `tests/report.test.ts` | built |
| A diff over the 20,000-word cap sets the truncation flag | `tests/content.test.ts` | built |
| No comment cites a doc, plan, roadmap entry, or decision | `tests/repo.test.ts` | built |

No test reaches the network: the fetcher is injected and the fixtures are the sites.

## Out of scope

- Any check that writes to a scanned site, logs in, or probes beyond what the site publishes (`rules.md`).
- Vulnerability data for the harvested plugin and theme versions — `roadmap-00001`, R-1.
- Scan progress streaming — `roadmap-00001`, R-2.
- Persistence, scheduling, and multi-user access — the deployment target is still an open decision (`architecture.md`).
- Fixing anything on a scanned site. The tool reports.

## Known shortcuts

- `shortcut: the scan runs synchronously in one server function, no progress streaming; upgrade to SSE or a job queue when the page cap goes above 100.`
- `shortcut: scan results live in an in-memory Map with a TTL, lost on restart; move to SQLite when a result needs to outlive the process.`
- `shortcut: the address check resolves a name and fetch resolves it again, so a DNS answer that changes between the two (rebinding) is not caught; accepted by D7 for a process its owner runs, pin the connection to the checked address (an approved dispatcher package) when R-4 (`roadmap-00001`) lands as a public deployment with a form strangers can submit.`

## Close

All seven phases are committed, and the closing sweep is in the phase 7 commit. The handover is `handover-00001-close-the-first-plan.md`. It lists the open threads: the archive move of this file, the live checks and the design-hook triage that were taken on trust, and the owner's checks.

Phase 7 note: the move of this file to `archive/` was blocked by the permission system during phase 7 and was carried out afterwards by the coordinator, in the same commit as this note.

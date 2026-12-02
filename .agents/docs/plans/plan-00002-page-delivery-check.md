---
status: approved
created: 2026-12-02T11:40:00+07:00
updated: 2026-12-02T15:50:00+07:00
references:
  - .agents/docs/architecture.md
  - .agents/docs/rules.md
  - .agents/docs/typescript.md
  - .agents/docs/shape.md
phases:
  - id: 1
    title: The two tools get an index and their own paths
    status: committed (93c8ba0)
  - id: 2
    title: The assets a page references
    status: committed (9a519df)
  - id: 3
    title: The delivery rules
    status: committed (95216b5)
  - id: 4
    title: The delivery score and its grade
    status: committed (0b43ddb)
  - id: 5
    title: Measure one page within the request budget
    status: committed (9da490b)
  - id: 6
    title: The check runs behind an authorized server function
    status: committed (a1ebea6)
  - id: 7
    title: The speed check has a form and a report page
    status: committed (ce9744d)
---

# Plan 00002: the page delivery check

## Objective

A second tool in this repository, independent of the comparison: it reads **one** page, measures
what the server sends and how it is delivered, and reports a 0–100 score with a letter grade,
broken down into four aspects, plus findings that each name a fix. It lives at `/speed`; `/`
becomes an index of the two tools and the comparison moves to `/compare`.

Ships in **0.2.0**. Every new exported item carries `@since 0.2.0`.

## Current state

- `main` at `d56d7fd` holds the whole comparison tool, merged as PR #1.
- `src/server/http.ts` is the only module that requests a scanned site; `createFetcher()` returns a
  `Fetcher` with one `send` method, GET and HEAD only, a per-instance semaphore of 6.
- `src/server/security.ts` is the shape this tool's measurement module mirrors: module-level const
  tables, one `Promise.all` of fixed probes, an `answerOf` funnel, a `found()` id factory, and a
  `read` flag so silence is never a pass.
- `src/lib/compare/` is the shape the pure half mirrors: I/O-free rules, one test file per module.
- `src/server/store.ts` is hard-typed to `HeldScan`.
- `tests/support/stub.ts` records request URLs but not methods.
- No route, type, or component in the tree is shared with a second tool yet.

## Decisions

**D11 (owner, 2026-12-02): sibubuh-tools becomes a suite of tools, not one tool.** `/` is an index;
each tool owns a path and its own types. `PRODUCT.md`'s "The comparison is the product" is
rewritten, not worked around.

**D12 (owner, 2026-12-02): performance is measured by this project, passively, with no new
dependency.** The owner chose this over the Google PageSpeed Insights API (an API key, a daily
quota, and a client's address sent to Google) and over a local Lighthouse run (a ~300 MB headless
browser and a scan measured in minutes). The cost is that no Core Web Vital can be measured at all.

**D13 (plan): the speed check gets its own finding type, `PerfFinding`.** `Finding.category` has
five members and `Finding.site` is `'a' | 'b' | 'both'`; neither fits a one-page check, and adding
to them would edit `FindingList.tsx`, `scan.$scanId.tsx` and `report.ts` for nothing gained. The
five shared field names are kept identical so a future merge is mechanical.

**D14 (plan): the headline is labelled "Delivery score", not "Performance score".** A reader who
compares a "performance score" to Lighthouse and finds it disagrees concludes the tool is broken.
The grade is only defensible under a name that matches what was measured. One-word revert if the
owner disagrees.

**D15 (plan): an aspect that could not be measured is excluded from the score's denominator.**
Not 100 (which rewards a page for having nothing to measure) and not 0 (which punishes a text-only
page). Below two measured aspects there is no total and no grade at all, and a document that could
not be read produces no score — an error page, never an F.

Full records in `architecture.md`.

## Execution rules

- One commit per phase, `pnpm verify` green before each.
- The branch is `feat/page-delivery-check`.
- A phase's documentation lands in the phase's own commit (`rules.md`, "Where a fact lives").
- No rule in this tool ever emits `critical`: one measurement from one location is not proof.
- A band letter is never written glued to a number (`D60`): `tests/repo.test.ts:41` bans `\bD\d+\b`
  in comments and test names.
- Never write the bare word `fetch` immediately before an open paren, in code **or in a comment**:
  `tests/repo.test.ts:53` matches the source text, not the AST.

## Verified before the plan was written

Probed on Node v22.23.2 against a local gzip and brotli origin. The compression rule and the whole
weight aspect depend on these three answers:

| Question | Answer |
| --- | --- |
| Does Node's `fetch` send `accept-encoding` by default? | Yes, `gzip, deflate`. **Not `br`.** |
| Is `content-encoding` readable after undici decompresses? | Yes. |
| Is `content-length` the wire size or the decoded size? | **The wire size.** A 50,000-byte body served gzipped reported `content-length: 83` with `bytes.byteLength === 50000`. |

So `transferBytes = content-length ?? (content-encoding === null ? bytes.byteLength : null)`, and
an unmeasured asset is **never counted as zero**. Because the default omits `br`, phase 5 sets
`accept-encoding: gzip, deflate, br` explicitly in `http.ts`; undici decodes brotli correctly
(verified), so this is behaviour-neutral for the comparison tool.

## The request budget

At most **27 requests, 12 of them `HEAD`**. The claim that goes in `docs/`: *the whole check costs
the site less than one person visiting the page in a browser.*

| Part | Requests | Method | Chosen by |
| --- | --- | --- | --- |
| Document timing | exactly 3 | GET | — |
| Stylesheets | ≤ 6 | GET | render-blocking first, then document order |
| Scripts | ≤ 6 | GET | blocking head scripts first, then document order |
| Images | ≤ 12 | HEAD | first 12 in document order |

Twelve images and not forty: document order is the only proxy for "above the fold" without
rendering, and its accuracy decays fast down the page. Images are never retried with GET when HEAD
is refused — a fallback turns a 12-request budget into 12 unbounded downloads.

## Phases

### Phase 1 — The two tools get an index and their own paths

`src/routes/index.tsx` becomes the tool index (one card per tool, a line on what it does, a link).
`src/routes/compare.index.tsx` renders `ScanForm` unchanged; `src/routes/scan.$scanId.tsx` is
renamed `src/routes/compare.$scanId.tsx`. There is no `compare.tsx`: the `index` token gives the
parent path without a layout route, so no `<Outlet />` is needed. Three call sites move:
`navigate({ to: '/scan/$scanId' })` in `ScanForm.tsx`, and the two "New scan" links in the result
page, which now point at `/compare`. `PRODUCT.md` is reframed as a suite, `README.md` names both
tools, `DESIGN.md` gains its layout rows, `docs/index.md` is retitled off "Reading a comparison".
No new logic.

- Validation: `pnpm verify`; `src/routeTree.gen.ts` regenerates with `/`, `/compare`,
  `/compare/$scanId`; a live run shows `/` listing two tools and `/compare` still scanning.
- Commit: `feat(routes): the two tools get an index and their own paths`

### Phase 2 — The assets a page references

`src/lib/perf/types.ts` and `src/lib/perf/assets.ts`, pure. `markupFacts(html, pageUrl)` parses with
cheerio **without** removing `script, style, noscript, template` — that removal in `parseLivePage`
(`sources/html.ts`) is why it is unusable here; the pattern to copy is `assetFindings` in
`security.ts`, which resolves each `new URL(raw, base)` inside a `try`. Reads stylesheets (with
`media`), scripts (`async`, `defer`, `type`, head ancestry), images (`width`+`height`, `loading`,
`data-src`, a `<picture>` sibling offering webp or avif), and counts `iframe[src]` and
`link[rel=preload]` without ever requesting them. `srcset` contributes its first candidate only.
`assetBudget(facts)` applies the 6/6/12 quota.

- Validation: `pnpm verify`; `tests/perfAssets.test.ts` covers a `media="print"` sheet counted but
  not blocking, `async`/`defer`/`module` not blocking, `nomodule` skipped, lazy images excluded from
  the referenced count, a `<picture>` webp source, and a malformed `href` skipped without throwing.
- Commit: `feat(perf): the assets a page references`

### Phase 3 — The delivery rules

`src/lib/perf/rules.ts`, pure. One exported `const THRESHOLDS` holds every number, so the rules,
the tests and the `docs/` page cannot disagree. One exported pure function per rule, each tested
with values rather than a stub. Thirteen rules, eleven of them scored:

| Id | Aspect | Threshold | Ceiling |
| --- | --- | --- | --- |
| `document-time` | server | ≤800 ms silent · ≤2000 info · >2000 warning | warning |
| `redirect-chain` | server | 0 silent · 1 silent when an http→https upgrade or a `www` normalisation, else info · ≥2 warning | warning |
| `compression` | delivery | text ≥2,048 bytes with no `content-encoding`; warning when the document itself or ≥100 KB total, else info. One finding, not one per asset | warning |
| `cache-headers` | delivery | max-age ≥86,400 passes; below it, warning when the URL is versioned (`?ver=` or an 8+ char hex segment), info when not; `no-store` info | warning |
| `page-weight` | weight | ≤1.0 MB silent · ≤2.5 MB info · >2.5 MB warning. The wording says "at least" | warning |
| `heavy-image.<slug>` | images | 200–500 KB info · >500 KB warning; the 5 largest plus a count | warning |
| `legacy-image-format` | images | JPEG/PNG/GIF ≥100 KB with no modern `<picture>` sibling | **info only** |
| `render-blocking-script` | delivery | head `<script src>` with no `async`/`defer`/`module`, plus inline head blocks ≥2 KB. 0 silent · 1–2 info · ≥3 warning | warning |
| `head-stylesheets` | delivery | ≤5 silent · ≥6 info. Reports the **count**, never "render-blocking CSS" | **info only** |
| `request-count` | weight | ≤40 silent · ≤80 info · >80 warning. Lazy images excluded | warning |
| `broken-asset.<slug>` | delivery | 404/410/5xx warning · 401/403 info · 405/501 and timeouts are gaps, not findings | warning |
| `lazy-loading` | **none** | images after the first 3 with no `loading="lazy"` and no `data-src`; ≥5 → info | info |
| `image-dimensions` | **none** | ≥3 `<img>` missing both `width` and `height` | info |

Each threshold exists to keep a deliberate choice from reading as a defect: one redirect is
normally correct; a head stylesheet is render-blocking by design; PNG is right for sharp edges; the
first screen's images must *not* be lazy and we cannot see the fold; we send no `Referer` and a
declared bot user agent, so hotlink protection and a WAF will 403 or 405 us on a site that serves
browsers perfectly. `minification` and `third-party-count` are cut: the first misfires on source
maps and licence banners and is already covered by compression and weight, and the second reads
every asset subdomain as third-party, because `sameSite()` allows only a `www.` difference.

- Validation: `pnpm verify`; `tests/perfRules.test.ts` covers both sides of every threshold
  (799/800, 2000/2001, 2047/2048, 199 KB/200 KB/501 KB, 5/6, 40/41/81), the redirect exemptions,
  `broken-asset` 403 → info and 405 absent, a non-generic suggestion on every finding, an id stable
  across two runs, and that **no rule emits `critical`**.
- Commit: `feat(perf): the delivery rules`

### Phase 4 — The delivery score and its grade

`src/lib/perf/score.ts` and `src/lib/perf/index.ts`, pure and deterministic: `perfScore` reads no
clock and no randomness. One documented ramp, no opaque curve:
`ramp(value, good, bad)` is 100 at or below `good`, 0 at or above `bad`, a straight line between,
clamped, rounded only at display time.

| Aspect | Weight | Subscore |
| --- | --- | --- |
| server | 30 | `0.8 × ramp(documentMs, 500, 3500)` + `0.2 × hopScore` (`0 → 100`, `1 → 75`, `2 → 40`, `≥3 → 0`) |
| weight | 25 | `0.7 × ramp(totalTransferBytes, 800_000, 4_000_000)` + `0.3 × ramp(referencedCount, 30, 100)` |
| delivery | 25 | weighted mean of compression `0.4`, caching `0.3`, render-blocking `0.2` (`ramp(blockingHeadScripts + max(0, headStylesheets − 2), 0, 6)`), integrity `0.1`; an unmeasurable component is dropped and the rest re-normalised |
| images | 20 | `0.75 × ramp(totalImageBytes, 400_000, 3_000_000)` + `0.25 × ramp(legacyBytesOver100KB, 0, 1_500_000)` |

Image bytes count twice, inside weight and inside images. Kept deliberately — burying images in
"weight" hides the most actionable thing a WordPress owner can fix — and mitigated by giving images
20 rather than the 30 it would earn if it were independent. `docs/` says so rather than hiding it.

Two consistency rules: the quantity a rule scores is exactly the quantity its finding reports (the
format component scores `legacyBytesOver100KB`, the same 100 KB floor the finding uses), and a rule
that can only emit `info` gets a small share while a rule that cannot tell a choice from a defect
gets none — which is why `lazy-loading` and `image-dimensions` score nothing.

`total = Σ(weightᵢ × subscoreᵢ) / Σ(weightᵢ)` over measured aspects only, rounded once.
Bands: A 90–100, B 80–89, C 70–79, D 60–69, F 0–59.

- Validation: `pnpm verify`; `tests/perfScore.test.ts` covers `ramp` at and between its anchors,
  every band edge, a perfect and a worst-case measurement, no images → `score: null` with the total
  over weight 75 (and a different sentence for "no images on this page" than for "could not be
  measured"), one aspect only → `total: null` and `grade: null`, a dropped delivery component
  re-normalising, determinism across two runs, and the two unscored rules not moving the total.
- Commit: `feat(perf): the delivery score and its grade`

### Phase 5 — Measure one page within the request budget

`src/server/perf/measure.ts`. `measurePage(fetcher, url, { now })` never throws; a failure is a
message, as `readPage` does. The document pass is **strictly serial with nothing else in flight**:
one GET recorded as `coldMs` whose bytes are the HTML and are never scored, then two more, and
`documentMs = min(warmMs)`. The serialisation is the validity of the number, not an optimisation —
`MAX_CONCURRENCY` is per-fetcher and the semaphore wait sits inside the timed region, so an asset
queued during the document timing would measure our own queue. `min` rather than a mean because
`http.ts` retries once on a network error and the outcome carries no attempt count, so a blip
silently doubles a sample and the lower of two discards it.

Then one `Promise.all` over the ≤24 budgeted references through the **same fetcher instance**,
mirroring `checkSecurity`'s funnel: a failure becomes a gap and `null`, and the check continues.
Text assets are GET (the body is the size when `content-length` is absent); images are HEAD with no
GET fallback. This phase also sets `accept-encoding: gzip, deflate, br` in `http.ts`, and adds an
additive `sent: FetchRequest[]` plus an optional per-URL `failure` to `tests/support/stub.ts`,
leaving `requests: string[]` exactly as it is so no existing test changes.

Four failure paths are explicit: a document that fails produces **no report and no grade**; a
document over 2 MiB loses its bytes to `readCapped`, so there is no markup at all and the check
degrades to the server aspect with the rest stated as gaps; an asset redirecting off-site returns a
3xx response with empty bytes and a null content type, which must be caught on the status or it
reads as a zero-byte asset; and a 405 on a HEAD, a timeout, and a missing `content-length` are all
gaps, never findings. Asset timings are recorded for diagnostics and **never** feed a rule or a
subscore: up to 24 requests contend for 6 slots, so each one's wall time is mostly our own queue.

- Validation: `pnpm verify`; `tests/perfMeasure.test.ts` proves the three document GETs precede
  every asset request, the 6/6/12 quota holds against a page referencing 200 assets, images are
  HEAD and text is GET, a `data:` URL and a duplicate are never requested, `documentMs` is the
  minimum of the two warm samples under a scripted clock, and each failure path above. **No test
  asserts a real elapsed duration.**
- Commit: `feat(perf): measure one page within the request budget`

### Phase 6 — The check runs behind an authorized server function

`src/server/store.ts` becomes generic: `createStore<T extends { id: string; createdAt: number }>({ ttlMs, max })`,
with `holdScan`/`heldScan` kept as two-line wrappers at their exact current signatures including the
`now` parameter, so `scan.ts` and `tests/scan.test.ts` are untouched. The subtle part — the expiry
sweep and the eviction loop relying on `Map` insertion order — then exists once instead of twice.
The new tool holds at most 50 checks, since a check holds one page rather than two 200-page
snapshots.

`src/server/perf/check.ts` declares `runCheck`, `getCheck` and `getCheckReport` with zod at the
boundary and the authorization **in the schema**, as `scan.ts` does: `authorized: z.literal(true, …)`
so a request without it fails validation before the handler and no network traffic happens.
`src/lib/perf/report.ts` renders the Markdown and JSON, reusing `inline` and `fenced` from
`src/lib/report.ts` (already exported and pure, so nothing shared is edited).

- Validation: `pnpm verify`; `tests/perfCheck.test.ts` proves an absent or `false` `authorized` is
  refused with **zero recorded requests**, a non-http scheme and a bare host are refused by the
  validator, and an unknown or expired id returns null; `tests/store.test.ts` proves the cap evicts
  the oldest check and the scan store is unaffected; `tests/perfReport.test.ts` proves a hostile
  asset URL is escaped and the evidence fenced.
- Commit: `feat(perf): the check runs behind an authorized server function`

### Phase 7 — The speed check has a form and a report page

`src/routes/speed.index.tsx` and `src/routes/speed.$checkId.tsx`, plus four components.
`SpeedForm` follows `ScanForm`'s idioms exactly: `noValidate`, validation inline in `onSubmit` into
a `role="alert"` box, the button live except while pending, a bare host read as `https://`, and the
pure `toCheckUrl` exported for its test. `SpeedScore` shows the total, the grade letter, one bar per
aspect and the coverage line. `MeasurementTable` carries the raw numbers and the disclosure
sentences — not decoration: the disclosure is what keeps the score honest. `SpeedFindingList` has no
filters and no paging, because the list is short by construction.

`FindingCard` serves both tools after a five-line change: its prop becomes
`{ severity, label?, pageUrl?, title, detail, suggestion }`, rendering the label span only when
given; `FindingList` passes `siteLabel(finding.site)` and the speed list passes the aspect.
`SeverityBadge` is reused untouched. `src/styles.css` gains one `light-dark()` pair,
`--color-good` and `--color-good-surface`: A and B read `good`, C reads `warning`, D and F read
`critical`, with the letter carrying the judgement without colour.

`docs/speed.md` and `DESIGN.md` land here, as does the "what this check cannot see" block, which is
printed **on the report page** and not only in `docs/`.

- Validation: `pnpm verify`; a live run on a scratch port with the owner's permission to check one
  real site, with the request count confirmed ≤27 from the dev log; the owner clicks through both
  forms in a real browser.
- Commit: `feat(perf): the speed check has a form and a report page`

## Test matrix

| Case | Where | Status |
| --- | --- | --- |
| The three document GETs precede every asset request | `tests/perfMeasure.test.ts` | pending |
| ≤24 asset requests from a page referencing 200; the 6/6/12 quota | `tests/perfMeasure.test.ts` | pending |
| Images are HEAD, text is GET | `tests/perfMeasure.test.ts` | pending |
| A `data:` URL and a duplicate are never requested | `tests/perfMeasure.test.ts` | pending |
| `documentMs` is the minimum of two warm samples, not the mean | `tests/perfMeasure.test.ts` | pending |
| `coldMs` is recorded and never scored | `tests/perfMeasure.test.ts` | pending |
| A document timeout yields no score | `tests/perfMeasure.test.ts` | pending |
| A document over 2 MiB scores the server aspect only | `tests/perfMeasure.test.ts` | pending |
| A 405 on an image HEAD is a gap, with no GET following | `tests/perfMeasure.test.ts` | pending |
| A missing `content-length` with an encoding is excluded from the sum, never zero | `tests/perfMeasure.test.ts` | pending |
| An off-site 3xx asset is not counted as zero bytes | `tests/perfMeasure.test.ts` | pending |
| `script`/`style` are not stripped; `media="print"` is counted but not blocking | `tests/perfAssets.test.ts` | pending |
| `async`/`defer`/`module` not blocking; `nomodule` skipped | `tests/perfAssets.test.ts` | pending |
| `srcset` contributes its first candidate only | `tests/perfAssets.test.ts` | pending |
| Lazy images are excluded from the referenced count | `tests/perfAssets.test.ts` | pending |
| A `<picture>` webp source sets the modern-sibling flag | `tests/perfAssets.test.ts` | pending |
| A malformed `href` is skipped without throwing | `tests/perfAssets.test.ts` | pending |
| Every rule, both sides of its threshold | `tests/perfRules.test.ts` | pending |
| The redirect scheme-upgrade and `www` exemptions | `tests/perfRules.test.ts` | pending |
| `broken-asset`: 404 warning, 403 info, 405 absent, timeout absent | `tests/perfRules.test.ts` | pending |
| Every finding has a non-generic suggestion and a stable id | `tests/perfRules.test.ts` | pending |
| No rule emits `critical` | `tests/perfRules.test.ts` | pending |
| `ramp` at, below, above and between its anchors | `tests/perfScore.test.ts` | pending |
| Every band edge: 59, 60, 69, 70, 79, 80, 89, 90, 100 | `tests/perfScore.test.ts` | pending |
| A perfect and a worst-case measurement; never negative | `tests/perfScore.test.ts` | pending |
| No images → `score: null`, total over weight 75, "no images on this page" | `tests/perfScore.test.ts` | pending |
| Every image HEAD refused → the same arithmetic, the gap wording | `tests/perfScore.test.ts` | pending |
| Fewer than two aspects → `total: null` and `grade: null` | `tests/perfScore.test.ts` | pending |
| A dropped delivery component re-normalises the rest | `tests/perfScore.test.ts` | pending |
| The same measurement scores identically twice | `tests/perfScore.test.ts` | pending |
| The two unscored rules do not move the total | `tests/perfScore.test.ts` | pending |
| `authorized` absent or `false` is refused with zero recorded requests | `tests/perfCheck.test.ts` | pending |
| A non-http scheme and a bare host are refused by the validator | `tests/perfCheck.test.ts` | pending |
| An unknown and an expired id return null | `tests/perfCheck.test.ts` | pending |
| The check store's cap evicts the oldest; the scan store is unaffected | `tests/store.test.ts` | pending |
| The Markdown escapes a hostile asset URL and fences evidence | `tests/perfReport.test.ts` | pending |
| The report carries the disclosure and coverage lines | `tests/perfReport.test.ts` | pending |
| `toCheckUrl` adds `https://` to a bare host; null when empty | `tests/speedForm.test.ts` | pending |
| The speed routes declare a component | `tests/home.test.ts` | pending |

## Out of scope

- A crawl beyond the one page the owner typed.
- A history, or a comparison between two runs of the same page.
- Any rendering, scripting, or layout measurement, and therefore every Core Web Vital.
- Any third-party data: no PageSpeed Insights, no CrUX, no vulnerability feed.
- The `minification` and `third-party-count` rules, cut in phase 3 for the reasons given there.
- A shared navigation bar. The index lists both tools; a nav for two items is decoration.

## Known shortcuts

Each lands as a literal comment at its code site:

```text
shortcut: the document time is the lowest of two warm samples from one server in one location, so it is a single point and not a distribution; upgrade to a median of five, or to several locations, when the tool runs on more than one host.
shortcut: a retry inside the fetch layer is invisible from outside, so an inflated sample is only discarded because the lower of two is taken; upgrade when the outcome carries an attempt count.
shortcut: at most 24 assets are measured in document order, so page weight is a lower bound and never a total; upgrade the budget when a check is made on request rather than from a public form.
shortcut: images are measured with HEAD and never retried with GET, so an origin that refuses HEAD yields no image sizes; upgrade with a GET fallback only alongside a per-check byte budget.
shortcut: only the first candidate of a srcset is measured, because choosing a candidate needs a viewport; upgrade when the tool renders.
shortcut: assets referenced only from CSS (background images, fonts) are never measured, because the CSS is not parsed; upgrade by reading url() in the stylesheets already downloaded.
shortcut: transferred size comes from content-length, and a chunked compressed response without it is recorded as unmeasured rather than estimated; upgrade when the fetch layer reports the bytes it read off the socket.
shortcut: a URL counts as versioned when it carries ?ver= or an eight-character hex path segment, which misses other cache-busting schemes; upgrade when a site is reported where it misfires.
shortcut: the first three images are exempt from the lazy-loading rule as a stand-in for the fold, which is not rendered; upgrade when the tool renders.
shortcut: a check is held in memory for one hour with no persistence, so a restart loses it; upgrade when checks need to be compared across time.
```

## What this check cannot see

Printed on the report page, not only in `docs/`. It reads what a page sends; it does not open the
page in a browser. No LCP, CLS, INP, FCP, TBT or Speed Index — every Core Web Vital needs a
renderer. No field data and no real-user timings. Nothing a script builds after load. No layout
shift, font swap, or anything visual. No per-hop timing and no first byte separated from transfer:
the fetch layer reports one duration for the whole chain. No HTTP version, no connection reuse, and
no way to tell an edge from an origin beyond an `age` or `x-cache` header. No fonts, video, iframe
content, or anything referenced only from CSS. Nothing a logged-in visitor sees.

## Close

The plan closes when phase 7 is committed, `pnpm verify` is green, the live run in phase 7's
validation has been done, and the owner has clicked through both forms. It then moves unchanged to
`.agents/docs/archive/`.

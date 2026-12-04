---
status: in-progress
created: 2026-12-03T10:04:22+07:00
updated: 2026-12-04T14:19:47+07:00
references:
  - .agents/docs/architecture.md
  - .agents/docs/rules.md
  - .agents/docs/typescript.md
  - .agents/docs/shape.md
phases:
  - id: 0
    title: The plan, the decision records, and the widened boundary
    status: committed (1b4ea9f)
  - id: 1
    title: The delivery check becomes a tabbed site audit
    status: committed (184c743)
  - id: 2
    title: DNS records, a TLS handshake, and a declared accept header
    status: committed (b6a69f4)
  - id: 3
    title: The SEO tab
    status: committed (9c3d15a)
  - id: 4
    title: The security tab
    status: committed (880f576)
  - id: 5
    title: The DNS tab
    status: committed (d51f1e5)
  - id: 6
    title: The SSL tab
    status: committed (06585cd)
  - id: 7
    title: The domain expiration tab
    status: committed (d56686c)
  - id: 8
    title: The audit's pages and the closing sweep
    status: committed (1465b5a)
---

# Plan 00003: the site audit's six tabs

## Objective

`/speed` today measures one page's delivery and reports it as four weighted aspects in a single
flat list. This plan regroups that report into six tabs — Security, Performance, SEO, DNS Lookup,
SSL Scanner, Domain expiration — behind one renamed tool, **Site audit at `/audit`**. Five of the
six categories do not exist yet, and three need network capabilities (a DNS record lookup, a TLS
handshake, an RDAP lookup) this project has never used. Each category keeps or gains one score,
and one overall total with a letter grade sits above all six.

Ships in **0.2.0**, the project's first release, alongside the delivery check. Every new exported
item carries `@since 0.2.0`. The `/speed` lines already sitting in `CHANGELOG.md`'s `[Unreleased]`
section are rewritten in phase 8, not appended to: that path never reached a user.

## Current state

- `feat/site-audit` is cut from `feat/page-delivery-check`, carrying `plan-00002`'s seven phase
  commits. `plan-00002` is "done" but not yet archived, awaiting the owner's click-through
  (`.agents/docs/index.md:47`).
- `src/server/http.ts` is the only module that calls `fetch(` (`tests/repo.test.ts:51-56`).
  `createFetcher()` (`src/server/http.ts:45-57`) returns one `Fetcher`, `GET`/`HEAD` only;
  `MAX_CONCURRENCY = 6` (`src/server/http.ts:12`); the semaphore wait sits inside the timed region
  (`src/server/http.ts:55`); `REQUEST_TIMEOUT_MS = 10_000` (`src/server/http.ts:11`).
- `src/server/http.ts:4` already imports `lookup` from `node:dns/promises` for its own address
  check; no other DNS record type is queried anywhere in the tree today, and nothing imports
  `node:tls`.
- `sameSite()` (`src/server/http.ts:203-208`) matches by `www.`-stripping only, by deliberate
  choice and not a public suffix list (`src/server/http.ts:201-202`). The DNS-rebinding shortcut —
  a public name can answer one address for the address check and another for the connection
  `fetch` itself makes — is recorded at `src/server/http.ts:306-310`.
- `src/server/security.ts:155` declares `checkSecurity(fetcher, origin, site: Site)`; `site` is not
  yet nullable. Its 11 fixed probes are built at `src/server/security.ts:172-183`; `found()`
  (`src/server/security.ts:457`) builds every finding's id as `security.<rule>.<site>`. The
  CVE/cipher-feed refusal is recorded at `src/server/security.ts:373-374`.
- `src/lib/compare/seo.ts:25` declares `seoFindings(pages: LivePage[], site: 'a' | 'b')`, pure.
  `src/server/sources/html.ts:35` declares `parseLivePage`, which builds the `LivePage` that
  `seoFindings` reads.
- `src/lib/perf/types.ts:23` declares `PerfGrade = 'A' | 'B' | 'C' | 'D' | 'F'`, a standalone type
  shared with nothing else in the tree.
- `src/lib/perf/score.ts:222-229` excludes an unmeasured aspect from the score's denominator and
  returns `{ total: null, grade: null }` below two measured aspects — the rule the audit's
  six-category total reuses.
- `src/lib/types.ts:165-168` declares `FetchRequest = { method: string; url: string }`, with no
  `accept` field.
- `src/components/FindingList.tsx:111-135` declares `FilterLink`, a `<Link>` carrying a
  search-param patch and `aria-current`; its active style
  (`aria-[current=true]:bg-ink aria-[current=true]:text-page`) is at
  `src/components/FindingList.tsx:131`.
- `.agents/docs/archive/plan-00001-wordpress-comparison-tool.md:105` records "links that set the
  URL, not tabs" as the shipped design for the comparison's category and severity filters.
- `src/routes/compare.$scanId.tsx:14-22` is the `validateSearch` pattern to copy: a zod object with
  `.catch()` per field.
- `src/routes/speed.index.tsx` and `src/routes/speed.$checkId.tsx` (`.agents/docs/shape.md:30-31`)
  are the routes the audit replaces. No redirect exists from `/speed` today, and none ships: it
  never reached a release (`rules.md`, no backward compatibility).
- `tests/repo.test.ts:41` bans `\bD\d+\b` and a doc citation in a source comment or test name;
  `tests/repo.test.ts:51-56` pins `fetch(` to `src/server/http.ts` alone.
- `tests/http.test.ts:5-6` is the `vi.mock('node:dns/promises', ...)` pattern the new DNS test seam
  copies.
- `DESIGN.md:56` records "one centred column at every width"; `PRODUCT.md:26` records "a rule that
  cannot tell a problem from a deliberate choice reports `info`, or does not ship."

## Decisions

- **The delivery check becomes a six-category site audit (owner, 2026-12-03).** `/speed` is
  renamed `/audit`; Performance becomes one of six categories, the other five reusing or extending
  existing modules.
- **The network boundary widens from one protocol to three, each with one guarded entry point
  (owner, 2026-12-03).** HTTP(S) stays `src/server/http.ts`'s job; DNS records get
  `src/server/dns.ts`; a TLS handshake gets `src/server/tls.ts`; RDAP is HTTP and goes through the
  existing fetcher. RDAP is the project's first egress to a third party.
- **The tabs are links that write the URL, not a stateful tablist (owner, 2026-12-03).**
  `plan-00001`'s "links that set the URL, not tabs" rejection stands; only the presentation
  changes, copying `FilterLink`'s pattern onto a route.
- **A category score comes from one of two methods, and the total says which (owner, 2026-12-03).**
  Performance keeps its measurement-based ramp; the other five use a deduction scale over their
  findings' severities (25 per critical, 10 per warning, 3 per info, floored at 0). Weights:
  performance 25, security 25, seo 20, ssl 15, dns 10, domain 5.

Full records, each with its rejected alternatives, are in `architecture.md`.

## Execution rules

- One commit per phase, `pnpm verify` green before each.
- The branch is `feat/site-audit`, cut from `feat/page-delivery-check`; that PR has since merged,
  and this branch is rebased onto `main`.
- A phase's documentation lands in the phase's own commit (`rules.md`, "Where a fact lives").
- `src/lib/**` stays pure: no `fetch`, no `fs`, no clock, and now no `node:dns` or `node:tls`
  either — those live behind their own server-side entry points.
- `src/server/http.ts` stays the only module that calls `fetch(`; `tests/repo.test.ts` gains two
  more pins in phase 2: `node:tls` only in `src/server/tls.ts`, `node:dns/promises` only in
  `src/server/http.ts` and `src/server/dns.ts`.
- A band letter is never written glued to a number (`D60`): `tests/repo.test.ts:41` bans
  `\bD\d+\b` in comments and test names.
- Never write the bare word `fetch` immediately before an open paren, in code or in a comment:
  `tests/repo.test.ts:53` matches the source text, not the AST.
- No rule outside Performance emits anything beyond `critical`/`warning`/`info`; Performance's own
  rules still never emit `critical` (carried over from `plan-00002` unchanged).

## The request budget

| Part | To the audited site | Method |
| --- | --- | --- |
| Document timing | 3 | GET |
| Budgeted assets | ≤ 24 | 12 GET, 12 HEAD |
| Security probes | 11 | GET |
| `robots.txt`, `wp-sitemap.xml` | 2 | GET |
| **HTTP total** | **≤ 40** | |
| TLS handshake | 1 connection, **0 requests** | — |
| DNS | 7 queries, to the resolver, not the site | — |
| RDAP | ≤ 2, to rdap.org and the registry host it redirects to, not the site | GET |

The sentence for an angry sysadmin: a whole audit costs the site about 40 requests — still fewer
than the ~70 a browser makes when one person opens the page. Run order is load-bearing: DNS
records first (no HTTP at all, and they produce the addresses the TLS stage needs), then the
document pass serial and alone (three GETs, `documentMs = min(warmMs)`), then everything else in
one `Promise.all` — assets, security probes, robots/sitemap, the TLS handshake, RDAP (to rdap.org,
following its bootstrap redirect to the per-registry host that actually answers — never to the
audited site).

## Phases

### Phase 0 — The plan, the decision records, and the widened boundary

This plan file, four new `architecture.md` decision records (the tool becomes an audit; the
boundary widens to three protocols; tabs are links, overturning `plan-00001`'s stateful-tab
rejection; two scoring methods under one total), `rules.md`'s "The network boundary" section
rewritten for three protocols, and `index.md`'s `plans/` row. No code changes.

- Validation: `pnpm verify` green (the tree is untouched, so this checks nothing broke since the
  last commit).
- Commit: `docs: the plan for the site audit`

### Phase 1 — The delivery check becomes a tabbed site audit

`src/lib/audit/types.ts` (the flat `AuditFinding`/`AuditCategory`/`AuditScore`/`AuditReport` types)
and `src/lib/audit/score.ts` (`scoreFromFindings`, the deduction scale). `PerfGrade`
(`src/lib/perf/types.ts:23`) is deleted; `Grade` is imported from `src/lib/audit/types.ts` in its
place — early-stage project, a replaced name is removed. The routes rename:
`src/routes/audit.index.tsx` and `src/routes/audit.$auditId.tsx` replace `speed.index.tsx` and
`speed.$checkId.tsx`, with `validateSearch` copying `src/routes/compare.$scanId.tsx:14-22`'s
pattern. `AuditTabs` ships with exactly one tab, Performance, assembled from the existing
`PerfReport` through a thin adapter; no new check lands in this phase.

- Validation: `pnpm verify`; `vite build` regenerates `src/routeTree.gen.ts` with `/audit` and
  `/audit/$auditId` and without either `/speed` path; a live run shows the Performance tab
  rendering with its existing score and findings.
- Commit: `feat(audit): the delivery check becomes a tabbed site audit`

### Phase 2 — DNS records, a TLS handshake, and a declared accept header

`src/server/dns.ts` (`lookupRecords`, a `new Resolver({ timeout: 5000, tries: 2 })` from
`node:dns/promises` over A, AAAA, CNAME, MX, NS, TXT, SOA; never throws; refuses `localhost`,
`*.localhost`, and an IP literal before querying) and `src/server/tls.ts` (`inspectCertificate`,
connecting to an address already checked by `isForbiddenAddress` with SNI set to the hostname,
reading the certificate then destroying the socket, with not one byte sent after the handshake).
`FetchRequest` (`src/lib/types.ts:165-168`) gains one optional field, `accept?: string`, set on the
request's `accept` header in `http.ts`. `tests/repo.test.ts` gains its two new pins. No UI and no
tab land in this phase; the two modules are tested in isolation.

- Validation: `pnpm verify`; `tests/repo.test.ts` passes with both new pins; a DNS resolver timeout
  becomes a gap, never an empty array; `localhost` is refused before any query; `rejectUnauthorized:
  false` is asserted by reading the connect options, with no test opening a socket.
- Commit: `feat(net): dns records, a tls handshake, and a declared accept`

### Phase 3 — The SEO tab

`src/lib/audit/seo.ts` adds five single-page rules (`h1-count`, `viewport-missing`, `og-missing`,
`robots-txt-missing`, `sitemap-missing`) alongside the `parseLivePage` → `seoFindings([page], 'a')`
adapter, which reuses `src/lib/compare/seo.ts:25` whole. `robots.txt` and the sitemap are read once
each, inside the request budget. The SEO tab appears in `AuditTabs` and its findings render
through `AuditFindingList`.

- Validation: `pnpm verify`; each new rule has a positive and a negative case; every new rule is
  `info`, since all five are new (none claims the `title-missing`/`description-missing` warning the
  comparison tool already gives, and those two rules never fire twice on a page of one).
- Commit: `feat(audit): the seo tab`

### Phase 4 — The security tab

`checkSecurity`'s third parameter widens from `Site` to `Site | null` (two lines in
`src/server/security.ts`); when `null`, `found()` (`src/server/security.ts:457`) emits
`security.<rule>` with no site suffix and `site: 'both'`. The comparison tool's call sites are
untouched; the audit's adapter calls it with `null` and drops `site` from each finding without a
regex. The Security tab lands in `AuditTabs`.

- Validation: `pnpm verify`; the comparison's existing security tests still pass unchanged; a new
  test asserts a `null`-site id has no site suffix.
- Commit: `feat(audit): the security tab`

### Phase 5 — The DNS tab

`src/lib/audit/dns.ts` (`critical` only for a private or loopback resolved address; `info` for a
missing MX; `warning` for a single NS; a TXT/SPF record reported, never judged) and
`DnsRecordTable`, the evidence panel above the tab's findings.

- Validation: `pnpm verify`; a private A record is `critical`; a missing MX is `info`; a single NS
  is `warning`; a TXT record is reported with no judgement.
- Commit: `feat(audit): the dns tab`

### Phase 6 — The SSL tab

`src/lib/audit/tls.ts` — pure rules over a `CertificateFacts` literal: expired or not-yet-valid is
`critical`; under 14 days to expiry is `warning`, under 30 is `info`; a hostname not covered by the
SAN list is `critical`; TLS 1.0/1.1 is `warning`; a self-signed chain is `warning`, not `critical`;
no CVE or cipher-strength verdict. `CertificatePanel` renders the evidence.

- Validation: `pnpm verify`; expiry boundaries at 13/14/29/30 days; a SAN mismatch; no test opens a
  socket — the rules run over literal `CertificateFacts` values.
- Commit: `feat(audit): the ssl tab`

### Phase 7 — The domain expiration tab

`src/server/rdap.ts` (`lookupRegistration`, GETs `https://rdap.org/domain/<name>` through the
existing fetcher, walking the name by stripping `www.` then one more label on a 404, at most 2
requests), `src/lib/audit/domain.ts` (expired is `critical`; under 30 days `warning`; under 60
`info`; `clientHold` or `pendingDelete` in the RDAP statuses is `warning`; no RDAP answer is a gap,
never a pass and never an F), and `RegistrationPanel`.

- Validation: `pnpm verify`; the label walk stops at 2 requests; a 404 on both yields a gap; a
  malformed JSON body yields a gap, not a throw; the request carries `accept: application/rdap+json`;
  both request URLs are rdap.org, never the audited host.
- Commit: `feat(audit): the domain expiration tab`

### Phase 8 — The audit's pages and the closing sweep

Markdown and JSON reports grouped by category, replacing the delivery check's single-category
report shape; `docs/audit.md`, `docs/dns.md`, `docs/ssl.md`, `docs/domain.md`, `docs/index.md`;
`PRODUCT.md`, `README.md`, `DESIGN.md`, `shape.md`, `CHANGELOG.md` (the `/speed` lines in
`[Unreleased]` rewritten, not appended to, since that path never reached a user); final validation;
close `issue-00002` (already done — it was fixed, closed, and archived by an earlier commit on this
branch, ahead of this phase).

- Validation: `pnpm verify`; a live run on a scratch port with all six tabs rendering, each
  `?tab=` value surviving a reload and the back button, and no server error in the dev log; one
  real audit against a site the owner authorizes, with the request count confirmed from the dev
  log to be ≤ 40 and the RDAP lookup confirmed to go only to rdap.org and the registry host it
  redirects to; the owner clicks through `/audit` in a real browser.
- Commit: `docs: the site audit's pages and the closing sweep`

Phase 1 is the riskiest and names its undo: it is one commit, so `git revert <hash>` restores
`/speed` whole. Phases 3 to 7 are independent of each other — a failing one can be dropped without
touching the rest.

## Test matrix

| Case | Where | Status |
| --- | --- | --- |
| `fetch(` appears only in `src/server/http.ts` | `tests/repo.test.ts` | done |
| `node:tls` appears only in `src/server/tls.ts` | `tests/repo.test.ts` | done |
| `node:dns/promises` appears only in `src/server/http.ts` and `src/server/dns.ts` | `tests/repo.test.ts` | done |
| `vi.mock('node:dns/promises')` stubs the resolver, as `tests/http.test.ts:5-6` already does | `tests/auditDns.test.ts` | done |
| A resolver timeout becomes a gap string, never an empty array | `tests/auditDns.test.ts` | done |
| `localhost` is refused before any query | `tests/auditDns.test.ts` | done |
| A private A record is `critical` | `tests/auditDns.test.ts` | done |
| A missing MX record is `info` | `tests/auditDns.test.ts` | done |
| A single NS record is `warning` | `tests/auditDns.test.ts` | done |
| A TXT/SPF record is reported, never judged | `tests/auditDns.test.ts` | done |
| The rules run over a `CertificateFacts` literal; no test opens a socket | `tests/auditTls.test.ts` | done |
| Expiry boundaries at 13/14/29/30 days | `tests/auditTls.test.ts` | done |
| A SAN mismatch is `critical` | `tests/auditTls.test.ts` | done |
| `rejectUnauthorized: false` is asserted by reading the connect options | `tests/auditTls.test.ts` | done |
| TLS 1.0/1.1 is `warning` | `tests/auditTls.test.ts` | done |
| A self-signed chain is `warning`, not `critical` | `tests/auditTls.test.ts` | done |
| The RDAP label walk stops at 2 requests | `tests/auditDomain.test.ts` | done |
| A 404 on both RDAP requests yields a gap | `tests/auditDomain.test.ts` | done |
| A malformed RDAP JSON body yields a gap, not a throw | `tests/auditDomain.test.ts` | done |
| The RDAP request carries `accept: application/rdap+json` | `tests/auditDomain.test.ts` | done |
| Both RDAP request URLs are rdap.org, never the audited host | `tests/auditDomain.test.ts` | done |
| An expired domain is `critical` | `tests/auditDomain.test.ts` | done |
| Under 30 days to domain expiry is `warning` | `tests/auditDomain.test.ts` | done |
| Under 60 days to domain expiry is `info` | `tests/auditDomain.test.ts` | done |
| `clientHold` or `pendingDelete` in the RDAP statuses is `warning` | `tests/auditDomain.test.ts` | done |
| No RDAP answer is a gap, never a pass and never an F | `tests/auditDomain.test.ts` | done |
| `scoreFromFindings` at zero findings | `tests/auditScore.test.ts` | done |
| `scoreFromFindings` with one of each severity | `tests/auditScore.test.ts` | done |
| `scoreFromFindings` with many of each severity | `tests/auditScore.test.ts` | done |
| `scoreFromFindings` floors at 0 | `tests/auditScore.test.ts` | done |
| Every band edge: 59, 60, 69, 70, 79, 80, 89, 90, 100 | `tests/auditScore.test.ts` | done |
| One category measured → no total and no grade | `tests/auditScore.test.ts` | done |
| An unreadable page still produces a DNS, SSL, and Domain report | `tests/auditScore.test.ts` | done (written in phase 8) |
| The three document GETs precede every other request to the site | `tests/auditRun.test.ts` | done (written in phase 8) |
| The total request count to the audited host is ≤ 40 | `tests/auditRun.test.ts` | done (written in phase 8) |
| `authorized` absent or `false` is refused with zero recorded requests | `tests/auditRun.test.ts` | done |
| The pure helper turning a report into the tab list is exported and tested with values | `tests/auditTabs.test.ts` | done |
| No component is rendered in the test — the suite runs in `node`, with no jsdom | `tests/auditTabs.test.ts` | done |
| Every new single-page SEO rule is `info` | `tests/auditSeo.test.ts` | done |
| The two duplicate "missing" SEO rules never fire twice on a page of one | `tests/auditSeo.test.ts` | done |
| A `null`-site security finding id has no site suffix and `site: 'both'` | `tests/security.test.ts` | done |
| The comparison tool's existing security call sites are unaffected by the widened parameter | `tests/security.test.ts` | done |

## Out of scope

A crawl beyond one page. A history or a comparison between two audits. Any rendering, scripting, or
layout measurement. A CVE or cipher-strength verdict. A public suffix list. DNSSEC validation.
Email deliverability scoring beyond reporting the records. A certificate transparency log lookup.

## Known shortcuts

Each lands as a literal comment at its code site:

```text
shortcut: no public suffix list exists in this project, so the RDAP name walk tries only two levels (stripping `www.`, then one more label on a 404); upgrade when a reported domain needs a deeper walk to find its RDAP registrar.
shortcut: the TLS handshake is one connection, from one location, so a cipher or certificate that differs by edge or by region is not seen; upgrade when the tool runs from more than one location.
shortcut: DNS answers come from this machine's resolver, so a GeoDNS or split-horizon site may answer differently elsewhere; upgrade when the tool runs from more than one location or a reported mismatch names a specific site.
shortcut: a registry whose bootstrap hop needs more than a followed redirect — a different accept header, or a second hand-off past `MAX_REDIRECTS` — still gaps rather than scores; upgrade when a reported domain names the registry in question.
shortcut: the certificate chain is read but never validated against a CVE or cipher-strength feed, so a technically valid but weak cipher is not flagged; upgrade when a dependency carrying that feed is approved.
```

## Close

The plan closes when phase 8 is committed, `pnpm verify` is green, the live run in phase 8's
validation has been done, the owner has clicked through `/audit` in a real browser, and one real
audit has run against a site the owner authorizes. It then moves unchanged to
`.agents/docs/archive/`.

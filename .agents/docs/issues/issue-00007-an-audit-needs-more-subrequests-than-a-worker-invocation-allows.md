---
status: open
created: 2026-12-07T11:40:00+07:00
updated: 2026-12-07T11:40:00+07:00
summary: One audit costs roughly 60-130 subrequests but a Worker invocation on this account allows 50, so the categories whose requests queue last (domain, then security) silently vanish from a hosted audit and the performance score is measured from assets that never answered.
count: 1
---

# Issue 00007: an audit needs more subrequests than a Worker invocation allows

Found from the owner's report that a hosted audit of `https://bubuh.id` rendered only three
categories. Measured directly against this account's edge with a scratch Worker, not inferred from
the symptom.

## Items

- status: open
  area: `src/server/http.ts` (`checkTarget` at line 321 and `resolveWithin` at line 353, one
  `lookup()` per request; `attemptWithRetry` at line 240, which can double a request),
  `src/server/dns.ts` (`lookupRecords` at line 56, seven resolver queries before any HTTP),
  `src/server/audit/run.ts` (`audit` at line 92: the `measurePage` pass, then the `Promise.all` at
  line 104), `src/lib/perf/assets.ts` (`ASSET_BUDGET` at line 14, up to 24 asset requests),
  `src/server/security.ts` (`checkSecurity` at line 176, eleven requests in one batch).
  summary: A Cloudflare Worker invocation on this account stops at exactly 50 subrequests, and a
  `node:dns` lookup spends two of them rather than none. Both numbers are measured: a loop of plain
  `fetch` calls on the edge completed 50 and then threw `Too many subrequests by single Worker
  invocation`; a loop of `lookup()` calls completed 25 before the same ceiling hit; a loop
  alternating the two completed 17 lookups and 16 fetches, which is 17x2 + 16 = 50. So every request
  the fetcher sends costs three subrequests, not one: two for the address check `checkTarget` runs
  to enforce the network boundary, one for the request itself, and three more for each redirect hop
  it follows. One audit of `example.com`, a page with a single referenced asset, therefore costs
  about 64 (7 resolver queries, then 4 document and asset requests, 11 security requests, 2 SEO
  requests, and an RDAP request with one bootstrap hop); one audit of a normal WordPress home page
  with twelve images costs about 130. The ceiling is crossed partway through, and what dies is
  whatever queued last behind `MAX_CONCURRENCY`: the RDAP request is submitted after all eleven
  security requests, so the domain category is the first to disappear, and on a site with enough
  assets the ceiling is already reached during the asset pass, so the security category disappears
  too and the performance score is computed from assets that never answered. Measured on the
  deployment: `example.com` rendered performance, security, SEO and DNS but no domain;
  `bubuh.id` rendered performance, SEO and DNS, with delivery at 47 and images at 41 — scores read
  off failed requests, not off the site. Two things hide all of this from the owner. `run.ts`
  discards every gap it is handed (`checkSecurity`'s `errors` array, and `lookupRegistration`'s
  `gap` string at line 114), so an absent category carries no reason. And a lookup that fails on the
  ceiling surfaces as `queryA ENOTFOUND <name>`, which reads as "this name does not exist" rather
  than "this Worker ran out of subrequests".
  plan: Three independent pieces, in the order they pay off. First, stop discarding the gaps: a
  category the audit could not reach should say why, in the report and in both download formats,
  the way an unmeasured performance aspect already does. That is worth doing whatever is decided
  about the ceiling, because today every failure mode looks identical to the owner. Second, cut the
  address check from two subrequests per request to two per host: an audit touches about three
  hosts, so caching the resolved addresses for the life of one fetcher removes roughly two thirds of
  the cost without weakening the boundary — the check still runs, and the cache is per audit, never
  global. That alone brings a twelve-image audit from about 130 to about 50, which is at the line
  rather than safely under it. Third, and only this one actually removes the constraint: Workers
  Paid raises the ceiling from 50 to 1000. The first two are engineering; the third is the owner's
  spending decision, and the two are not alternatives to each other.
  trigger: open the first piece before anyone but the owner runs a hosted audit, since a silently
  missing category is a wrong answer presented as a complete one. The second and third wait on the
  owner's answer about the plan.

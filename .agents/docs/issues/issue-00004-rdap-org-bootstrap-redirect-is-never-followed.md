---
status: open
created: 2026-12-04T10:05:35+07:00
updated: 2026-12-04T10:05:35+07:00
summary: rdap.org always 302-redirects to a per-registry RDAP host, which the shared fetcher's same-site guard refuses to follow, so the Domain expiration tab gaps on essentially every real domain, not only the ccTLDs the plan named.
count: 1
---

# Issue 00004: rdap.org's bootstrap redirect is never followed

Found during phase 7's live run (`feat(audit): the domain expiration tab`), auditing `https://example.com` against the real `rdap.org`: the Domain tab was absent from `AuditTabs` and the report's `domain` field was null, even though `example.com` has a perfectly ordinary, long-lived registration.

## Items

- status: open
  area: `src/server/rdap.ts` (`lookupRegistration`), `src/server/http.ts` (`followChain`, `sameSite`)
  summary: `rdap.org` is a bootstrap *redirector*, not an RDAP server that answers in place. `curl -D - -H "accept: application/rdap+json" https://rdap.org/domain/example.com` returns `302` with `location: https://rdap.verisign.com/com/v1/domain/example.com`; the real JSON lives at that second host, reachable only by following the redirect. Checked against five more domains across different registries (`iana.org`, `openai.com`, `wikipedia.org`, `cloudflare.com`, `github.io`) — every one that resolved redirected to a different host; only a genuinely unregistered name answered `404` directly from rdap.org itself. `lookupRegistration` sends its request through `src/server/http.ts`'s shared fetcher, whose `followChain` (`src/server/http.ts:114-200`) only follows a redirect when `sameSite()` (`src/server/http.ts:206-213`) says the redirect target is the same host (or a `www.` variant) as the request's own start URL. Since the redirect leaves `rdap.org` for an unrelated host chosen by rdap.org's bootstrap logic, `sameSite()` is false, the chain stops, and `followChain` returns the original `302` response unfollowed (`src/server/http.ts:186-197`) — `requestOne` in `rdap.ts` then reads that as a non-200, non-404 status and reports a gap. The architecture record (`.agents/docs/architecture.md`, "the network boundary widens from one protocol to three…") and `rules.md` ("RDAP") both describe rdap.org as if it answers directly; neither anticipated the bootstrap redirect, so the Domain category is excluded from every live audit's score today, not merely for the "many ccTLDs" shortcut comment anticipated.
  plan: A design decision for the owner, not a unilateral code change: whether to follow rdap.org's redirect (which means the real counterparty receiving the audited domain name is an open-ended, per-TLD registry host rdap.org names at runtime, not a fixed single third party — `rules.md`'s "both requests go to rdap.org" and the matching test would need to change), to accept that the Domain tab stays a gap for virtually every domain until that is resolved, or some other shape the owner names. Phase 7 shipped the safe, literal reading (request only ever reaches rdap.org, never the host it redirects to) and verified — against the live, unpatched fetcher — that the resulting gap renders correctly as "not checked", never a false pass or an F.
  trigger: before relying on the Domain expiration tab for a real audit; the owner's decision on whether/how to follow the redirect.

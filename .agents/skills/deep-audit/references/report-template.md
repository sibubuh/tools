# Audit report template

Saved as `.agents/docs/audit/audit-<nnnnn>-<topic>.md`. Created at the end of Phase 1 with `status: draft` and filled in as the phases complete. Frontmatter and body stay consistent on every edit.

---

```markdown
---
status: draft
scope: whole-system
created_at: 2026-12-05T10:00:00+07:00
updated_at: 2026-12-05T10:00:00+07:00
completed_at:
commit: a1b2c3d
counts:
  critical: 0
  high: 0
  medium: 0
  low: 0
  unverified: 0
---

# Audit 00001: whole system

## Executive summary

Three to six sentences: what was audited, at which commit, what the baseline showed, the shape of what was found, and the one thing to fix first. No padding.

## Flows audited

1. scan form → `runScan` → `fetchSite` (REST) → `compare` → findings → report
2. scan form → `runScan` → `fetchSite` (sitemap fallback) → …
3. WXR upload → `fetchSite` (offline) → `compare` → …

## Baseline

| Check | Result |
| --- | --- |
| `pnpm verify` | pass, 34 tests, 0 failures |
| `pnpm audit` | 1 moderate advisory, see F-04 |
| Live scan | not run — needs the owner's go-ahead |

## Findings

| ID | Severity | Confidence | Area | Summary | Status |
| --- | --- | --- | --- | --- | --- |
| F-01 | high | confirmed | `src/server/sources/rest.ts:72` | Pagination stops at one page when `X-WP-TotalPages` is absent | open |
| F-02 | medium | confirmed | `src/lib/compare/typos.ts:64` | Repeated-word rule fires on Indonesian reduplication | open |
| F-03 | low | hypothesis | `src/server/store.ts:19` | TTL may not evict under a long-lived process | open |

### F-01 — Pagination stops at one page when `X-WP-TotalPages` is absent

- **Location**: `src/server/sources/rest.ts:72`
- **What happens**: `Number(null)` is `NaN`; `page <= NaN` is false, so the loop runs once.
- **Failure scenario**: a 240-post site behind a cache that strips the header yields 100 posts, with no error recorded. The scan then reports a page-count difference between the two sites that is an artefact of the scan.
- **Impact**: silent and wrong. The owner acts on a difference that does not exist.
- **Severity**: high. **Confidence**: confirmed by `tests/fixtures/rest-no-total-pages.json`.
- **Proposed fix**: request until a page returns fewer than `per_page` items; record a notice on the snapshot when the header was missing.

## Cleanup candidates

| Candidate | Evidence | Risk of removing |
| --- | --- | --- |
| `src/lib/compare/legacy-match.ts` | No import anywhere (`grep -rn legacy-match src/` → 0 hits outside itself) | none |

## Optimization opportunities

| Opportunity | Measurement | Expected gain |
| --- | --- | --- |
| Fetch both sites concurrently | 50-page scan: 71s serial, measured | roughly half the wall time |

## Unaudited areas

- The report export (`src/lib/report.ts`): out of the scope the owner approved.
- Live-site behaviour: no live scan was run.

## Open questions

1. Is `http://localhost` a deliberate allowed target? It decides whether the SSRF guard blocks private addresses outright.
```

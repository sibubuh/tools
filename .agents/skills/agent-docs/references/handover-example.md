# Handover example

Written at a plan's close, or when a session ends mid-work. Point at files and hashes; never paste their content.

---

```markdown
---
status: partial
created: 2026-11-30T19:40:00+07:00
plan: plan-00001-wordpress-comparison-tool.md
---

# Handover: the source adapters landed, the comparison rules are next

## What this session did

- Phases 1 to 3 of `plan-00001` landed: the scaffold (`a1b2c3d`), the network boundary in `src/server/http.ts` (`e4f5a6b`), and the three source adapters (`c7d8e9f`).
- `shape.md` was rewritten from the real tree and its "not verified yet" notice removed.
- Decision recorded in `architecture.md`: the sitemap adapter tries `/wp-sitemap.xml` before the Yoast paths, because WP core has shipped its own sitemap since 5.5 and a Yoast site keeps both.

## State of the tree

- Branch `feat/source-adapters`, pushed, no PR yet.
- `pnpm verify` green at `c7d8e9f`: 34 tests, 0 failures.
- Uncommitted: nothing.

## Open threads

1. `src/server/sources/rest.ts:72` — pagination stops at `X-WP-TotalPages`, but a site behind a cache sometimes omits the header. Next action: fall back to requesting until a page returns fewer than `per_page` items.
2. `plan-00001` phase 4 (`src/server/security.ts`) has not started. Its decisions are made; it needs no new input from the owner.
3. `issue-00001` is open: the HTML adapter decodes entities twice on a page that serves `&amp;amp;`. Reproduced in `tests/fixtures/hogwarts-beranda.html`.

## The trap that bit this session

`fetch` with `redirect: 'follow'` hides the hops, so the first attempt at the URL rules had nothing to report. The chain has to be recorded in `http.ts` where the hops are visible; reconstructing it in the rule would mean re-requesting the site, which the network boundary forbids. Recorded as `D1` in `plan-00007`.

## For the next session

- `agent-docs` for the ledger close.
- `deep-audit` once the comparison rules land; the false-positive rate is the thing to measure.
```

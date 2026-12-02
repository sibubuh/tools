# Plan example

The shape is the lesson; the content is invented. A real plan names real `file:line` evidence.

---

```markdown
---
status: awaiting-approval
created: 2026-11-30T09:00:00+07:00
updated: 2026-11-30T09:00:00+07:00
phases:
  - id: 1
    title: The redirect chain is recorded
    status: pending
  - id: 2
    title: The URL rules read the chain
    status: pending
  - id: 3
    title: Docs sync and ledger close
    status: pending
---

# Plan 00007: redirect chains in the URL findings

## Objective

A page reached through two or more redirects is reported once, with its hops, so the owner can flatten the chain. Today the scan keeps only the final URL and the chain is invisible.

## Current state

- `src/server/http.ts:48` follows redirects with `redirect: 'follow'` and returns the final `Response`; no hop is kept.
- `src/lib/types.ts:31` has `PageRecord.url`, the requested URL, and `PageRecord.finalUrl`, which is written but never compared.
- `src/lib/compare/url.ts:112` already reports `canonical ≠ self`, which is the rule a chain finding sits beside.

## Decisions

- **D1 (2026-11-30): the chain is recorded in `http.ts`, not reconstructed in the rules.** Only the fetch layer sees the hops. Rejected: re-requesting each URL with `redirect: 'manual'` in the URL rule — it doubles the request count against a site we do not own, which the network boundary forbids.
- **D2 (2026-11-30): a chain that leaves the scanned origin stops and is reported, never followed.** Cost: an off-site redirect is reported as a chain of one hop plus a note, not as a full trace.

## Execution rules

- `src/lib/**` stays pure; the chain arrives as data on `PageRecord`.
- No new dependency.
- One commit per phase, staged by explicit path.

## Phases

### Phase 1 — The redirect chain is recorded

`http.ts` follows up to 5 hops manually and returns `{ response, hops }`. `PageRecord.redirectChain` holds the hops.

- Validation: `pnpm test tests/http.test.ts` — a fixture with three hops returns three entries, and a fourth hop is refused with the chain intact.
- Commit: `feat(http): record each redirect hop`

### Phase 2 — The URL rules read the chain

`url.ts` emits one `warning` per page with two or more hops, listing each hop and suggesting the direct target.

- Validation: `pnpm test tests/url.test.ts` — a two-hop page yields exactly one finding whose `suggestion` names the final URL; a zero-hop page yields none.
- Commit: `feat(compare): report redirect chains`

### Phase 3 — Docs sync and ledger close

`typescript.md` gets the `redirectChain` contract, `index.md` its row, and the plan is archived with a handover.

- Validation: `pnpm verify` green; `grep -r redirectChain .agents/docs` resolves.
- Commit: `docs: redirect chains in the URL findings`

## Test matrix

| Case | Where | Status |
| --- | --- | --- |
| Zero, one, three, six hops | `tests/http.test.ts` | pending |
| A hop that leaves the origin | `tests/http.test.ts` | pending |
| Two hops produce one finding | `tests/url.test.ts` | pending |
| E2E against a live site | — | n/a: the fixtures cover the shapes, and a live chain is the owner's check |

## Out of scope

- Fixing the redirects on the scanned site. The tool reports; it does not edit a site.
- Redirect chains inside a sitemap's listed URLs; that is `issue-00004`.
```

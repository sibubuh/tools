# Verification example

Before a finding is filed, attack it. A claim survives only if the tree confirms it and you can say what would make it wrong. This matters twice over here: the product's own output is a list of findings, and a report full of false positives is one nobody reads.

---

## The claim

> The REST adapter silently drops posts when a site has more than 100 of them.

## The check

1. **Read the code, not the memory of it.** `src/server/sources/rest.ts:58` requests `per_page=100` and reads `X-WP-TotalPages` at line 72, looping while `page <= totalPages`. The loop exists, so the claim as stated is wrong.
2. **Find the condition that would make it true.** The header is read with `Number(res.headers.get('X-WP-TotalPages'))`. A missing header yields `NaN`, and `1 <= NaN` is `false`, so the loop runs once and stops. The claim is true, but only when the header is absent.
3. **Reproduce it.** `tests/fixtures/rest-no-total-pages.json` plus a stubbed fetcher that omits the header: the adapter returns 100 of 240 posts, with no error on the snapshot.
4. **Ask who omits the header.** A site behind a page cache that strips unknown headers, and some security plugins. Confirmed on one live site (`HEAD` only, checked 2026-11-30); not reproducible on a default install.
5. **State the blast radius.** Silent, not loud: the scan reports a page-count difference between the two sites that is an artefact of the scan, not of the sites. That is worse than an error, because the owner acts on it.

## The filed item

> status: open
> area: `src/server/sources/rest.ts`
> summary: Pagination stops after one page when the site omits `X-WP-TotalPages`. `Number(null)` is `NaN` at `src/server/sources/rest.ts:72` and the loop condition is false, so a 240-post site yields 100 posts with no error recorded. Reproduced by `tests/fixtures/rest-no-total-pages.json`.
> plan: Fall back to requesting until a page returns fewer than `per_page` items; record a notice on the snapshot when the header was missing.
> trigger: none — fix on the next pass over the REST adapter.

## What would have made this a bad finding

- Filing step 1's version of the claim: wrong, and it would have sent someone to rewrite a loop that works.
- Filing without step 3: a hypothesis labelled as a defect.
- Filing without step 5: a true but unranked finding, which costs the reader the same attention as a real one.

---
status: closed
created: 2026-11-30T17:30:00+07:00
updated: 2026-12-04T11:09:24+07:00
summary: Two tests pin implementation detail rather than behaviour, and two security fixtures are thinner than the checks they feed. Found by the tester's review of the whole branch; none changes a product result today.
count: 4
---

# Issue 00001: test coupling and thin fixtures

Found in the branch review after `b36f2f9`. Each item is `closed`. None was in scope for the repository-rules commit, so none was fixed there.

## 1. Exact header object in the user-agent test

- status: closed
- Evidence: `tests/http.test.ts:57`, `toEqual({ 'user-agent': '...' })` on the full headers object.
- Problem: the assertion fails if any header is ever added, even one the rules want (an `accept` header, say). The test is meant to pin the user agent, so it should check that key alone.
- Reproduce: add a header in `createFetcher` (`src/server/http.ts`) and run `pnpm exec vitest run tests/http.test.ts`. The test fails on the extra header, not on the user agent.
- Fix direction: `expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({ 'user-agent': ... })`.
- Resolution: `tests/http.test.ts`'s `declares the user agent on every request` test now asserts `toMatchObject({ 'user-agent': ... })` alone, with a comment explaining why only that key is pinned.

## 2. Read-ahead count coupled to the body reader

- status: closed
- Evidence: `tests/http.test.ts:101-102`, `Math.ceil(MAX_BODY_BYTES / chunk.byteLength) + 2`, with the comment "plus one prefetch".
- Problem: the `+ 2` encodes how many chunks the reader pulls ahead. A change to the reader's buffering (a different chunk size or a prefetch depth) breaks the test while the cap still holds.
- Reproduce: change the reader in `src/server/http.ts` to pull one chunk more ahead and run the body-cap tests.
- Fix direction: assert that the total bytes delivered to the caller stop near the cap, and that the reader does not pull the whole offered 10 MiB, with a generous bound rather than an exact chunk count.
- Resolution: `tests/http.test.ts`'s `stops reading once the running count passes the cap` test drops the `+ 2` and asserts two generous bounds instead: `pulled` is at least the chunk count needed to cross `MAX_BODY_BYTES` (proving the cap actually held, not just that the reader stopped at some point), and strictly less than the 10 chunks offered (proving it did not pull the whole body). Neither bound depends on the reader's prefetch depth.

## 3. Thin `readme.html` fixture

- status: closed
- Evidence: `tests/fixtures/hogwarts.test/security/readme.html` is 239 bytes. It has a title, a heading, and a version line, and nothing else.
- Problem: the version-disclosure check passes on this minimal markup. A real `readme.html` carries more markup, so a parser that only handles this shape would pass the test and fail on a live site.
- Not reproduced. The test `discloses the WordPress version from the generator tag and readme.html` (`tests/security.test.ts:157`) reads this fixture; a fuller real readme has not been tried against the check.
- Fix direction: use markup that a real install serves (the surrounding HTML, the `<h1>`, the version in the paragraph, and the extra blocks a readme contains).
- Resolution: `tests/fixtures/hogwarts.test/security/readme.html` now carries the structure a real WordPress core readme.html serves (the logo heading, the 5-minute install steps, requirements, online resources, copyright, and a "Meta" section with the version line), still ending in the same `Version 6.5.2` text the check's regex and `tests/security.test.ts`'s exact-detail assertion depend on. `pnpm exec vitest run tests/security.test.ts` still passes unchanged (27, then 28 tests after item 4), confirming the check's result did not move, only the realism of what proves it.

## 4. Minimal `home-wordpress.html` fixture

- status: closed
- Evidence: `tests/fixtures/hogwarts.test/security/home-wordpress.html` is 654 bytes. Its signatures (`generator` meta, `/wp-content/` and `/wp-includes/` asset URLs, `?ver=` query strings) are the only markup present.
- Problem: the signature checks pass on markup a real WordPress theme would not look like. A check that matched a loose pattern would pass here too, so the fixture does not prove the signatures are specific.
- Not reproduced. A loose signature pattern passing this fixture has not been demonstrated; the risk is inferred from the fixture's size.
- Fix direction: a fuller theme page with the usual head and body, and a negative page that mentions `wp-content` in prose but loads no asset.
- Resolution: `tests/fixtures/hogwarts.test/security/home-wordpress.html` gained a realistic head (viewport and description meta, a canonical link, an RSS alternate, a `wp-includes` block-library stylesheet and `wp-embed` script carrying their own `?ver=` that the plugin/theme signature must not match) and body (header, nav, an article, a footer), while keeping the same two `wp-content` assets at the same versions (`bookshop-widgets` 2.3.1, `hogwarts-theme` 1.4.0) so the existing inventory assertion in `tests/security.test.ts` holds unchanged. A new fixture, `home-migration-notes.html`, mentions `/wp-content/` only in prose and loads no asset from it; a new test (`never reports a plugin or theme version from a page that only mentions wp-content in prose`) asserts `checkSecurity` emits no `security.asset.*` finding for it, proving the signature matches real `<link>`/`<script>` references and not a text substring. `pnpm exec vitest run tests/security.test.ts` passes (28 tests), and the plugin/theme inventory result on the enriched fixture is unchanged, so no security check's result moved — only its proof got more specific.

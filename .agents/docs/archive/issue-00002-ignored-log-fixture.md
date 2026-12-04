---
status: closed
created: 2026-12-02T10:23:00+07:00
updated: 2026-12-04T11:04:43+07:00
summary: A security test fixture is silently excluded from every commit by the blanket `*.log` ignore rule, so the test that reads it fails on a fresh checkout.
count: 1
---

# Issue 00002: an ignored `.log` fixture breaks a security test on a fresh checkout

Found while running `pnpm verify` for plan-00002's phases 2 to 4, in a fresh worktree checked out from `feat/page-delivery-check` at `0d62ffc`. Unrelated to that plan's work: the failure reproduces with every file under `src/lib/perf/` and `tests/perfAssets.test.ts` removed.

## Items

- status: closed
  area: `.gitignore`, `tests/fixtures/hogwarts.test/security/debug.log`
  summary: `.gitignore` carries a blanket `*.log` rule. `tests/fixtures/hogwarts.test/security/debug.log` matches it, so the file was never committed, though `tests/security.test.ts:288` (`fixture('hogwarts.test/security/debug.log')`) reads it and the nine sibling fixtures in the same directory (`dot-env.txt`, `git-head.txt`, `wp-config.php.bak`, …) are committed and present. `pnpm vitest run tests/security.test.ts` fails with `ENOENT` on a fresh checkout; `git status --short --ignored` confirms the path is silently excluded (`!!`). Reproduced by checking out the branch into a clean worktree and running the test with no other files added.
  plan: Narrow the `.gitignore` rule so it does not reach `tests/fixtures/` (for example `!tests/fixtures/**/*.log`), then commit the fixture (content matching the exposed-file signature `/PHP (Warning|Notice|Fatal error|Deprecated)/` in `src/server/security.ts`). Both the `.gitignore` edit and the fixture are outside this phase's file scope (`src/lib/perf/`, `tests/perf*.test.ts`), so the fix is left for whoever next touches `.gitignore` or `tests/security.test.ts`.
  trigger: none — any session running the full test suite from a fresh checkout hits it; fix on the next pass over `.gitignore` or the security fixtures.
  resolution: Fixed in `4d888f6` ("fix(tests): a fixture is test input, whatever it is named"), already on this branch: `.gitignore` gained `!tests/fixtures/**/*.log` right after the blanket `*.log` rule, and `tests/fixtures/hogwarts.test/security/debug.log` (908 bytes, PHP warning/notice/deprecated/fatal-error lines naming Hogwarts' own theme and plugins — `floo-network.php`, `sorting-hat.php`, `class-house.php`) is tracked. Verified now: `git status --short --ignored -- tests/fixtures/hogwarts.test/security/debug.log` prints nothing (no `!!`), and `pnpm exec vitest run tests/security.test.ts` passes (27 tests). This issue file was filed after the fix shipped and was never closed; closing it now.

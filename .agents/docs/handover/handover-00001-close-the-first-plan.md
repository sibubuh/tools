---
status: partial
created: 2026-11-30T16:53:04+07:00
plan: plan-00001-wordpress-comparison-tool.md
---

# Handover: close plan 00001, with the archive move and three owner checks open

Plan 00001 is complete in code and docs. The archive move, three checks the owner has to make, and two live checks taken on trust are still open.

## What closed

The plan is `plans/plan-00001-wordpress-comparison-tool.md`, with `status: done`. Its phases and commits:

- Phase 1, scaffold and verify gate: `35db81c`
- Phase 2, domain types and the network boundary: `5c65e48`
- Phase 3, source adapters: `8c9961f`
- Phase 4, passive security checks: `5e6fe64`
- Phase 5, comparison rules: `1c16103`
- Phase 6, scan function and screens: `38cc95d`
- Phase 7, report export and docs sync, in the commit `feat(report): export a scan, and close the plan`

Fix commits between the phases are `bab7160`, `178d1ad`, `8d3a233`, and `f130c97`. The last one removed the doc citations from code comments, added a repository test that blocks new ones, and added the 20,000-word diff notice.

The report is `src/lib/report.ts`, which is pure. The download is `getReport` in `src/server/scan.ts` plus `src/components/ReportDownload.tsx`. Its rules are in `.agents/docs/architecture.md`, phase 7.

## Open threads

- **Archive move — closed.** The `git mv` of the plan into `.agents/docs/archive/` was denied during phase 7 and was carried out by the coordinator immediately afterwards, with the two `index.md` rows and the plan's Close note. `archive/.gitkeep` and `handover/.gitkeep` were dropped from the index in the same commit; both files remain on disk untracked, because `rm` is denied to every agent by `.claude/settings.json`, and their deletion is an owner check.
- **Phase 6 live checks, taken on trust.** The phase 6 live `pnpm dev` run and the design-hook triage are not re-verified in this closing segment.
- **Git identity.** The git identity in the repo config is the owner's to fix. The executor did not touch the git config.
- **`fxp-probe.mjs`.** A scratch file at the repo root, untracked and not committed. The owner deletes it.
- **`.impeccable/`.** Untracked, not committed. The owner decides whether it belongs in the repo.
- **Real-network measurement.** The live checks ran against the local self-site only, so no timing on a real site exists. The trigger for a real measurement is `roadmap-00001`, R-2, a page cap above 100 per site.

## The silent-artefact lesson

Four findings in this plan shared one shape. Each was a limit that dropped data without a sign in the result, so the report looked complete when it was not:

1. A REST API without `X-WP-TotalPages` was read as one page, and the missing total was not reported.
2. A WXR export with dropped items did not say so. The fix groups the dropped items into counted notices.
3. The page cap ended the inventory without a sign of how many pages were left.
4. A diff over 20,000 words was cut short and nothing said so. The fix is a `truncated` flag from `isOverDiffCap` and a notice in `PairDiff`.

The lesson is the one `PRODUCT.md` states as "Honest about what it did not see" (line 27). A limit that changes the result must appear in the result. Any future cap, skip, or cut gets a visible notice and a test that checks the notice, not only the cut.

## Where to look

- Rules and the record of each decision: `.agents/docs/architecture.md`
- The file map: `.agents/docs/shape.md`
- The ledger index: `.agents/docs/index.md`
- The deferred work: `.agents/docs/roadmap/` (R-1 and R-2)

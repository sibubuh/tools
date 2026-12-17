# Agents Documentation Index

updated: 2026-12-09T11:40:00+0700

Agent-only documentation. Start at the repo root `AGENTS.md` (workflow rules), then the core documents below. Everything else is reference, history, or contract; navigate from here.

## Core documents

| Path | Read it for |
| --- | --- |
| `/AGENTS.md` | Always-on rules: the network boundary, the ambiguity protocol, workflow, git, the skill map. |
| `.agents/docs/index.md` | This map. |
| `.agents/docs/shape.md` | Layout, toolchain, commands and gates. |
| `.agents/docs/rules.md` | Cross-area rules: the reference, the network boundary in full, where a fact lives, dependencies, sample data, secrets. |
| `.agents/docs/typescript.md` | TypeScript, React, and TanStack Start contracts and traps; the `Finding` shape; the purity line. |
| `.agents/docs/architecture.md` | Decision records, approved deviations, and the pending decisions. |
| `/PRODUCT.md`, `/DESIGN.md`, `/README.md` | Human docs: product purpose and principles; tokens, layout, and components; overview and usage. |

## Terms

- **Agent docs**: `.agents/docs/` (this ledger and the core documents), `AGENTS.md`, and the project skills in `.agents/skills/`. Written for agents, English, with `file:line` evidence.
- **Human docs**: `README.md`, `PRODUCT.md`, `DESIGN.md`, `CHANGELOG.md`, and `docs/` (the user pages: how to read a report, and one page per category).
- **fmc**: <https://github.com/riipandi/fmc>, where this agent system comes from (`architecture.md`). It is the origin of the shape, not a standard to match.
- **A scanned site**: a WordPress site the tool fetches. It is untrusted input and it is not ours (`rules.md`, "The network boundary").
- **A finding**: one problem on one site, with its evidence and its fix (`typescript.md`, "Findings"). The product's unit of output.

## Docs sync

A behavior change and its documentation land in the same commit; `rules.md` ("Where a fact lives") names the file, and this map gets the matching row.

## Project skills (`.agents/skills/`)

| Skill | Use it for |
| --- | --- |
| `agent-docs` | Every ledger or docs change: plans, issues, roadmap, handovers, index, archive. |
| `deep-audit` | Evidence-based audit of a feature or the whole system; report in `audit/`. |
| `ship` | Commit, push, open the PR, merge after CI, then decide whether a release is due. |

Global skills used here too: `security-review`, `clarity`, `run`, `rex`.

## Ledger

Each file keeps its name for life; an archived file moves unchanged to `archive/`.

| Path | Holds | Now |
| --- | --- | --- |
| `plans/` | Plan contracts, run phase by phase on the owner's go-ahead. | `plan-00002-page-delivery-check.md` (done: the second tool, all seven phases committed; awaiting the owner's click-through before it archives); `plan-00003-site-audit-tabs.md` (in-progress: the six-tab site audit; phase 0 committed, phases 1–8 pending); `plan-00004-a-prettier-playground-in-the-browser.md` (done: a browser-only code formatter at `/prettier`, all five phases committed; its own close criteria — a live run, `pnpm verify`, and the parsers confirmed absent from the server build — are met, left in `plans/` pending the owner's decision to archive it); `plan-00005-a-minifier-in-the-browser.md` (done: a browser-only minifier at `/minify`, all three phases committed; filed after the fact, since it ran from `.llms/` and reached the ledger only once its commits were in); `plan-00006-webp-converter.md` (done: an image converter at `/webp` on the browser's own canvas, no new dependency; all four phases committed. Its close criteria are met except one: `downloadAll`'s synchronous multi-file save is proven only under headless Chrome's download-allow override, not a real browser's own multi-download prompt, filed as `issue-00008`; left in `plans/` pending the owner's decision to archive it). |
| `issues/` | Findings that outlive a turn. | `issue-00005-store-does-not-survive-across-worker-isolates.md` (open: a held scan or audit can intermittently vanish between running it and viewing its report on Cloudflare Workers); `issue-00006-dns-rebinding-gap-is-now-live-on-a-public-deployment.md` (open: the deployment fires the named trigger in the DNS-rebinding decision record); `issue-00008-downloadall-multi-file-save-unproven-in-a-real-browser.md` (open: `WebpConverter`'s "Download all" has only been proven under a headless-Chrome override that bypasses the real multi-download permission prompt); `issue-00009-a-held-audit-does-not-store-the-authorization-it-was-run-under.md` (open: a held scan stamps `authorizedAt` and a held audit stamps nothing, so the audit half of "stored with the result" is unmet). |
| `roadmap/` | Parked improvements with a named unlock. | `roadmap-00001-post-launch.md` (living: vulnerability data, scan progress streaming, scheduled rescans, and the deployment target, each parked with its unlock). |
| `handover/` | Session compactions. | `handover-00001-close-the-first-plan.md` (partial: the archive move is closed; the owner checks and two checks taken on trust are open); `handover-00002-close-the-prettier-playground-plan.md` (done: the playground's five phases, their commits, and the one open owner call — whether `plan-00004` archives now). |
| `audit/` | Point-in-time audit reports. | Empty. |
| `research/` | Point-in-time research. | Empty. |
| `archive/` | Completed ledger files. | `plan-00001-wordpress-comparison-tool.md` (done: the whole tool, phases 1 to 7 in `35db81c`, `5c65e48`, `8c9961f`, `5e6fe64`, `1c16103`, `38cc95d`, and `9008e5c`; closed by `handover-00001-close-the-first-plan.md`); `issue-00001-test-coupling-and-thin-fixtures.md` (closed: the user-agent and body-cap tests check behaviour instead of implementation detail, and the readme/home-page security fixtures are fuller and realistic); `issue-00002-ignored-log-fixture.md` (closed: `.gitignore` spares `tests/fixtures/**/*.log`, fixed in `4d888f6`); `issue-00003-all-gap-dns-lookup-scores-as-clean-pass.md` (closed: `lookupRecords` returns `null` on an all-gap lookup); `issue-00004-rdap-org-bootstrap-redirect-is-never-followed.md` (closed: `FetchRequest.followOffSiteRedirects` opts `rdap.ts` in to following rdap.org's bootstrap redirect). |

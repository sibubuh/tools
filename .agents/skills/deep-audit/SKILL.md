---
name: deep-audit
description: >
    Deeply review and test code for correctness, defects, security issues, performance problems, false-positive
    findings, and stale or unnecessary code. Use for audits, code or security reviews, hardening, pre-release
    checks, bug hunting, optimization, or cleanup, even when phrased indirectly or in another language.
    An optional feature name narrows the scope; otherwise, audit the whole system.
metadata:
    argument-hint: "[feature-name]"
---

# Deep Audit

An evidence-based, end-to-end audit: find real problems (not a generic list of suggestions), verify them with tests or code traces, then clean up the codebase after the user approves scope and key decisions.

This skill is stack-agnostic in method. The repository is a TypeScript app on TanStack Start: use `pnpm`, Vitest, and the commands in `.agents/docs/shape.md`.

## Input

**Optional argument: feature name** (e.g. `seo-rules`, `sitemap`, `scan-form`). Take it from the skill argument, the text after the skill name, or `$ARGUMENTS` if the runtime provides it.

- **Feature name given**: audit that feature and every flow touching it (entry points, server functions, the fetch layer, the comparison rules, rendering). Follow dependencies; do not stop at one module.
- **No argument**: audit the whole system. Start with the flow inventory (Phase 1), then ask the user to pick priorities if the system is large.
- **Name matches nothing in the code**: do not guess. Offer the closest candidates as choices.

Project facts that are not findings: decisions recorded in `.agents/docs/architecture.md`, the shortcuts a plan recorded, and the network boundary in `.agents/docs/rules.md` (a check that does not exist yet because the boundary forbids it is a decision, not a defect). Read `.agents/docs/typescript.md` for the contracts before judging code against them.

## Language rules

- **Skill-internal content, and the report file saved under `.agents/docs/audit/`**: English (including frontmatter keys and values).
- **Everything said in chat** (summaries, findings overview, questions, progress notes): the language the user is currently writing in. If the user switches language, follow.
- Technical identifiers, code, file paths, and tool output stay as-is regardless of language.

## Working principles

1. **Evidence before claims.** Every finding needs a location (`file:line`), a concrete failure scenario, and ideally a test, repro, or measurement. Findings without evidence are labeled "hypothesis", not "defect". Reports full of false positives destroy trust — which this project knows better than most, since its product is a report.
2. **Read before changing.** Phases 0-4 are read-only on production code (adding tests is fine). Code changes start only after the user approves the plan in Phase 6.
3. **Verify before deleting.** "Unused" code is often reached via a route, a dynamic import, or a config. Delete only with evidence.
4. **Ask when unsure; never assume.** See the confirmation protocol below.
5. **Prioritize by impact.** Rank by severity x likelihood x blast radius, not by discovery order. A silent wrong finding outranks a loud crash.
6. **Stay in scope.** Out-of-scope issues go into the recommendations list; do not fix them on the side.

## Confirmation protocol

Stop and ask when you hit: ambiguous scope, system design or architecture decisions, trade-offs that change behavior (a public API change, a stored format, a finding's severity), deletions with inconclusive evidence, or changes touching high-risk areas (anything that crosses the network boundary, parses untrusted markup, or renders scanned content).

Question format: follow "Ambiguous decisions" in the root `AGENTS.md` (concrete options, exactly one `recommended`, a final free-input option). Use an interactive question tool when the runtime has one. Additionally:

- One decision per question; at most 3 questions per turn. Batch small matters instead of interrupting repeatedly.
- Do not ask what can be answered by reading the code or repo.
- Write the questions in the user's current chat language.

## Workflow

### Phase 0 — Scope and context

Determine scope from the argument. Skim `README.md`, `.agents/docs/`, the layout (`src/`), `package.json`, `pnpm-lock.yaml`, and CI config if any. Summarize in 3-5 lines: stack, architecture, audited feature(s), assumptions. If a scope decision matters (whole system vs part, whether a live site may be scanned at all), ask now.

### Phase 1 — Flow inventory

Map entry points (routes, server functions), data flow, shared state, and trust boundaries (a scanned site's HTML, its JSON, its XML, an uploaded WXR file, the scan form's input). Output a list of flows to audit, e.g. "scan form → runScan → fetchSite → compare → findings → report". For whole-system audits, show the list and ask the user to prioritize if it is too large. Then create the report file with `status: draft` (see Phase 5) and record the flow inventory in it.

### Phase 2 — Automated baseline

Run what already exists before analyzing by hand: `pnpm verify` (format, lint, typecheck, test, build), plus `pnpm audit` and a secret scan when those are available. Record results and flaky tests. If something cannot be run, record it as a limitation; never skip it silently.

### Phase 3 — Deep audit by dimension

Walk each flow through the dimensions below. Read only the reference files that are relevant.

| Dimension | Focus | Reference |
| --- | --- | --- |
| Correctness | Behavior matches the decisions, edge cases, error paths, and what a real WordPress site actually serves | `references/correctness.md` |
| Finding quality | False positives, missing evidence, useless suggestions, severity that does not match impact | `references/correctness.md` ("Finding quality") |
| Security | The network boundary, untrusted markup, XSS through scanned content, SSRF through a scanned URL, secrets, supply chain | `references/security-owasp.md` |
| Performance and hygiene | Request count per scan, memory held per result, duplicated work, dead code, shims, stale config and docs | `references/performance-cleanup.md` |
| Operability and test quality | Error messages a user can act on, the scan's failure modes, test quality and gaps | `references/performance-cleanup.md` ("Operability and tests") |

For each finding record: location, description, failure or exploit scenario, impact, severity, confidence, proposed fix.

### Phase 4 — Verification through testing

Turn important findings into proof:

- Write a test that **fails** because of the bug (regression test), in the module's test file, or a repro script.
- Performance: measure first (request count, wall time, heap). Never claim "faster" without before/after numbers.
- A false-positive finding is proved with a fixture: real-shaped page HTML on which the rule fires and should not.
- Add tests for critical flows that lack coverage, including failure paths. New tests follow the project's conventions and never reach the network: stub the fetcher, use the fixtures.
  Findings that cannot be reproduced may still be reported, labeled "unverified".

### Phase 5 — Report

Write the report using `references/report-template.md`. It starts with YAML frontmatter (status, timestamps, scope, counts) followed by: executive summary, findings table sorted by severity, per-finding details, cleanup candidates (with evidence), optimization opportunities (with numbers where available), unaudited areas, and open questions.

**Output location and naming**

- Save the report to `.agents/docs/audit/audit-<nnnnn>-<topic>.md`. `<nnnnn>` is the next five-digit number across `.agents/docs/audit/` and `.agents/docs/archive/`, plus one, never reused. `<topic>` is the audited scope in lowercase kebab-case (`seo-rules`, `whole-system`). Read `created_at` from the system clock (`date -Iseconds`), never guess it.
- Create the file early (end of Phase 1) with `status: draft` and fill it in as phases complete, so progress survives an interrupted session.
- If a report for the same scope already exists and the user is continuing it, update that file (keep `created_at`, refresh `updated_at`) instead of creating a new one. If unsure, ask. Never overwrite another report.
- Do not commit the report unless asked.
- A completed report moves unchanged to `.agents/docs/archive/` and its `index.md` row moves with it (`agent-docs`).
- Keep frontmatter and body consistent: counts, `status`, and `updated_at` are updated on every edit.

**Language**

- The report file is always **English**.
- In chat, give the summary in the user's language: the top findings, the file path, and the decisions needed.

### Phase 6 — Decisions and fixes

1. Present an ordered fix plan (critical to low), grouped into independently shippable changes. For every decision that needs the user's choice, use the confirmation protocol.
2. After approval, work in small steps. After each step run the related tests; run `pnpm verify` at the end. One logical change per commit (do not commit or push unless asked).
3. Keep cleanup batches separate from bug fixes so they are easy to review and revert.
4. Keep the report file current: set `status` (`approved`, `in_progress`, `completed`), update each finding's `status`, refresh the counts and `updated_at`, and fill `completed_at` at the end.
5. Finish with a summary: what was fixed, what was deferred and why, test results before vs after, remaining risks.

## Safety rules

- Do not run exploits or penetration tests against systems the user does not own. Verify a security finding against a local fixture, never against a live site.
- A live scan during an audit stays inside the network boundary (`rules.md`): `GET` and `HEAD`, the caps, the declared user agent, and only with the owner's go-ahead.
- Never run a destructive command against the user's files to prove a finding.
- Never leak discovered secrets: report location and type only, mask values, and recommend rotation. This includes a secret found on a scanned site.
- Changes outside the approved scope become recommendations, not edits.

## Style

Be concise and specific. Avoid generic advice like "add validation" without saying where and why.

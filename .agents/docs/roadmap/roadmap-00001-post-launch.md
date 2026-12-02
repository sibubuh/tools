---
status: living
created: 2026-11-30T15:11:00+07:00
updated: 2026-11-30T15:11:00+07:00
references:
  - .agents/docs/architecture.md
  - .agents/docs/plans/plan-00001-wordpress-comparison-tool.md
---

# Roadmap 00001: after the first scan ships

Parked work, each with a named unlock. An entry becomes an issue or a plan when its unlock fires, and its row changes in the same edit.

## Status

| ID | Entry | Status | Where | Updated |
| --- | --- | --- | --- | --- |
| R-1 | Vulnerability data for plugin and theme versions | parked | — | 2026-11-30 |
| R-2 | Scan progress streaming | parked | — | 2026-11-30 |
| R-3 | Scheduled rescans with a change alert | parked | — | 2026-11-30 |
| R-4 | The deployment target | parked | — | 2026-11-30 |
| R-5 | Dictionary or model-assisted spellcheck | parked | — | 2026-11-30 |

## R-1 — Vulnerability data for plugin and theme versions

- status: parked (unlock: the owner approves a third-party vulnerability feed and its key)
- Evidence: `plan-00001` phase 4 harvests versions from asset `?ver=` parameters and reports them as inventory; nothing judges them.
- Why parked: a feed means a key, a rate limit, and a cost per scan. It also changes the product's promise from "what differs" to "what is vulnerable", which `PRODUCT.md` deliberately refuses today.
- First move: a `researcher` brief comparing the available feeds on coverage, licence, rate limit, and what they charge.

## R-2 — Scan progress streaming

- status: parked (unlock: the owner raises the page cap above 100 per site)
- Evidence: `plan-00001` records this as a shortcut; the scan is one synchronous server function and the route shows a pending state.
- Why parked: below roughly 100 pages the scan finishes inside a pending state a user will wait through. Above it, a silent minute reads as a hang.
- First move: SSE from the server function, one event per page completed.

## R-3 — Scheduled rescans with a change alert

- status: parked (unlock: R-4 lands, and a scan result outlives the process)
- Evidence: `architecture.md`, "a scan result lives in memory, keyed by id".
- Why parked: a schedule needs persistence, persistence needs a deployment decision, and the decision is open. It would also turn the tool into a monitor, which `PRODUCT.md` says it is not — that is a product change, not a feature.
- First move: R-4.

## R-4 — The deployment target

- status: parked (unlock: the owner wants the tool reachable by someone other than themselves)
- Evidence: `architecture.md`, "Pending decisions" — nothing is decided, and it sets the Nitro preset.
- Why parked: the tool is useful run locally, and every persistence and auth question downstream depends on this answer. Deciding it early would be guessing.
- First move: the owner names where it runs; it becomes `plan-00002`.

## R-5 — Dictionary or model-assisted spellcheck

- status: parked (unlock: the heuristics' measured miss rate on a real scan justifies the cost)
- Evidence: `architecture.md`, "typo detection is heuristic, with no dictionary and no model". The heuristics catch spacing, doubling, mojibake, and placeholders; they do not catch a correctly spaced misspelling.
- Why parked: a dictionary false-positives on every brand and product name in a bilingual corpus; a model needs a key, a per-scan cost, and sends a client's content to a third party, which the owner has not authorized.
- First move: measure. Run the heuristics against a real client site and count what a human reader finds that the rules did not.

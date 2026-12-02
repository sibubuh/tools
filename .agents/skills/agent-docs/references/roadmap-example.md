# Roadmap example

A roadmap holds parked work with a named unlock, not a backlog of tasks. The `## Status` table and the entries' status lines change in the same edit.

---

```markdown
---
status: living
created: 2026-11-30T12:00:00+07:00
updated: 2026-11-30T12:00:00+07:00
references:
  - .agents/docs/architecture.md
  - .agents/docs/plans/plan-00001-wordpress-comparison-tool.md
---

# Roadmap 00001: after the first scan ships

## Status

| ID | Entry | Status | Where | Updated |
| --- | --- | --- | --- | --- |
| R-1 | Vulnerability data for plugin and theme versions | parked | — | 2026-11-30 |
| R-2 | Scan progress streaming | parked | — | 2026-11-30 |
| R-3 | Scheduled rescans with a change alert | parked | — | 2026-11-30 |

## R-1 — Vulnerability data for plugin and theme versions

- status: parked (unlock: the owner approves a third-party vulnerability API and its key)
- Evidence: `src/server/security.ts` harvests versions from asset `?ver=` parameters and reports them as inventory; nothing judges them.
- Why parked: checking versions means a WPScan-style API with a key, a rate limit, and a cost per scan. It also changes the tool's promise from "what differs" to "what is vulnerable", which is a different liability.
- First move: a `researcher` brief comparing the available feeds on coverage, licence, and rate limit.

## R-2 — Scan progress streaming

- status: parked (unlock: the owner raises the page cap above 100 per site)
- Evidence: `src/server/scan.ts` runs the whole scan in one server function; the route shows a pending state.
- Why parked: below roughly 100 pages the scan finishes inside a pending state a user will wait through. Above it, a silent minute reads as a hang.
- First move: SSE from the server function, one event per page completed.

## R-3 — Scheduled rescans with a change alert

- status: parked (unlock: a deployment target is chosen, and a scan result outlives the process)
- Evidence: `src/server/store.ts` holds results in memory with a TTL (`architecture.md`, "a scan result lives in memory").
- Why parked: a schedule needs persistence, and persistence needs a deployment decision that is still open.
- First move: the deployment decision in `architecture.md` ("Pending decisions").
```

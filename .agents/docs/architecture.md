# Architecture

updated: 2026-11-30T15:11:00+07:00

Decision records, approved deviations, and pending decisions. A behaviour change lands its record here in the same commit (`rules.md`, "Where a fact lives"). A record says what was decided, when, by whom, what it costs, and what was rejected.

## Decision: the agent system is ported from fmc, not invented (owner, 2026-11-30)

`AGENTS.md`, the `.agents/docs/` ledger, the `.claude/agents/` roster, and the `agent-docs`, `deep-audit`, and `ship` skills come from <https://github.com/riipandi/fmc>, read on 2026-11-30. fmc is a Rust terminal application; every Rust- and terminal-specific rule was replaced rather than copied.

What changed in the port:

- `rust.md` became `typescript.md`; the `rust-verify-harden` skill was dropped, its job split between `shape.md` ("Commands") and the global `security-review` skill.
- `cargo` gates became `pnpm verify`; the rustfmt hook became a Biome hook.
- fmc's defining safety contract is **"Writes are bounded"** (it writes to the user's files). This project's is **"The network boundary"** (it reads sites it does not own). Same role in the document, different subject.
- The `handoff` skill was not ported: `agent-docs` already defines the handover shape, and the skill is glue. Add it when a session needs a compaction.
- Model ids follow this environment (`claude-opus-5`, `claude-sonnet-5`, `claude-haiku-4-5-20251001`); fmc's frontmatter names a newer scheme that does not resolve here.

Rejected: writing a minimal `CLAUDE.md` instead. It loses the ledger, which is the part that makes a multi-session project reviewable.

## Decision: the tool is fullstack, not a browser-only SPA (owner, 2026-11-30)

Scanning runs on the server. Two reasons, either sufficient: a browser cannot fetch an arbitrary third-party site (CORS), and the security checks need raw response headers, which `fetch` in a browser will not hand over.

Rejected: a client-only SPA (works only against sites that opt into CORS, so most scans fail); an SPA plus a separate proxy service (two deploy targets for no gain, since TanStack Start already runs a server).

## Decision: three data sources, with `auto` preferring the REST API (owner, 2026-11-30)

A site is inventoried from the WP REST API, falling back to its sitemap; each inventoried URL is then fetched as HTML, because the REST API carries no `<head>` metadata and SEO comparison is half the product. A WXR export replaces both for an offline scan.

Cost: a scan is two passes, so it is slower than a REST-only inventory, and the page count is capped to keep it polite.

Rejected: REST only (no SEO data); crawl only (slower, and loses the structured post type and modification date); a headless browser (a scan would need to run JavaScript on an untrusted site, which the network boundary forbids).

## Decision: typo detection is heuristic, with no dictionary and no model (owner, 2026-11-30)

The typo rules look for patterns that are wrong regardless of language: doubled words, doubled punctuation, spacing around punctuation, mojibake, leftover shortcodes, visible entities, and placeholder copy.

Cost: a genuine misspelling of a correctly spaced word is not caught.

Rejected: a Hunspell dictionary (false positives on every brand and product name, in a bilingual Indonesian and English corpus); an LLM pass (accurate, but it needs an API key and a per-scan cost, and it sends a client's content to a third party — which the owner has not authorized).

## Decision: both page-matching modes ship (owner, 2026-11-30)

`strict` matches by normalized pathname, for staging against production. `fuzzy` matches by title similarity, for a site against a competitor. The mode is the owner's choice on the scan form, because the tool cannot tell the two situations apart reliably.

Rejected: picking the mode automatically from the overlap of the two path sets. It guesses wrong exactly when the two sites are a redesign of each other, which is the case the owner cares most about.

## Decision: a scan result lives in memory, keyed by id (owner, 2026-11-30)

`src/server/store.ts` holds results in a `Map` with a TTL. The scan id is in the URL, so a result is linkable for as long as the server lives.

Cost: a restart loses every result, and a result cannot be shared across instances. Accepted while the tool runs as one process; the upgrade to SQLite is recorded as a shortcut in `plan-00001`.

Rejected: a database (nothing needs to outlive a session yet); the browser's storage (a result can be megabytes of page text, and the server produced it anyway).

## Pending decisions

- **Vulnerability data.** Plugin and theme versions are reported as inventory, not checked against a CVE feed. Checking them means a third-party API (WPScan) with a key and a rate limit, and it changes the tool's promise from "what differs" to "what is vulnerable". Waiting for the owner to open it; it is a roadmap entry, not part of `plan-00001`.
- **Scan progress.** The scan is one synchronous server function. Streaming progress (SSE or a job queue) is worth it above roughly 100 pages per site; below that a pending state is honest enough. Trigger: the owner raising the page cap.
- **Deployment target.** Nothing is decided about where this runs. It affects the Nitro preset, so it is the first question `plan-00002` has to answer.

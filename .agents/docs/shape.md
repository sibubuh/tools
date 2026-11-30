# Shape

updated: 2026-11-30T15:11:00+07:00

The repository's shape: the layout, the toolchain, and the commands. Read once; return when a path or a command is needed.

> **Not verified yet.** The application does not exist. Everything below under "Planned layout", "Toolchain", and "Commands" is the contract `plan-00001` builds; only the agent system (`AGENTS.md`, `.agents/`, `.claude/`) is in the tree today. Phase 1 of `plan-00001` rewrites this file from the real tree and removes this notice.

## Layout today

| Path | Role |
| --- | --- |
| `AGENTS.md` | Always-on rules. The root document; every other agent doc hangs off it. |
| `.agents/docs/` | The agent ledger and core documents (`index.md` is the map). |
| `.agents/skills/` | Project skills: `agent-docs`, `deep-audit`, `ship`. `.claude/skills` links here. |
| `.claude/` | Claude Code settings, the format hook, the project agents, and `CLAUDE.md`, a shim that imports the root `AGENTS.md`. |
| `README.md` | Human docs: what the tool is and how to run it. |
| `.llms/plans/` | Claude Code's own plan-mode scratch files. Not the ledger; the ledger is `.agents/docs/plans/`. |

## Planned layout

| Path | Role |
| --- | --- |
| `package.json`, `pnpm-lock.yaml` | The package `sibubuh-tools`. Dependencies are listed in `rules.md` ("Dependencies"). |
| `vite.config.ts` | Vite with the TanStack Start and Tailwind plugins. |
| `tsconfig.json` | TypeScript, strict. |
| `biome.json` | Format and lint rules. |
| `src/routes/` | File-based routes: `__root.tsx`, `index.tsx` (the scan form), and `scan.$scanId.*` (the result layout and its category tabs). |
| `src/server/http.ts` | The only module that requests a scanned site. Enforces the network boundary (`rules.md`). |
| `src/server/sources/` | One adapter per data source: `rest.ts` (the WP REST API), `sitemap.ts` (`wp-sitemap.xml` and its variants), `html.ts` (a page's head and body), `wxr.ts` (an uploaded export). |
| `src/server/fetchSite.ts` | Builds one `SiteSnapshot`: picks the source, inventories the pages, enriches each with its HTML. |
| `src/server/security.ts` | The passive security checks of one site. |
| `src/server/scan.ts`, `src/server/store.ts` | The `runScan` server function, and the scan results held by id with a TTL. |
| `src/lib/types.ts` | `PageRecord`, `SiteSnapshot`, `Finding`, and the scan input. |
| `src/lib/compare/` | The comparison rules, pure and I/O-free: `match.ts`, `content.ts`, `url.ts`, `seo.ts`, `typos.ts`, and `index.ts` which runs them all. |
| `src/lib/report.ts` | A `Finding[]` as Markdown or JSON for download. |
| `src/components/` | The scan form, the finding list and card, the diff view, the score cards. |
| `src/styles.css` | Tailwind v4 entry; the design tokens live here and in `DESIGN.md`. |
| `tests/` | Vitest files, one per pure module, plus `tests/fixtures/` (the HTML, sitemap, and WXR fixtures of `hogwarts.test` and `gringotts.test`). |
| `docs/` | Human docs, created by the plan phase that lands its first page. |

No database. The tool holds a scan in memory and writes only the report the browser downloads (`rules.md`, "The network boundary").

## Toolchain

- Node 22 and pnpm 10 (`node -v`, `pnpm -v` on this machine: v22.23.2 and 10.34.5, checked 2026-11-30). The `packageManager` field in `package.json` pins pnpm.
- Formatting and linting: Biome, configured in `biome.json`. The Claude Code `PostToolUse` hook (`.claude/hooks/format.sh`) formats each edited `.ts`, `.tsx`, `.json`, and `.css` file with Biome, and each edited `.md` file with `rumdl fmt` when it is installed.
- Tools: `jq` (the hook needs it), `rumdl` (optional: the Markdown branch of the hook skips it when missing), Rex (the `rex` skill: live runs of the dev server). Check that a tool is installed before relying on it; do not install one unasked.

## Commands

Run from the repository root.

| Gate | Command | Notes |
| --- | --- | --- |
| Verify | `pnpm verify` | Format check, lint, typecheck, test, build, in one go. The gate a change passes before claiming done. |
| Format | `pnpm format:check` | Reports drift; `pnpm format` writes the fix. |
| Lint | `pnpm lint` | Biome's lint rules; warnings are errors. |
| Types | `pnpm typecheck` | `tsc --noEmit`, strict. |
| Test | `pnpm test` | Vitest, one run. `pnpm test:watch` while working. |
| Build | `pnpm build` | The production build. |
| Dev | `pnpm dev` | The dev server. Drive it through a browser or the `run` skill, not through a pipe. |

A change claims done only when `pnpm verify` passes. A change to what is drawn or to how input is handled also gets a live run (`AGENTS.md`, "Validation").

# Agents Instructions

Always-on rules. Detail lives in `.agents/docs/` (map: `index.md`). Before a change, read `.agents/docs/shape.md` (layout, commands) and the section of the area file it touches: `typescript.md` (TypeScript and React code), `rules.md` (cross-area), `architecture.md` (decisions).

## Working rules

- Verify behavior in the tree before documenting, testing, or building on it; a declared module, a file, or a doc entry is not proof. A claim in a plan or doc is a hypothesis until the tree confirms it.
- Early-stage project: no backward compatibility, no legacy shims; a replaced name or shape is removed.
- Do not add, remove, or rename a top-level directory unless asked; extend an existing module.
- No new dependency without the owner's approval (`rules.md`, "Dependencies").
- A comment carries what the code cannot (a why, a contract, a trap); never restate the next line. A comment in code or config (TypeScript, `package.json`, workflows, scripts) never cites a plan, a roadmap entry, a decision ID, or a doc file (`plan-00001 D2`, `architecture.md`); it states the reason itself. The trail lives in the docs and the commit message.
- Names describe what a thing does, never which plan made it: workflow, job, step, and artifact names in CI; branch, test, function, file, and script names; release and PR titles. Write `compare/url` or `a trailing slash on one site only is reported once`, never `plan-00001 scan` or `phase-3`. Only the ledger's own files under `.agents/docs/` carry plan numbers.
- New feature code carries the release that ships it: the doc comment on each item a feature adds (a module, exported type, exported function, route, or server function) ends with `@since <x.y.z>`, the version of the release that will first ship it. A change to an existing item does not add one; a fix does not add one.
- Chat follows the user's language. Files, code, identifiers, and commit messages are English.
- Sample data comes from Dan Brown's novels and Harry Potter, never `John Doe`, `foo`, or lorem ipsum (`rules.md`, "Sample data"). Placeholder text is the exception the typo rules hunt for: `lorem ipsum` appears only inside a fixture that tests for it.
- Never print a secret or rewrite a `.env` file without consent.

## The network boundary

sibubuh-tools fetches WordPress sites it does not own. This is the project's defining safety contract; `rules.md` ("The network boundary") carries it in full and `src/server/http.ts` is the single place that enforces it.

- **Read-only HTTP.** `GET` and `HEAD` only against a scanned site. Never a form submit, a login, or a credential attempt.
- **Bounded load.** Capped concurrency, per-request timeout, capped body size, capped page count. A scan is a survey, never a load test.
- **Passive security checks only.** Response headers and paths the site publishes about itself. No payloads, no injection attempts, no brute force.
- **Authorization is asserted before a scan runs**, and stored with the scan.
- **The only writes are local**: the scan result in memory, and the report the owner downloads.

Any check that would send data to a scanned site, or that probes beyond what the site publishes, waits for the owner to open its phase.

## Ambiguous decisions

Stop and ask before writing code, public APIs, or config when the request fits more than one module or route; implies an unnamed route, setting, or finding category; is hard to undo (a public API, a stored format, a report shape users rely on); or needs an invented product rule. A rule the docs already settle is not a question.

Ask in this shape, then wait; if the owner already chose in the thread, do not re-ask (confirm only a delta that new facts cause):

```text
Unclear: <decision> — wrong pick means <cost>.

1. <option> — <consequence>
2. <option> — <consequence>  [recommended: <one reason>]
3. Other — reply with the design you want
```

## Workflow

- **Docs sync.** A change lands its documentation in the same commit; `rules.md` ("Where a fact lives") says which file. Outdated prose is a defect of the change. The `agent-docs` skill carries the closing sweep.
- **Findings.** A finding that outlives the turn goes to `.agents/docs/issues/` when found (`agent-docs`).
- **Plans.** A plan in `.agents/docs/plans/` is a contract; it runs only on the owner's explicit go-ahead, phase by phase.
- **Validation.** Run the gates in `shape.md` ("Commands") before claiming a change works: `pnpm verify`. A change to what is drawn or to how input is handled also needs a live run (`run` skill or Rex): the unit suite never sees the rendered page. A test that waits on async work waits for the final state it asserts, not for an earlier sign of it.
- **Rex live runs.** Never create a new Rex session to test. Open a new tab (window) in the session your own pane belongs to: `rex run -s "$REX_BLOCK" --focus=false -- <command>` (a block ID resolves to its session), and close the tab when done. Never type into the owner's own panes. Pass `-b <your block>` to every `rex send`, `rex send-key`, and `rex capture`: without it Rex targets `REX_BLOCK`, which is the owner's pane. A live run uses a scratch port and scratch folders under `/tmp`, never the owner's files.
- **Owner check.** When finished work leaves something for the owner, end the chat reply with an `Owner check` section: a numbered list of actions, each saying what to do and why. It covers a check only the owner can do (a real site to scan, a visual judgement), a decision or feedback the agent needs, a command the agent was denied (give it as `! <command>`), and a push or cleanup waiting for approval. Leave the section out when nothing is waiting. A subagent's report carries the same section, and the coordinator passes its items to the owner.
- **Library docs.** Check a package against the version in `pnpm-lock.yaml`; the locked source in `node_modules/` wins over a README or a doc page.
- **Audience.** `.agents/docs/` is for agents (English, `file:line` evidence). Human docs are `README.md`, `PRODUCT.md` (purpose, users, principles), `DESIGN.md` (tokens, layout, components), and `docs/` (created by the plan phase that lands its first page): no paths or internals.

## Subagents

Match the model to the work:

- **Haiku 4.5** for commits and light tasks: `committer` (stage, commit, push, PR and release chores, small doc or config edits), `scout` (narrow read-only lookups), and `tester` (gates, reproductions, live checks).
- **Sonnet 5** for medium tasks: `executor` runs approved plan phases and other implementation work, `researcher` handles research (comparing packages, tools, or approaches; reading upstream source; small scratch experiments), and `painter` (UI and visual design: pages, tokens, components), which escalates to the main thread on Opus when the work gets harder.
- **Opus 5** in the main thread for thinking, design (visual or system), brainstorming, heavy research or research that needs advanced reasoning, and heavy tasks.

Project agents live in `.claude/agents/`, each with its model in the frontmatter. Use them instead of a fork; a fork always runs on the main model. A commit's attribution trailer names the model that actually made it.

Delegate by default. The main thread reads, decides, designs, and coordinates; each piece of execution goes to the matching agent without being asked: a lookup to `scout`, research to `researcher`, testing and verification to `tester`, and commits, pushes, PR merges, release chores, and small doc or config edits to `committer`. Independent pieces run in parallel. The main thread does the work itself only when it is a handful of tool calls that delegating would not save, or when no agent fits; it relays each agent's `Owner check` to the owner.

Where two agents fit, this order decides:

- **A plan phase goes to `executor`**, even when the phase is UI work: the executor owns the plan's contract, its phase statuses, and one commit per phase. When a phase is mostly visual, the coordinator may ask `painter` for the design before the phase and a visual review after it.
- **`painter` takes design work outside a plan**: a look to settle before a plan is written, the token set, component looks, README screenshots, and quick visual fixes the owner reports from a screenshot.
- **`researcher` informs, never edits the repo**; `tester` verifies and adds tests when the brief asks, never fixes product code; `committer` never changes code beyond the brief and stops on a failing check.

Agents that run at the same time each work in their own git worktree (the Agent tool's `isolation: "worktree"`), so they never share the owner's checkout; the coordinator removes a worktree once its branch is merged. Every brief names the branch, the release the work ships in (for `@since <x.y.z>`), what to stop for, and the report's `Owner check`.

## Skills

A skill advises; this file and `.agents/docs/` win. Project skills live in `.agents/skills/` (`.claude/skills` links there).

- `agent-docs`: any ledger or docs work (plan, issue, roadmap, handover, audit, index).
- `deep-audit`: evidence-based audit of a feature or the whole system; reports go to `.agents/docs/audit/`.
- `ship`: commit, push, PR, merge, and, when the merged work warrants it, the release.
- `security-review`: before a change that fetches a remote site, parses untrusted markup, or renders scanned content claims done.
- `clarity`: human prose (commit and PR text, docs, UI copy).
- `run`, `rex`: live runs of the dev server.

## Git

- New work never starts on `main` or another protected branch. Run `git branch --show-current` before the first edit; on `main` or a protected branch, create a branch for the work (`feat/…`, `fix/…`, `docs/…`, `chore/…`, `release/vX.Y.Z`) and work there. Subagents stay on the branch the brief names. The work reaches `main` through a pull request.
- Stage explicit paths and check `git status`; never `git add -A` or `git add .`.
- Message: `{feat,fix,docs,refactor,test,chore,ci}[(scope)]: <concise message>`. Never push unasked.
- Commit only when asked; a plan go-ahead covers its phases' commits. Otherwise recommend the message and paths.
- Never `git reset --hard`, `git checkout .`, `git clean -fd`, `git stash`, `git commit --no-verify`, or `git push --force`.

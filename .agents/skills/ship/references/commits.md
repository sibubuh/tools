# Commits

## One unit, one commit

A commit is one logical change that stands on its own: the tree at that commit builds, its tests pass, and the message explains it without the PR. A reviewer reads commits in order; a commit that only makes sense next to the following one should have been part of it.

Group by what changed, not by which file:

- A new rule in `src/lib/compare/` and its test file are **one** commit. A rule without its test is not a unit.
- The doc that describes a behaviour goes in the commit of the behaviour (`rules.md`, "Where a fact lives"), not in a trailing "docs" commit.
- A refactor that touches ten files and changes no behaviour is one commit, separate from the feature that motivated it. Land the refactor first.
- A lockfile change belongs with the `package.json` change that caused it.

## Messages

```text
{feat,fix,docs,refactor,test,chore,ci}[(scope)]: <concise message>

<body, only when the why is not obvious>

Co-Authored-By: …
```

- Scope is the area, lowercase: `http`, `compare`, `seo`, `scan`, `ui`, `docs`.
- The subject says what the change does, in the imperative, under about 70 characters. Not what plan it came from (`AGENTS.md`).
- A body is for the why a reader cannot infer: a trade-off, a surprising constraint, a behaviour that looks wrong and is not.

Good:

```text
feat(http): record each redirect hop
fix(seo): stop reporting a canonical that differs only by trailing slash
refactor(compare): one URL normalizer for all five rules
```

Not good:

```text
feat: phase 2          (names the plan, not the change)
fix: bug               (says nothing)
chore: updates         (three unrelated things in one commit)
```

## Splitting a working tree into units

`git add -p` is unavailable. To split one file's changes across two commits:

1. `git diff src/lib/compare/url.ts > /tmp/url.patch`
2. Edit `/tmp/url.patch` down to the hunks of the first unit.
3. `git apply --cached /tmp/url.patch`
4. `git commit` the staged part, then stage and commit the rest.

Check `git status --short` and `git diff --cached` before each commit; a half-applied patch is easy to miss.

## Never committed

Secrets (`.env*`, keys, tokens), build output (`dist/`, `.output/`, `node_modules/`), editor and OS files, `*.bak`, scratch logs, debug prints, and a scanned site's HTML or a scan result that landed in the tree outside `tests/fixtures/`. A fixture is committed on purpose and names a `.test` host (`rules.md`, "Sample data"); a real client's page is not.

An owner's unrelated in-progress edit stays uncommitted. List it in the report.

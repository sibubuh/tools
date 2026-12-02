# PR title and body

## Title

The same shape as a commit subject: `{feat,fix,docs,refactor,test,chore,ci}[(scope)]: <concise>`. It describes the change, never the plan that produced it.

## Body

Write it to a file under `/tmp` and pass `--body-file`. Four sections, in this order; drop a section only when it is genuinely empty.

```markdown
## What

Two to five sentences. What changed, and why it was worth changing. A reviewer who reads only this should know whether to care.

## How

The approach, and the one or two decisions a reviewer would otherwise have to reconstruct from the diff. Name the trade-off that was taken and what it costs. Link the decision record if one landed: `.agents/docs/architecture.md`, "<record title>".

## Testing

What was run, and what it showed:

- `pnpm verify` — 34 tests, 0 failures
- Live run: scanned `hogwarts.test` against itself at 5 pages; similarity 100%, page sets identical
- Not run: a scan against two different live sites — needs the owner's go-ahead

Never write "tested" without saying what was run. A check that was not run is listed as not run.

## Heads-up

Anything a reviewer or the owner should know that the diff does not show: a shortcut taken and its limit, a follow-up issue filed, a check that failed on the default branch too, a ledger item whose status flipped.

Closes #12
```

End the body with the PR attribution line the session's system reminder gives.

## What does not go in a PR body

- A phase-by-phase retelling of the work. The commits are the record.
- A paste of test output. Counts and failures only.
- An apology, a hedge, or a claim of completeness that the Testing section does not support.
- A secret, a token, or a real client's URL.

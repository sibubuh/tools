# Conflicts

Two kinds. Resolve the first; stop on the second.

## Mechanical — resolve it

Both sides added something in the same place, and both belong. Keep both, in the order the file's convention wants.

**`CHANGELOG.md` under `[Unreleased]`** — keep both entries, alphabetical within their `###` section:

```text
<<<<<<< HEAD
- The sitemap adapter follows a sitemap index two levels deep.
=======
- Redirect chains are reported with each hop.
>>>>>>> origin/main
```

becomes both lines, in that section.

**A table in a doc** — both rows, in the table's existing order (usually the path or the ID).

**An import list** — both imports, in the order Biome sorts them. Run `pnpm format` after.

**`index.md` ledger rows** — both rows; check the `Now` column of each still reads true after the merge.

## `pnpm-lock.yaml` — never hand-merge

Take the default branch's version, then regenerate:

```sh
git checkout --theirs pnpm-lock.yaml   # or --ours, whichever is origin/<default>
pnpm install
git add pnpm-lock.yaml
```

A hand-merged lockfile installs a tree nobody has ever run.

## Behavioural — stop and ask

Both sides changed the same logic, the same decision, or the same test expectation. There is no mechanical answer: one of the two is wrong, or they need a third thing.

Stop, and show the owner:

1. The file and the hunk.
2. What each side does, in one sentence each.
3. What each side was for — the commit message or the plan behind it.
4. Your recommendation and why, in the `AGENTS.md` question shape.

Do not pick one because it is yours, because it is newer, or because it makes the merge finish.

## After any resolution

`pnpm verify`. A merge that resolves cleanly and fails the gate is not resolved.

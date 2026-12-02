# Release

Run only when step 9 of the skill says a release is due, or the owner asked for one. The tool is not published to a registry today, so a release is a tag, a GitHub release, and the changelog that explains it.

## Version

Semantic versioning, pre-1.0 reading:

| `[Unreleased]` holds | Bump |
| --- | --- |
| Any `### Added`, `### Changed`, or `### Removed` | minor (`0.4.0` → `0.5.0`) |
| Only `### Fixed` or `### Security` | patch (`0.4.0` → `0.4.1`) |

The owner's `patch|minor|major` argument wins over this table. Never bump to 1.0 without the owner saying so: 1.0 is a promise about stability, not a measure of progress.

## Steps

1. **Branch.** `git switch -c release/vX.Y.Z` from the updated default branch.
2. **Version.** Set `version` in `package.json`. Nothing else holds the version.
3. **Changelog.** In `CHANGELOG.md`, rename `## [Unreleased]` to `## [X.Y.Z] - YYYY-MM-DD` (the date from `date -I`), add a fresh empty `## [Unreleased]` above it, and update the link references at the foot of the file. Read the entries once as a user would: each line says what changed for them, not which module moved. Use the `clarity` skill on them.
4. **Verify.** `pnpm verify`.
5. **Commit.** `chore(release): v<X.Y.Z>`, staging `package.json` and `CHANGELOG.md` only.
6. **PR.** Through steps 4 to 8 of the skill. The body's What section is the changelog entry.
7. **Tag.** After the merge, on the updated default branch: `git tag -a vX.Y.Z -m "vX.Y.Z"` and `git push origin vX.Y.Z`. Tag the merge commit, never a branch tip that was not merged.
8. **GitHub release.** `gh release create vX.Y.Z --title "vX.Y.Z" --notes-file /tmp/notes.md`, the notes being the changelog section just closed.

## Checks before calling it done

- `git describe --tags --abbrev=0` on the default branch names the new tag.
- The release page shows the notes, and they read as the changelog section.
- `package.json` on the default branch holds the released version.

## If a release goes wrong

Never delete or move a published tag. Cut the next patch instead, with the fix and a `### Fixed` entry saying what the previous version broke. A tag people may have fetched is history.

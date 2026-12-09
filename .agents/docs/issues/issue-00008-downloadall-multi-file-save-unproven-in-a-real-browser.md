---
status: open
created: 2026-12-09T11:30:00+07:00
updated: 2026-12-09T11:30:00+07:00
summary: WebpConverter's "Download all" fires saveBlob in a synchronous loop; the only live run that exercised it ran headless with Page.setDownloadBehavior set to allow every download, which bypasses the multi-download permission prompt a real browser shows a real user.
count: 1
---

# Issue 00008: `downloadAll`'s multi-file save is unproven in a real browser

Found while closing `plan-00006-webp-converter.md`'s phase 3: the live run that validated phase 2
ran headless Chrome over CDP, with `Page.setDownloadBehavior: allow` set so every download completes
with no prompt. A real, non-headless browser does not behave that way — several downloads fired in
one tick from one page trigger Chrome's own "This site is trying to download multiple files"
permission prompt, which the headless override exists specifically to bypass. `downloadAll` has
therefore never been proven against what a real visitor's browser actually does when asked to save
several files at once.

## Items

- status: open
  area: `src/components/WebpConverter.tsx` (`downloadAll`, the `for` loop calling `saveBlob` once
  per converted item, with no delay and no user gesture between calls beyond the one click that
  started the loop), `src/lib/download.ts` (`saveBlob`, the object-URL-and-anchor download each call
  in the loop performs).
  summary: The phase 2 live run (headless Chrome via CDP, `Page.setDownloadBehavior: allow`)
  confirmed every file in a batch saves, and under the right name, but that override silently grants
  the permission a real Chrome session asks for through a visible prompt the instant a page requests
  more than a couple of downloads in quick succession. What is unproven: whether every file in a
  batch still saves once a real user has to click "Allow" (or the prompt times out, or they ignore
  it), whether Chrome's own per-site download throttle silently drops files beyond some count, and
  whether Firefox or Safari behave differently again.
  plan: Not fixed by more code without a design answer first. The options are a one-at-a-time spaced
  loop (slower, but it never collides with a browser's own multi-download throttle), a single zip
  archive (already declined in `plan-00006`'s "Decisions" table, since it costs a new dependency or a
  hand-written archive writer), or leaving the button as it is and documenting the prompt a visitor
  will see. Needs a real, non-headless run of "Download all" over a double-digit batch, in at least
  Chrome and Firefox, before any of those is chosen.
  trigger: a report, from the owner or a user, that "Download all" saves fewer files than it
  converted; or a non-headless run of the same batch the phase 2 live run used.

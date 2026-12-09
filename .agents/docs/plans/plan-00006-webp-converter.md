---
status: done
created: 2026-12-09T09:20:50+07:00
updated: 2026-12-09T11:40:00+07:00
references:
  - .agents/docs/architecture.md
  - .agents/docs/rules.md
  - .agents/docs/typescript.md
  - .agents/docs/shape.md
phases:
  - id: 0
    title: File the plan
    status: committed (49ab2b3)
  - id: 1
    title: The domain layer and the conversion
    status: committed (cf75434)
  - id: 2
    title: The page
    status: committed (69c146f)
  - id: 3
    title: Docs and the ledger
    status: committed (d7e8a26)
---

# Plan 00006: convert images to WebP at `/webp`

## Objective

A fifth tool at `/webp`: hand it images, get WebP back, and see what each one saved. Converting a
PNG or a JPEG before it goes into a WordPress post is the same daily job the other four serve, and
it is the one step that reliably takes a page from slow to fast. Like `/prettier` and `/minify`,
it touches no network: the browser's own canvas does the encoding, every file stays in React
state, and the page says so.

Ships in **0.2.0**. Every new exported item carries `@since 0.2.0`.

## Current state

- `src/lib/prettier/` and `src/lib/minify/` set the module shape: a pure catalogue and option
  layer that unit-tests cheaply, and a separate browser-only engine with a never-throws
  `{ ok: true } | { ok: false; message }` contract.
- `src/components/MinifyPlayground.tsx` carries the 250 ms debounce, the `cancelled` flag, and the
  size bar this page's figures are modelled on (`:197`–`:205`).
- `src/components/ScanForm.tsx:186` is the only `<input type="file">` in the tree today, reading a
  WXR export with `file.text()`.
- `src/components/ReportDownload.tsx:33` holds the only Blob-and-anchor download, including the
  delayed `revokeObjectURL`.
- `src/lib/minify/size.ts:18` holds `savingPercent`, which already handles the case this tool
  needs most: a result that grew reports `0`, not a minus sign.
- `vitest.config.ts` sets `environment: 'node'`. There is no DOM and no canvas in the unit suite.

## Decisions

| Decision | Choice | Why |
| --- | --- | --- |
| Engine | The browser's own canvas | `createImageBitmap` → `<canvas>` → `toBlob('image/webp', q)`. **Zero new dependencies**, zero extra bytes downloaded, and the "nothing is uploaded" promise holds by construction. |
| Batch | Many files at once | One row per file with its own figures. One-at-a-time is what every other converter already does badly. |
| Controls | Quality alone | One slider, default 80. It is the only input that changes what the canvas encoder produces. |
| Download | Per file, plus "Download all" | Reuses the pattern already in `ReportDownload.tsx:33`. A ZIP would mean a new dependency or a hand-written archive writer. |

What the canvas engine costs, recorded so it is a choice and not an oversight: lossy only (no WebP
lossless), EXIF dropped, and an animated GIF converts its first frame. `@jsquash/webp` buys all
three back for a new ~300 KB dependency; the owner chose not to pay it, and `docs/webp.md` says
each limit plainly rather than letting a visitor discover it.

**No new dependency.** Nothing in this plan needs an install.

## Execution rules

- The branch is `feat/webp-converter`, cut from `design/bubuh-id-look` so the page is built and
  reviewed on the palette it will actually ship with. It cannot merge before PR #9.
- Every phase waits for the owner's explicit go-ahead before it runs.
- One commit per phase, `pnpm verify` green before each.
- A phase's documentation lands in the phase's own commit.
- Sample data is Harry Potter and Dan Brown flavoured: `gringotts-vault.png`, `horcrux.tar.gz`,
  `sangreal-fresco.jpeg`.

## Phases

### Phase 0 — File the plan

This file, plus `plan-00005-a-minifier-in-the-browser.md`, which shipped from `.llms/` and was
never filed, and the `.agents/docs/index.md` Ledger row for both.

- Commit: `docs: record the WebP converter plan`

### Phase 1 — The domain layer and the conversion

`src/lib/size.ts` — new and shared. `savingPercent` **moves here unchanged** from
`src/lib/minify/size.ts`; its three readers (`src/components/MinifyPlayground.tsx`,
`tests/minify.test.ts`, `tests/minifySize.test.ts`) follow it, and its cases move to the new test
file. `byteLength` and `gzipLength` stay where they are: both are about text. Alongside it,
`formatBytes(count)` renders `512 B`, `842 KB`, `1.1 MB`, pinning `Intl.NumberFormat('en-US')` at
module scope for the reason `MinifyPlayground.tsx:284` already documents — this route
server-renders, and a figure grouped one way on the server and another in the client is a
hydration mismatch.

`src/lib/download.ts` — new and shared. `saveBlob(blob, filename)`, the object-URL-and-anchor
dance lifted out of `ReportDownload.tsx:33` because this page is its second caller. Nothing about
its behaviour moves, including the delayed revoke.

`src/lib/webp/files.ts` — the pure decisions. `WEBP_INPUT_TYPES` (png, jpeg, gif, bmp, avif,
webp), `MAX_INPUT_BYTES` at 25 MB, `rejectionFor(file)` returning a sentence a visitor can act on
or `null`, and `webpNameOf(name)`. SVG is excluded from the catalogue: `createImageBitmap` on an
SVG blob is not reliable across browsers.

`webpNameOf` replaces the last extension. A name with no extension gains one; a dotfile keeps its
leading dot (`.gitignore` → `.gitignore.webp`, not `.webp`); only the last extension goes
(`horcrux.tar.gz` → `horcrux.tar.webp`). A file already named `.webp` keeps its name, so a
re-encode lands beside the original as `name (1).webp` — stated in `docs/webp.md` rather than
worked around.

`src/lib/webp/quality.ts` — `DEFAULT_QUALITY` at 80 and `clampQuality(raw)`, a whole number in
1–100 or the default when `raw` is not a number at all.

`src/lib/webp/convert.ts` — browser only, the same never-throws contract as
`src/lib/prettier/format.ts` and `src/lib/minify/minify.ts`:

```ts
export type ConvertOutcome =
    | { ok: true; blob: Blob; width: number; height: number }
    | { ok: false; message: string }
export async function toWebp(file: File, quality: number): Promise<ConvertOutcome>
```

- `createImageBitmap(file, { imageOrientation: 'from-image' })`, so a phone photo lands the right
  way up. The canvas discards EXIF, so the orientation has to be baked in at decode time or it is
  lost.
- A canvas at the bitmap's own size, `drawImage`, then `bitmap.close()` before encoding: without
  the close, twenty photos hold twenty decoded bitmaps at once.
- `canvas.toBlob(resolve, 'image/webp', quality / 100)`, wrapped in a Promise.
- A decode failure (an HEIC the browser cannot read, a truncated file) becomes `ok: false` naming
  the file, never a thrown error.

- Validation: `pnpm verify`.
- Commit: `feat(webp): convert images to WebP in the browser`

### Phase 2 — The page

`src/components/WebpConverter.tsx`, with `MinifyPlayground.tsx` as the template for what repeats:
the 250 ms debounce on the quality slider, the `cancelled` flag so a superseded run never
overwrites a later one, and the error that leaves the last good result on screen.

One row per file:

```
[preview]  gringotts-vault.png → gringotts-vault.webp
           1.4 MB → 310 KB · 78% smaller · 1920×1080        [Download]
```

State is one `Item[]`, each holding its own `File`, its status, its result blob, its preview
object URL, and its message. Conversion runs **sequentially**, not through `Promise.all`: twenty
12-megapixel photos decoded at once is how this page runs a phone out of memory.

A totals line above the list, metadata role (`text-sm text-muted tabular-nums`) like the
minifier's size bar, summing only the rows that converted, with `role="status"` on the total
rather than a live region per row so a screen reader hears one result rather than twenty.

Rejected files appear in the same list with their reason, not in a separate alert: a visitor who
drops twelve files and gets eleven results needs to see which one did not make it and why.

A drop zone around the file input, with the input itself kept and labelled rather than hidden —
drag-and-drop is the convenience, the input is the one that works with a keyboard.

`src/routes/webp.tsx` is six lines pointing at the component, the pattern `src/routes/minify.tsx`
already sets. `src/routes/index.tsx` gains a fifth `Tool` entry; the `to` union gains `'/webp'`
and `filterTools` picks it up with no change. Icon `ImageDown` from `lucide-react`, confirmed
present in 1.88.0 and imported by name so only that glyph ships. The grid stays
`sm:grid-cols-2 lg:grid-cols-3`; five cards fill it better than four did.

- Validation: `pnpm verify`, a live run, and `grep -rn "createImageBitmap(" dist/server/` finding
  nothing. The call shape, not the bare word: `src/lib/webp/files.ts`'s own doc comment names
  `createImageBitmap` in prose to explain why SVG is excluded, and that comment legitimately ships
  in the server bundle since `files.ts` is pure. Matching the call is what actually proves the
  canvas engine itself is absent.
- Commit: `feat(webp): add the WebP converter page`

### Phase 3 — Docs and the ledger

What phases 1 and 2 do not land in their own commits: the architecture decision (`/webp` converts
on the browser's canvas, not on a WASM encoder and not on the server, with both rejected
alternatives and their real costs), the `shape.md` rows, the `DESIGN.md` layout row and
`WebpConverter` entry, `docs/webp.md`, `docs/index.md`, `README.md`, `PRODUCT.md`, and the
`CHANGELOG.md` entry.

`docs/webp.md` is new, in the voice of `docs/minify.md`, and carries a "What the converter cannot
do" section with all four limits: lossy only, EXIF dropped, first frame of an animated GIF, and no
resizing.

- Commit: `docs: record the WebP converter`

## Test matrix

| Case | Where | Status |
| --- | --- | --- |
| `formatBytes` across 999 B, 1 KB, 1023 KB, 1 MB, and the rounding between | `tests/size.test.ts` | done |
| `savingPercent` including `before === 0` and a result that grew | `tests/size.test.ts` | done |
| `rejectionFor` accepts each catalogue type | `tests/webpFiles.test.ts` | done |
| `rejectionFor` rejects a PDF, an SVG, and a file over the cap, naming the file | `tests/webpFiles.test.ts` | done |
| `webpNameOf` over a plain name, no extension, a dotfile, a double extension, an already-`.webp` name | `tests/webpFiles.test.ts` | done |
| `clampQuality` over the ends, a fraction, and `NaN` | `tests/webpQuality.test.ts` | done |
| `/webp` has a component | `tests/home.test.ts` | done |
| Live: three files convert, transparency survives, quality moves the figures, downloads save | `run` skill, phase 2 | done |
| Live: a dropped PDF is listed with its reason and does not stop the rest | `run` skill, phase 2 | done |
| Live: twenty files convert and memory settles back afterwards | `run` skill, phase 2 | done |
| The canvas code is absent from the server build | `pnpm build` + grep, phase 2 | done |

## Traps to clear

1. **`toBlob` falls back to PNG silently** when it does not support the requested type. Assert
   `blob.type === 'image/webp'` and report a browser that cannot encode WebP, or the page hands
   out PNGs named `.webp`.
2. **The unit suite runs in `environment: 'node'`**, which has no canvas. The conversion itself
   therefore cannot be unit-tested; phase 2's live run is its only proof, and the report must say
   so rather than implying coverage it does not have.
3. **`tests/repo.test.ts:51`** pins the literal `fetch(` to `src/server/http.ts`. Keep it out of
   `src/lib/webp/`.
4. **This route server-renders.** Nothing in `src/lib/webp/` may touch `document`, `Image`, or
   `URL.createObjectURL` at module scope.
5. **Object URLs leak.** Revoke the previous URL whenever a row is re-converted, and revoke every
   URL on unmount.

## Out of scope

Resizing, cropping, rotating by hand, stripping or preserving EXIF, WebP lossless, animated WebP,
AVIF output, a ZIP download, reading a folder, and any change to the other four tools beyond the
index card beside them. The deploy pipeline is untouched: this ships as ordinary client assets
through the release that already works.

## How this runs

Opus in the main thread owns this plan, briefs each agent, and reads each phase's gate output
rather than taking the report at face value. `committer` (Haiku) makes each phase's commit.
`executor` (Sonnet) runs phases 1 to 3. `painter` (Sonnet) reviews the page after phase 2.
`tester` (Haiku) takes the live run when the executor's is inconclusive. Every phase stops and
waits for the owner's explicit go-ahead before the next one starts, and each phase's report ends
with what the owner has to decide or check.

## Close

The plan closes when `/webp` converts a batch in a live run, the figures are real, the downloads
save under the right names, `pnpm verify` is green, and the canvas code is confirmed absent from
the server build. It then moves unchanged to `.agents/docs/archive/`.

**Close review (phase 3, 2026-12-09):**

- `/webp` converts a batch in a live run — **met**: three files (a transparent PNG, a JPEG, a GIF)
  converted, 430 KB → 41 KB at the default quality; twenty 1600×900 PNGs (45.1 MB) converted in 2.0
  seconds, 20 of 20, console clean.
- The figures are real — **met**: the output's magic bytes are `RIFF`/`WEBP`, not merely the blob's
  claimed type; transparency survived (a transparent corner stayed alpha 0, the opaque centre
  stayed 255); quality 15 moved the same three files to 26 KB total.
- The downloads save under the right names — **met for a single download**; **not proven for
  `downloadAll`**. The live run used headless Chrome with `Page.setDownloadBehavior: allow`, which
  bypasses the multi-download permission prompt a real browser shows before letting a page save
  several files without a click per file. `downloadAll` firing `saveBlob` in a synchronous loop has
  never been exercised against that prompt. Filed as `issue-00008` rather than closed quietly,
  since it outlives this turn and needs a real, non-headless run to settle.
- `pnpm verify` is green — confirmed at this phase's own gate.
- The canvas code is confirmed absent from the server build — **met**, at phase 2's own gate
  (`grep -rn "createImageBitmap(" dist/server/` finding nothing).

One animated-GIF limit (`docs/webp.md`, "An animated GIF converts its first frame only") is stated
as established `createImageBitmap` behaviour, not as something this plan's live run observed: no
animated GIF was part of the three- or twenty-file runs above.

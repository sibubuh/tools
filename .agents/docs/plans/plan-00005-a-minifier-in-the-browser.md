---
status: done
created: 2026-12-08T12:40:00+07:00
updated: 2026-12-09T09:20:50+07:00
references:
  - .agents/docs/architecture.md
  - .agents/docs/rules.md
  - .agents/docs/typescript.md
  - .agents/docs/shape.md
phases:
  - id: 1
    title: The domain layer and the engine
    status: committed (07e931a)
  - id: 2
    title: The page
    status: committed (af83b0b)
  - id: 3
    title: Docs and the ledger
    status: committed (83f1a8d, 0c2378d)
---

# Plan 00005: a minifier in the browser

Filed after the fact. The plan ran from `.llms/`, where plan mode wrote it, and all three phases
were committed before it reached the ledger; this entry records the contract those commits were
made against so the reasoning does not live only in git history.

## Objective

A fourth tool at `/minify`: paste CSS or JavaScript, squeeze it, and read what the squeeze saved.
The other half of `/prettier`'s job — you tidy a snippet before pasting it into a ticket, and you
squeeze one before dropping it into a theme's `<style>` or a plugin's footer script. Like
`/prettier`, it touches no network: the engine runs in the visitor's browser, the state lives in
React, and the share link is the URL hash.

Ships in **0.2.0**. Every new exported item carries `@since 0.2.0`.

## Current state

At the time this plan was written, `src/lib/prettier/` already proved the whole shape: a catalogue
array with a default id and a `byId` that returns `null` rather than throwing, an option
discriminated union with an `appliesTo` scope, a never-throws `formatSource`, and a share codec
that validates every field on the way back in. `src/components/PrettierPlayground.tsx` carried the
debounce, the cancellation flag, and the SSR-safe hash read.

## Decisions

| Decision | Choice | Why |
| --- | --- | --- |
| Engine | `esbuild-wasm` 0.28.2 | One package, MIT, **zero transitive dependencies**, and the exact version `esbuild` already resolves to through Vite. One engine covers both languages. |
| Languages | CSS and JavaScript only | What was asked. The `loader` field makes a third language one catalogue entry. |
| Options | Five controls | Three minify toggles, plus Target and Legal comments. Enough to explain why two results differ in size. |

Rejected, recorded so they are choices and not oversights:

- **`terser` + `csso`** — far lighter on the wire (~350 KB gzip against ~3 MB brotli) but two
  packages and six transitive ones (`acorn`, `commander`, `source-map-support`,
  `@jridgewell/source-map`, `css-tree`, `mdn-data`), and terser's browser entry is an unverified
  bundle whose three Node dependencies would have to be kept out of the client graph.
- **A server function over the `esbuild` already in `node_modules`** — zero new dependencies, but
  it sends the visitor's pasted code to the VPS, which is the one promise `/prettier` makes and
  this page would inherit; and esbuild's native binary does not survive the server build's
  `noExternal: true`, so the release pipeline would have to ship `@esbuild/linux-x64` and set
  `ESBUILD_BINARY_PATH` as well.

The architecture record for this is in `.agents/docs/architecture.md`, "Decision: `/minify` runs
entirely in the browser, on `esbuild-wasm`, not on the server".

## Execution rules

- The branch was `feat/minify-playground`.
- Every phase waited for the owner's explicit go-ahead before it ran.
- One commit per phase, `pnpm verify` green before each.
- A phase's documentation landed in the phase's own commit.
- Sample code is Harry Potter and Dan Brown flavoured, never `foo` and never lorem ipsum.

## Phases

### Phase 1 — The domain layer and the engine

`pnpm add --save-exact esbuild-wasm@0.28.2` under `dependencies` — it ships to the browser at
runtime, like `prettier`, not a build-time tool.

`src/lib/minify/languages.ts` holds the catalogue in the same shape as
`src/lib/prettier/languages.ts`: `id` (`'css' | 'javascript'`), `label`, `loader` (esbuild's own
loader name) and `sample`. The two samples are written long rather than messy — a minifier's
"before" has to carry comments, generous names, and whitespace, because those are what it removes.

`src/lib/minify/options.ts` reuses the discriminated union from `src/lib/prettier/options.ts` with
`bool` and `choice` only, and the `appliesTo` scope that hides a control the current language
ignores:

| Key | Kind | Group | Applies to | Default |
| --- | --- | --- | --- | --- |
| `minifyWhitespace` | bool | Minify | all | `true` |
| `minifyIdentifiers` | bool | Minify | `['javascript']` | `true` |
| `minifySyntax` | bool | Minify | all | `true` |
| `target` | choice | Output | `['javascript']` | `esnext` |
| `legalComments` | choice | Output | all | `none` |

`minifyIdentifiers` is scoped to JavaScript because esbuild accepts it on a CSS transform and then
does nothing with it; a control that cannot move the output does not belong on screen.
`legalComments` has an `external` value that only esbuild's build API supports, so it is not
offered.

`src/lib/minify/transform.ts` holds `toTransformOptions`, the pure mapping from one language and
one set of values to esbuild's `TransformOptions`. Keeping it out of `minify.ts` is what lets the
whole option surface be unit-tested without loading a 10 MB wasm module.

`src/lib/minify/minify.ts` mirrors `src/lib/prettier/format.ts`, including the never-throws
contract. `esbuild.initialize()` may be called once per page and throws on a second call, so the
module caches the *promise*, not a boolean — two concurrent runs during the debounce window would
otherwise race into a second call.

`src/lib/minify/size.ts` holds the readout: `byteLength` (a `TextEncoder`, not `text.length`),
`savingPercent`, and `gzipLength` over `CompressionStream`, returning `null` rather than throwing
where it is missing.

`src/lib/minify/share.ts` is the same codec as `src/lib/prettier/share.ts`. Generalising the
prettier one over a catalogue was considered and declined: it needs two type parameters to keep
each tool's `OptionKey` union precise, and it would churn a shipped module for its second caller.

- Validation: `pnpm verify`.
- Commit: `feat(minify): minify CSS and JavaScript in the browser`

### Phase 2 — The page

`src/components/MinifyPlayground.tsx`, with `src/components/PrettierPlayground.tsx` as the
template down to the class constants at the top of the file: the 250 ms debounce, the `cancelled`
flag so a superseded run never overwrites a later one, the last good output staying on screen
through an error, the copy notice clearing when the input changes, and `decodeShare` read inside
an effect because reading `location` during render crashes the SSR pass.

What is new is the one thing a minifier is for, a size bar between the toolbar and the panes:

```
Original 1,284 B   ·   Minified 612 B   ·   52% smaller   ·   gzip 318 B
```

Metadata role (`text-sm text-muted`) with `tabular-nums`, so the figures do not jitter as they
update on every keystroke. The gzip segment is omitted entirely when `gzipLength` returns `null`.

`src/routes/minify.tsx` is six lines pointing at the component. `src/routes/index.tsx` gains a
fourth `Tool` entry with the `Minimize2` icon, and its grid goes from `md:grid-cols-3` to
`sm:grid-cols-2 lg:grid-cols-4` so a fourth card does not leave the row ragged.

- Validation: `pnpm verify`; a live run; `grep -rl "esbuild" dist/server/` finds nothing.
- Commit: `feat(minify): add the minify playground page`

### Phase 3 — Docs and the ledger

What phases 1 and 2 did not land in their own commits: the `rules.md` dependency entry, the
architecture decision, the `shape.md` rows, the `DESIGN.md` layout row and `MinifyPlayground`
entry, `docs/minify.md`, `docs/index.md`, `README.md`, `PRODUCT.md`, and the `CHANGELOG.md` entry.

- Commit: `docs: record the minify playground`, with `0c2378d` correcting the tool's name to the
  one the page itself uses.

## Test matrix

| Case | Where | Status |
| --- | --- | --- |
| Unique language ids and option keys; every `choice` fallback is in its own `choices` | `tests/minifyOptions.test.ts` | passing |
| `minifyOptionsFor('css')` hides `minifyIdentifiers` and `target` | `tests/minifyOptions.test.ts` | passing |
| `toTransformOptions` sets the loader, the toggles, and `target` only for JavaScript | `tests/minifyOptions.test.ts` | passing |
| `byteLength` over a multi-byte character; `savingPercent` including `before === 0` | `tests/minifySize.test.ts` | passing |
| `gzipLength` is smaller than `byteLength` on repetitive input | `tests/minifySize.test.ts` | passing |
| Both samples shrink, and turning `minifyWhitespace` off changes the result | `tests/minify.test.ts` | passing |
| A share link round-trips, omits defaults, and falls back on a tampered value | `tests/minifyShare.test.ts` | passing |
| `nextMinifyValues` and `sourceForMinifyLanguage` | `tests/minifyPlayground.test.ts` | passing |
| esbuild-wasm is absent from the server build | `pnpm build` + grep | passing |

## Traps cleared

1. `esbuild-wasm/esbuild.wasm` exists at that path in 0.28.2 — checked in `node_modules/`, not
   assumed.
2. The server build never sees esbuild-wasm: `minify.ts` is reached only through a dynamic
   `import()` behind an `import.meta.env.SSR` check, the same guard `PrettierPlayground.tsx` uses.
   Without it the bundler discovers the import while building the SSR graph and `noExternal: true`
   inlines the whole thing.
3. esbuild's browser build starts a Web Worker from a blob URL by default; `initialize({ worker:
   false })` is the fallback if a policy ever blocks it.
4. `tests/repo.test.ts:51` pins the literal `fetch(` to `src/server/http.ts`. esbuild fetches its
   own wasm from inside `node_modules`, so `src/lib/minify/` stays clear of the literal.

## Out of scope

Bundling, module resolution, source maps, reading a `.browserslistrc` or a config file, minifying
HTML, a file upload, and any change to `/prettier` beyond the index card beside it.

## Close

All three phases are committed and `pnpm verify` is green. The plan closes when the owner confirms
a live run of `/minify` on the deployed site; it then moves unchanged to `.agents/docs/archive/`.

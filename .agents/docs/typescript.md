# TypeScript

updated: 2026-12-07T16:15:40+0700

Code contracts and traps for the TypeScript, React, and TanStack Start code. Cross-area rules: `rules.md`. Decisions: `architecture.md`.

## Language

- `strict` is on, and stays on. No `any`, no `as` to silence an error, no `@ts-expect-error` without the reason on the same line.
- A type describes what the data is, not what a function happens to return: the domain types live in `src/lib/types.ts` and every module speaks them.
- Parsed data from outside the process is `unknown` until a schema narrows it. A scanned site's JSON, a sitemap, and a WXR file are all outside the process.
- Prefer a discriminated union over an optional-field bag. A `SiteSnapshot` from a WXR upload has no security report; that is a variant, not a `security?: …`.
- No class where a function and a plain object do. No inheritance.
- `const` by default; `let` only where the value genuinely changes.

## Purity and the I/O line

The line between pure and I/O is the one structural rule of this codebase, because it is what makes the tool testable without a network.

- `src/lib/**` is pure: no `fetch`, no `fs`, no `process`, no `Date.now()` inside a rule. A rule takes data and returns findings. Every module here has a test file named after it; `compare/index.ts` is tested through `tests/compare.test.ts`.
- `src/server/**` does the I/O, and all of it to a scanned site goes through `src/server/http.ts` (`rules.md`, "The network boundary").
- A test never reaches the network. The source adapters take an injected fetcher; the fixtures under `tests/fixtures/` are the sites.

## Traps

- **Prettier's plugin modules export the plugin as `default` under ESM.** The module namespace
  object itself is not a plugin; an unwrapped `await import('prettier/plugins/...')` silently
  formats nothing rather than erroring, since `standalone.format` receives a namespace object where
  it expects a plugin. Read `mod.default ?? mod` (`src/lib/prettier/format.ts`'s `loadPlugin`).
- **`prettier/standalone` is the only entry safe for a client build.** Bare `prettier` pulls in
  Node built-ins (`fs`, `path`) that do not exist in the browser. Its types are narrower too:
  `getSupportInfo()` is declared with no parameters in `standalone.d.ts`, though it accepts options
  at runtime, and `Options` is not re-exported from `prettier/standalone` at all — derive it with
  `NonNullable<Parameters<StandaloneModule['format']>[1]>` (`src/lib/prettier/format.ts`) rather
  than importing bare `prettier` just for a type.
- **A dynamic `import()` an effect never reaches during server rendering is still discovered and
  chunked into the SSR build.** Reachability at runtime and inclusion by the bundler are different
  concerns: Vite's SSR build walks every `import()` it can find while building the module graph,
  whether or not the code path that calls it ever runs on the server. Keeping a heavy module out of
  the Worker script needs `if (import.meta.env.SSR) return` guarding the import — a compile-time
  constant Vite folds to `false` before chunk discovery, not a runtime check reacting to the fact
  that an effect never fires during SSR. Symptom when missed: every parser chunk appears under
  `dist/server/assets/` and the Worker script budget is eaten. This was found by building, not by
  reasoning about where an effect runs; the gate that catches it is
  `grep -rl "prettier/standalone\|prettier/plugins" dist/server/` after `pnpm build`.

## Findings

Every comparison rule emits the same shape, so the UI is one component and the report is one function:

```ts
type Finding = {
  id: string
  category: 'content' | 'url' | 'typo' | 'seo' | 'security'
  severity: 'critical' | 'warning' | 'info'
  site: 'a' | 'b' | 'both'
  pageUrl?: string
  title: string       // what is wrong
  detail: string      // the evidence, quoted from the page
  suggestion: string  // the fix, concrete enough to act on
}
```

- `suggestion` is never empty and never generic. "Shorten the title" is not a suggestion; "Title is 83 characters, cut to 60: `<a proposed title>`" is.
- `detail` quotes the page. A finding the owner cannot verify in their own site is a bug in the rule.
- `id` is stable for the same page and the same rule across two runs, so two scans can be compared.
- A rule that cannot tell a real problem from a deliberate choice reports `info`, not `warning`. False positives cost more than a missed finding here: the owner stops reading the report.

## Parsing untrusted markup

- A scanned page is hostile input. Never render its HTML; render its text. Never build a selector or a URL from it by string concatenation; use `URL` with a base.
- Cheerio parses, it does not execute. Do not reach for a DOM implementation that runs scripts.
- Decode entities once, at the parse boundary, and keep the decoded text. A double decode turns `&amp;lt;` into a tag.
- `PageBody.text` keeps block boundaries as newlines. A rule that matches across a line break is asserting that two separate blocks are one sentence, so a rule matches within a line unless it means otherwise.
- A page that fails to parse is an error entry on the snapshot, never a thrown scan.

## React and TanStack Start

- A server function validates its input with a zod schema as its first statement. The client is not a trust boundary.
- Data loading belongs to a route loader; a component does not fetch in an effect. A submit handler may call a server function to start work (the scan form does), and a click may call one to fetch a file (the report download does), because each is a request the user made, not a read the page needs.
- State the URL can hold goes in the URL (the scan id, the matched pair, the category and severity filters), so a finding is linkable.
- A component is a function of its props. No `useEffect` to derive a value that can be computed during render.
- Keys come from the data's own identity (a finding's `id`, a pair's two URLs), never an array index. One exception, in `PairDiff`: a diff segment has no identity, so it is keyed by its position. That is safe because the list is built once and never reorders.
- A long scan is the server's problem, not a spinner's: the server function returns the whole result, and the route shows a pending state while it runs.

## Tailwind

- Tailwind v4, configured in CSS. The tokens live in `src/styles.css` and are described in `DESIGN.md`; a component uses a token, never a raw hex value.
- Severity colour is a token set (`critical`, `warning`, `info`), used by the severity badge and the score header. One definition, two consumers. The Markdown and JSON reports use no colour, so they are not consumers; they carry severity as the label text.
- No arbitrary values (`w-[137px]`) where a scale step fits.

## Errors

- An error that the owner can act on carries what was tried and what came back: the URL, the status, and the reason. "Scan failed" is not a report.
- One site failing does not fail the scan: the other site's findings still render, and the failure is shown on that site's card as an error (`errors` on its snapshot, not `notices`).
- Never swallow an error to keep a loop going without recording it on the snapshot's `errors`.

## Tests

- Vitest, one test file per pure module, named after the module.
- A rule gets at least one positive case and one negative case. A rule with only a positive case passes a stub that returns a finding for everything.
- Fixtures are real-shaped WordPress HTML, not a minimal tag soup: the rules are only worth what they catch on real output.
- Never weaken or delete a test to make a change pass.

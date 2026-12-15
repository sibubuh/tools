# Design

The look of sibubuh-tools as built: its tokens, layout, and components. Where a component is not built, this file says so.

## What the design has to do

The product is a report. One scan produces findings across five categories, and the reader is working through them with a deadline. Three things follow:

1. **Density over decoration.** A long findings list must stay readable. Whitespace separates groups; a row does not get extra padding to feel roomy.
2. **Severity is the first thing you see.** `critical`, `warning`, and `info` are distinguishable before you read a word, and without relying on colour alone.
3. **Evidence is quoted, never rendered.** A finding shows text from a scanned site, in a monospace block, as text. Scanned HTML is never rendered as markup. A repository test enforces this: nothing under `src/` uses `dangerouslySetInnerHTML`.

## Tokens

Defined in `src/styles.css` with Tailwind v4's CSS-first configuration. A component uses a token, never a raw hex value. No component in `src/components/` or `src/routes/` has a raw hex value.

**The palette is bubuh.id's own.** `page`, `card`, `sunken`, `ink`, `muted`, and `rule` are read off the owner's main site, a warm-paper palette (hue 70-85 in `oklch()`) rather than a neutral grey, plus `primary` and `accent`, its one cool blue accent and the pale surface a hover state turns on. The suite shares the owner's site identity instead of inventing a second one; the severity, grade, site, and diff tokens below keep their own hand-picked hex values, since nothing about their contrast or their job changed. `--radius-lg` (1rem) and `--radius-xl` (1.5rem) are bumped to match bubuh.id's own radius scale too — `rounded-xl` is what a card uses here, not Tailwind's smaller default — and every card-like surface (the tool index cards, `SiteSummary`, the site fieldsets in `ScanForm`, the authorization checkbox box in `ScanForm`/`AuditForm`, the Prettier/Minify option fieldsets) carries `shadow-card`, an `@utility` with bubuh.id's own two-layer shadow, rather than a raw `box-shadow` inlined into a component. A dense surface — the playground's source/output panes, and the performance category's "what this check cannot see" box — reads wrong at the full card radius, so those stay at `rounded-lg`. `FindingCard`, the one card repeated up to a hundred times on a report page, keeps its original `rounded-md` and `shadow-sm`: "Density over decoration" (above) rules out a heavier shadow and a bigger radius on every row of a long list.

### Severity

The one token set with real meaning. Two consumers: the severity badge and the score header.

| Token | Role | Carries meaning without colour by |
| --- | --- | --- |
| `--color-critical` | A page is broken, missing, or exposed | A filled badge and a solid left border |
| `--color-warning` | A page works but costs something | An outlined badge and a dashed left border |
| `--color-info` | A difference worth knowing, possibly deliberate | A plain label and no border |

Each has a surface variant (`-surface`) for backgrounds. Text in each colour holds at least 5.5:1 against its surface in both themes, checked during phase 6.

### Surfaces and text

- **Surfaces**: `page`, `card`, and `sunken` (quoted evidence and the diff). Three levels.
- **Text**: `ink` for primary text, `muted` for metadata, counts, and URLs, set in the interface face (`--font-sans`) at whichever role applies. A monospace family (`--font-mono`) for evidence, URLs, and the diff.
- **Rules**: `rule` for borders and dividers.

### Typography

Three families, each with a job only the others cannot do. `--font-serif` (Lora Variable, self-hosted, Latin subset, weight axis only, normal style only — no italic, matching Inter's own rule below), the display face shared with bubuh.id, carries the `text-title`, `text-heading`, and `text-body` roles: a page's own `<h1>`, a section's or a card's own name, and the prose around a report rather than inside it. `--font-sans` (Inter Variable, self-hosted, Latin subset, weight axis only — no italic, no optical-size tuning anywhere in this product) carries everything else a reader scans rather than reads: nav, labels, controls, tables, badges, evidence, counts — every role below `text-body` in this table, plus the four call sites named below that would otherwise have inherited Lora from `text-title`/`text-body` but are data or a control, not prose. `--font-mono` is unchanged, pinned to quoted evidence, URLs, and the diff. Inter ships with a metric-matched `@font-face` fallback over the local system sans (`size-adjust`, `ascent-override`, `descent-override`), so the page does not reflow when the real face finishes downloading; Lora does not (see "Known limits", below).

A role scale replaces what used to be ad hoc `text-sm`/`text-lg`/`font-semibold` combinations with no logic behind them. Seven roles, each a size and a weight a reader can tell apart without reading the words:

| Role | Used for | Face | Size | Weight | Line height |
| --- | --- | --- | --- | --- | --- |
| Display | The tool index's own hero `<h1>`, once | Serif | 2.25rem, 3rem from `sm:` | 500 | 1.1 |
| Page title | A page's own `<h1>`, and a score header's headline number | Serif | 1.75rem | 500 | 1.2 |
| Section heading | A section, a card, a fieldset, or a pane's own name (`<h2>`/`<h3>`/`<legend>`) | Serif | 1.125rem | 500 | 1.35 |
| Body | Prose a reader reads start to end: a page's subtitle, a card's description, a form's own explanation | Serif | 1rem | 400 | 1.6, capped at a 70ch measure |
| Label | A control's or a column's own name, not its data: a field label, a table header, a score tile's caption | Sans | 0.8125rem | 500 | 1.35 |
| Metadata | Counts, statuses, and dense table or list rows | Sans | 0.75–0.875rem (`text-xs`/`text-sm`) | 400 | Tailwind's default | 
| Monospace evidence | Quoted evidence, URLs, the diff | Mono | `text-sm`/`text-xs`, `--font-mono` | 400 | Tailwind's default |

Display and Page title are not the same role at two sizes: Display exists once, on the tool index's hero, where the suite introduces itself; Page title is every other page's own `<h1>` — the result page's headline, the form's own name, the report's address — and a score header's headline number besides.

A role class (`text-title`, `text-heading`, `text-body`, `text-label`) sets face, size, weight, and line height only — never colour, so a heading still carries severity, grade, or site-accent colour from its own call site. `text-display` is the one role that does not set its own size: it carries only face, weight, tracking, and `text-wrap: balance`, and composes at its one call site with Tailwind's own responsive size utilities (`text-4xl sm:text-5xl`), the same way bubuh.id builds its own hero. `text-title` and `text-heading` carry weight 500 and `text-title` a tighter `-0.02em` tracking, following bubuh.id's own `font-medium tracking-tight` display style rather than a heavier 700/600, which reads too bold in a serif at this size. Metadata and the monospace role are not new classes: they are the existing `text-muted`/`text-sm`/`text-xs`/`font-mono` combinations, named here rather than replaced, because nothing about their look was wrong.

**Four call sites override the serif back to sans**, each commented at its own call site: the score tiles' headline numerals (`ScoreHeader`, `AuditScoreHeader`, both `text-title`) and the authorization checkbox's own label (`ScanForm`, `AuditForm`, both `text-body`). A numeral is data, not prose, and Lora's tabular figures were not tuned for a score tile; a checkbox's label is a control's own name, not something a reader reads start to end.

**Decision: body moved to 16px, dense rows did not.** `typeset`'s usual 16px body floor collides with this product's first principle, "Density over decoration" — a findings list a hundred rows long has to stay small to stay scannable. So prose and descriptive copy (a page's subtitle, a tool card's description, a form's own explanation) moved to the body role's 16px; a finding's title, evidence, and suggestion, a table row, a badge, a filter link, and a status message stayed at their existing size. The split is by what the text is, not by where it sits: a findings list and a form intro can be inches apart on the same page and still take opposite sides of this line.

Numerals in the score tiles (`ScoreHeader`, `AuditScoreHeader`) and the measurement tables (`MeasurementTable`, `AspectBreakdown`, `PairTable`) carry `tabular-nums`, so a column of figures lines up.

### Sites and the diff

- **Sites**: site A and site B have one accent each (`--color-site-a`, `--color-site-b`). They are applied to the site headings, the pages table headers, and the security matrix headers. They are identity, not severity: low saturation, and never used for a finding's severity.
- **Diff**: `added` is underlined and green; `removed` is struck through and red. Both carry meaning without colour: the underline and the strike-through. A removed word is not a critical finding, and the diff uses none of the severity tokens.

### Score

The site audit's letter grade needs its own token: the severity set above is pinned to severity alone, and a grade is not a severity. `--color-good` and its `-surface` variant, a `light-dark()` pair like every other token, carry a top or near-top grade. The letter is the carrier; colour only reinforces it, the same rule the severity tokens follow.

| Grade | Tone |
| --- | --- |
| A, B | `good` |
| C | `warning` |
| D, F | `critical` |

### Icons

One set, `lucide-react`, at one stroke (2) and two sizes: 20px on the tool index cards, where an icon has to be told apart in peripheral vision across three choices, and 16px on every other control that carries one — the theme toggle's `Sun`/`Moon`, the tool index's `Search`, and the footer's `ArrowUpRight`. A report page carries none: it is text and evidence, and an icon beside a finding would compete with the severity badge, which is the one glyph on a report page that carries meaning.

The favicon is the exception to the one set: it is the product's own mark rather than a `lucide-react` glyph, and it is the only icon that appears outside the page.

An icon here never carries information on its own. Each one sits beside the name or control it belongs to and is `aria-hidden`, so a reader who cannot see it loses nothing.

### Theme

The system is still the default: `:root { color-scheme: light dark; }` and each colour is a `light-dark()` pair. A reader can now override it: `ThemeToggle` ("Components", below) puts `theme-light` or `theme-dark` on the root element, and those two classes set nothing but `color-scheme`. That is the whole mechanism — every token is already a `light-dark()` pair, so one class on the root flips the entire page, and nothing needed a second palette. The choice is remembered in `localStorage.theme`; its absence means "follow the system", the state a reader who never touches the toggle keeps forever.

The override has to be a class rather than an inline `color-scheme` style, and the reason only shows up in a release build. `light-dark()` is newer than the browsers the stylesheet is compiled for, so the build rewrites every pair into two guard variables and switches them from two places it can see in the stylesheet itself: the system's `prefers-color-scheme`, and any rule that names a single `color-scheme`. An inline style is in neither place. It still changes form controls and the scrollbar, which is why a toggle wired that way looks alive while the page keeps the system's colours — a difference invisible in development, where the pairs are left as written.

An inline script in `<head>` (`src/routes/__root.tsx`, through the route's own `head().scripts`) applies a stored override before first paint. Without it, a reader who picked dark under a light system would see the light page render and then flip, a flash this script exists solely to avoid; it runs ahead of React, wrapped in `try`/`catch` so a browser with storage disabled is not taken down, and is idempotent, since the framework re-appends a head script on the client and dedupes by its exact text.

That script is also why the `<html>` element carries `suppressHydrationWarning`. The server cannot know what a reader stored, so the markup it sends has no theme class on the root and the script has already added one by the time React arrives: the two deliberately disagree on exactly that one attribute, and without the suppression React reports a hydration mismatch on every load that has a remembered theme. It suppresses that element's own attributes and nothing inside it, which is the narrowest form the escape hatch takes.

Two browser defaults are themed rather than left as an unexamined default: a reader's own text selection (`::selection`, `ink` on `page`) and the underline offset on every link and diff segment that carries the `underline` utility. Both reuse existing tokens; neither adds a colour.

**Prettier playground screens reuse the existing token set.** The two panes and the options fieldsets use `sunken` surface and `font-mono` text from the existing catalogue, the same as the comparison tool's evidence blocks. No new token was added for this tool.

## Layout

Every page is one centred column at every width, and breakpoints only change how a row of items wraps. The tool index is the one exception: it has no column to read down, only five choices to compare, so it lays them side by side.

Every page, including the tool index, carries bubuh.id's own nav above its own content: the "SIBUBUH." wordmark on the left, linking home, and `ThemeToggle` ("Components", below) on the right — nothing else. It lives in the root shell, so it is the first focusable thing on every page and shows on a route's pending and error states too, not only its loaded one. `sticky`, not `fixed`: both stay in view while the page scrolls, but a fixed bar is out of normal flow and needs a matching offset on the body plus the entrance animation bubuh.id runs on it, and this project has no motion library. A sticky bar takes its own space on first paint and then holds the top, which is the same result for a reader and nothing to maintain. Two items fit on one row at every width this product supports, so the bar never wraps the way the earlier one-pill-per-tool row did.

Every page also carries `SiteFooter` ("Components", below) below its own content, and `<main>` wraps every route's own children in the root shell — the one landmark a report page, a form, and the tool index all now share. The body is a flex column (`flex min-h-screen flex-col`) with `<main>` taking the rest of the height (`flex-1`), so the footer sits at the foot of a short page instead of floating partway up it. A route that rendered its own `<main>` before this change (the tool index, both result pages, both playgrounds) now renders a plain `<div>` in that spot: the landmark comes from the root shell, and a `<main>` nested inside another is invalid.

The tool index's own `<h1>` ("Daily Toolkit") becomes a `text-display` hero, with its one-sentence subtitle under it, a live search field below that (see the index's search, under "Components"), then the grid. The hero and the wordmark still read as two different things — a page's own name against the suite's name — not a duplicate title; no other page carries a hero.

| Page | Width | Shape |
| --- | --- | --- |
| Tool index (`/`) | `max-w-5xl` | The hero (above), the search field with its live count line, then the tools as a grid: one column below 640px, two from 640px, three from 1024px. Five tools do not divide evenly into three columns, so the last row holds two cards when nothing is filtered out — expected, not a bug, especially under a search field that can narrow the grid to fewer cards still. Each card is a link carrying its icon beside the tool's name, one sentence on what it does, and a two-row summary of what the tool takes and what it gives, pushed to the card's foot with `mt-auto` so the summaries line up however long the sentences above them run. The summary is the card's reason for existing, and the reason the search reads it too: the reader is choosing between five tools, and that choice is settled by the input they already have. |
| WebP converter (`/webp`) | `max-w-4xl` | One column: header, a drop zone around the file input, the quality slider and "Download all" button, a totals line, then one row per file — its preview, the before and after figures, and its own download button, with a rejected file's reason sitting in that same row rather than in a separate alert. |
| Scan form (`/compare`) | `max-w-xl` | One column: the two site fieldsets, the options, the checkbox, the submit button. |
| Result (`/compare/$scanId`) | `max-w-5xl` | One column: header, score tiles, the two site cards side by side from 768px, the pages table and its diff, the security matrix, the findings list. |
| Site audit form (`/audit`) | `max-w-xl` | One column: the page address, the authorization checkbox, the submit button. |
| Site audit report (`/audit/$auditId`) | `max-w-5xl` | One column: header, the site audit score, the category tabs, the active category's panel (the measurement table for Performance, the record table for DNS, the certificate panel for SSL), the findings list. |
| Prettier playground (`/prettier`) | `max-w-6xl` | One column: header, toolbar with language picker and buttons, status messages, then two panes side by side from `md:` up and stacked on smaller screens — source pane and formatted output pane, each with a label and a monospace block. Below that, the options panel as a grid of one `<fieldset>` per group, with `items-start` to prevent short groups from stretching to the height of the tallest one. |
| Minifier (`/minify`) | `max-w-6xl` | The playground's shape, with one row added: the size bar sits between the status messages and the panes, so the saving is read before the output rather than after it. Two option groups instead of four, so the grid stops at two columns. |

There is no category sidebar and no side-by-side diff at 1280px. Both are not built. The diff is inline at every width.

## Components

Each component lives in `src/components/`. Each is a function of its props.

- **`ThemeToggle`**: the nav's override control, a fixed `h-9 w-9` circular button carrying `Sun` or `Moon` at 16px. Holds `useState<'light' | 'dark' | null>(null)` rather than resolving the theme during render, because the server can read neither `localStorage` nor `prefers-color-scheme`; a concrete icon on first paint would mismatch what the client resolves on mount, so the icon slot stays empty — at the button's fixed size, not a smaller one — until a mount effect fills it in. The accessible name walks the same three states (`"Switch colour theme"`, then `"Switch to dark mode"` or `"Switch to light mode"`), so a screen reader is never told the wrong direction mid-flight.
- **`SiteFooter`**: one line on every page, the wordmark (smaller than the nav's, same primary-coloured dot) on the left, the copyright year and a link to `bubuh.id` on the right, stacking below `sm:`. With the nav's tool pills gone (above), the wordmark — in the nav and here — is the only way left to reach another tool from inside one; a reader on `/minify` gets back to the index through it, never through the footer's own prose.
- **The tool index's search**, in `src/routes/index.tsx` rather than `src/components/` (the one exception below, since it is one page's own field, not a shared component): a `<search>` landmark around a plain `<form>` holding a live `<input type="search">` (the native `<search>` element, not `role="search"`, since Biome's own a11y rule asks for it now that one exists), filtered through the exported `filterTools(tools, query)` over a tool's name, description, takes, and gives, so a term like "WXR" or "gzipped" finds the tool through its summary even when its name does not carry the word. The count line under the field is deliberately a live region (`aria-live="polite"`), unlike the minifier's size bar (below): it is the only feedback a reader gets that typing did anything, it says one short phrase rather than a figure, and — unlike the bar, which fires on every keystroke of a two-pane editor — a short tool list changes rarely enough while typing that announcing it does not bury anything else on the page.
- **`ScanForm`**: per site, a choice of live site address or WordPress export file (WXR), with the file picked in the browser. Also the pair-by mode (path or title), the inventory source (REST then sitemap, REST only, sitemap only), and pages per site (1 to 200). The authorization checkbox states what the scan does: read-only GET requests to public pages and the paths a WordPress site publishes about itself, with no changes to either site. The submit button stays live: an unchecked box, an empty site, or a page count outside 1 to 200 is answered in the error box above the button, so the button never looks broken. The server refuses a request without the authorization too. An address typed without a scheme is read as `https://`. While the scan runs, the button reads "Reading both sites…" and a line says the result opens when both sites are read and that progress is not shown.
- **`ScoreHeader`**: five tiles, in two columns below 640px and one row from 640px: Critical, Warning, and Info counts, Pages paired, and Average similarity. The counts are text in their severity colour. The tiles are not links.
- **`SiteSummary`**: one card per site: its label, its page count, and what it was read through (REST API, sitemap, or WordPress export). A site that could not be read shows "N could not be read", which opens to the list of URLs and messages. Notices ("worth knowing") open the same way, in muted text.
- **`PairTable`**: the matched pages, one row each, with both URLs and the similarity as a link. The link sets the chosen pair in the URL, and the diff for that pair appears below the table.
- **`PairDiff`**: the word diff of one pair, inline, in a sunken monospace block. Line breaks are kept. Segments are text, never markup.
- **`SecurityMatrix`**: one row per passive check, one column per site. A failed check shows its severity badge; a check a site passes shows "Clear". A site whose home page could not be read shows "Not checked" in every row it has no finding for, so a missing check is never shown as a pass.
- **`FindingList`**: a count, then the findings. Two rows of filter links set the category and the severity in the URL, so a filtered view is linkable. The list shows 50 findings at a time, with a "Show N more" button for the rest.
- **`FindingCard`**: the severity badge, a label when one is given (the site for the comparison tool, the category for the site audit), the page URL when there is one (a link only for `http` and `https`), the title, the quoted evidence in a sunken monospace block, and the suggestion, labelled "Suggestion:". The evidence is what the site says; the suggestion is what to do. Its prop is the structural subset both tools' findings share, so one component serves both.
- **`ReportDownload`**: two buttons, "Download Markdown" and "Download JSON", in a result page's header. Each fetches a held result by id, through whichever server function the page passes in (`getReport` for a scan, `getAuditReport` for a site audit), and saves the file. The button reads "Preparing…" while it fetches, and a failure shows a line with `role="alert"`. The files use no colour; severity is written as text.
- **`AuditForm`**: one page address and the authorization checkbox, styled like `ScanForm`. The header states the audit reads one page across six categories, and what it cannot do: it never opens the page in a browser, so it cannot report a Core Web Vital. Submitting audits the page and opens its report.
- **`AuditScoreHeader`**: the site audit's score headline. The overall total and its letter grade, large. One row per category: its name, its own 0-100 score, and a bar; a category with no score yet shows "Not scored" and why instead of an empty bar. Colour reinforces the grade, it does not carry it alone: a top or near-top grade reads in the `good` token, the middle grade in `warning`, the bottom two in `critical`.
- **`AuditTabs`**: the audit's category row, one link per category the report actually scored, in the fixed order security, performance, seo, dns, ssl, domain. Each link writes `?tab=<category>` and carries a finding count; the active one carries `aria-current="true"`, styled with the same `aria-[current=true]:bg-ink aria-[current=true]:text-page` rule `FindingList`'s filter links already use. Links that set the URL, not a stateful tablist: no `role="tab"`, no keyboard handler, no client state.
- **`AspectBreakdown`**: how the Performance score was reached. One bar per weighted aspect, its weight named beside it, then the coverage lines. The coverage lines are not decoration: an aspect with no score leaves the total rather than counting as zero or full marks, and only these lines separate "no images on this page" from "the images refused to be measured". Renders inside the Performance tab's panel, above the measurement.
- **`MeasurementTable`**: the raw numbers behind the performance category's score (the final address, status, redirect hops, document time alongside the first, uncached request's time, transferred size, encoding, and how many referenced assets were measured) and the disclosure that keeps the score honest: how the measurement was taken, and what it is a lower bound of. The "this check cannot see" list is printed here, on the page, not only in `docs/`. Renders inside the Performance tab's panel.
- **`DnsRecordTable`**: the DNS tab's evidence panel, one row per record type (A, AAAA, CNAME, MX, NS, TXT, SOA). A type with records lists them in a monospace cell; a type that answered with none reads "None"; a type the resolver could not read shows its gap message instead, so a resolver failure never looks like a clean record. Renders inside the DNS tab's panel, above the findings.
- **`CertificatePanel`**: the SSL tab's evidence panel, `DnsRecordTable`'s sibling — the same table shape and tokens, over one certificate's plain facts instead of seven record types: hostname, the validity window, the subject alternative names, the negotiated protocol, and whether the chain is self-signed. Renders inside the SSL tab's panel, above the findings, and only when the handshake produced facts to show — an `http` target or a failed handshake leaves the tab with no panel, the same gap the DNS tab shows for an unaudited category.
- **`RegistrationPanel`**: the Domain expiration tab's evidence panel, `CertificatePanel`'s sibling — the same table shape and tokens, over one RDAP answer's plain facts: the expiration date and the reported statuses. Renders inside the Domain tab's panel, above the findings, and only when RDAP answered — no answer leaves the tab with no panel, the same gap the SSL tab shows for a failed handshake.
- **`AuditFindingList`**: one category's findings, worst first, already filtered to the active tab by the caller, with a count line (`aria-live="polite"`) and no filters or paging — a one-page, one-category list is short by construction. Empty reads "Nothing to fix on this page." A category the audit has not checked at all never reaches this component: the page says so instead, in the words "Nothing here is a pass", so silence is never read as a clean result.
- **`ExpiredDialog`**: what a held scan or site audit shows once its id is unknown or its one-hour TTL has passed, shared by both result routes. A native `<dialog>` rather than a hand-rolled overlay, because the browser already gives it the focus trap, the backdrop, and Esc for free. A dialog that closed to the dead static page the two routes used to render underneath would be worse than no dialog, so Esc is wired to the same redirect as the countdown and the button — all three close the dialog, and the one `close` event sends the reader home, rather than three separate places deciding to navigate. It sits centred in the viewport and no wider than 28rem, with a gutter on a narrow screen — the browser centres a modal dialog by itself, but the reset that gives every other element a predictable margin has to be undone here for it to happen.
- **`PrettierPlayground`**: the whole formatter page, and the first screen in the suite with more than one button. A toolbar carries the language `<select>`, then Copy output in the filled style every other form reserves for its one primary action, then Copy link in the bordered style, then Reset in the bordered style pushed to the far right — spacing, not colour, is what sets the destructive action apart, because the severity tokens stay pinned to severity. Copy output is the one control that goes disabled, and it does so whenever there is no output to copy, so the button never promises a clipboard write it cannot make. Status messages stack together under the toolbar rather than around the panes: a format error, then one line for the clipboard — a confirmation naming what was copied, the output or the link, or a `role="alert"` failure that tells the reader to select the text by hand — then a note in muted text when a share link grows long enough that a chat client might cut it. The confirmation clears the moment the source, the language, or an option changes, because it described an output that no longer exists.

Below them the two panes, each under its own `text-sm font-semibold` label, side by side from `md:` and stacked under it, both on `sunken` with `font-mono`; the output wraps rather than clipping, matching the textarea beside it. The source pane starts from the chosen language's own sample, deliberately unformatted so the first render already shows the tool working rather than opening on a blank page; changing the language swaps in the new sample only while the pane still holds one, so a visitor's own pasted code is never overwritten by a later pick. The output pane carries three states. Empty source reads "Nothing to format" with the way out. A format with nothing on screen yet reads `Formatting…` inside the pane, where the reader is already looking. A format that replaces a result already on screen keeps that result and moves `Formatting…` up beside the pane's label, because the stale result would otherwise be indistinguishable from a finished one — a parser is a download, and the heaviest is measured in megabytes. The options panel is a grid of one `<fieldset>` per group, holding a checkbox, a number input or a `<select>` per option, showing only what the chosen language honours, with `items-start` so a group of two does not stretch to the height of a group of nine. Each control also carries its own Prettier default beside it, read rather than hidden: muted text in the label row, in the same place and the same words for every kind of control, because a hint that appears on a number and not on the dropdown under it reads as a gap rather than a style. A choice marks its default a second time, `(default)` appended inside the `<select>`'s own option, where the reader meets it while choosing. The hint stays inside the label's accessible name rather than `aria-hidden`, because a sighted reader already gets the same fact for free by looking at the control, and hiding it would leave a screen-reader user as the only one who cannot tell stock from changed.

- **`MinifyPlayground`**: the minifier page, built on `PrettierPlayground`'s skeleton deliberately — the same toolbar order, the same two-pane split, the same three output states, the same default hints beside every control — because the two pages do opposite things to the same pasted code, and a reader who learns one should not have to learn the other. Two option groups, Minify and Output, in a two-column grid rather than four, since there are five controls instead of twenty.

  What only this page has is the size bar, one muted `tabular-nums` line between the status messages and the panes: `Original 393 B · Minified 266 B · 32% smaller · gzip 182 B`. It sits **above** the panes rather than under the output, because it is the answer the page exists to give — a reader who came to find out whether minifying is worth it should not have to scroll past the result to learn it. It is metadata rather than a headline figure for the opposite reason: the number is only ever read once per edit, and a 1.75rem percentage would out-shout the output it is describing. `tabular-nums` keeps the figures from jittering as they update on every keystroke. The gzip segment disappears rather than reading zero where `CompressionStream` is missing, and the whole line is hidden while the source pane is empty.

  The bar is deliberately **not** a live region. It changes on every keystroke, and a byte count announced each time the typist pauses would bury everything else on the page; the figures sit in the reading order right above the output, where a screen-reader user meets them on the way to it.

- **`WebpConverter`**: the whole converter page, one row per file rather than `MinifyPlayground`'s two panes, because a batch is the point: a visitor drops a dozen images and wants to see all twelve outcomes at once, not one at a time. Each row's figures — the before and after byte counts, the percent saved, the pixel dimensions — sit beside the file name as `text-sm text-muted tabular-nums` metadata, the same role the minifier's size bar fills, rather than a headline figure: a reader scanning a dozen rows is comparing them against each other, and a large number repeated on every row would out-shout the row beside it rather than help the comparison. A totals line above the list carries `role="status"` rather than a live region per row, so a screen reader announces the batch's outcome once rather than once per file. A file `rejectionFor` refuses stays in the same list, with its reason in place of its figures, rather than moving to a separate alert: a visitor who drops twelve files and gets eleven results needs to see which one did not make it, in the order they dropped it, not hunt for it in a block above or below the list.

## Lists

No virtualization library is used. A long list is capped: the findings list shows 50 at a time and a "Show more" button adds the next 50. The page pairs and the security matrix show every row; the scan caps pages per site at 200, so these lists are bounded at that size.

## States

- **No pairs**: "No pages paired. The two sites share no page addresses or titles." The diff section is absent.
- **No findings in a category**: the count line reads "0 findings" under the filter. The filter stays visible, so the reader can clear it.
- **A site that could not be read**: its card says how many URLs could not be read, with each URL and the message. The other site's findings still show.
- **An unknown or expired scan**: `ExpiredDialog` ("Components", below), subject "scan".
- **Loading a result**: "Loading the scan…".
- **Scan running**: see `ScanForm`. The page shows no progress. The request returns when the whole scan is done, so a large site waits without a bar; the form says so.
- **An unknown or expired audit**: `ExpiredDialog`, subject "audit", the same component the scan uses.
- **A page that could not be read**: the document failed outright, so the report shows the address, the message, and a link back to `/audit` — never a grade, never a score, never a failing letter. A page we could not read is not a failing page.
- **Loading an audit**: "Reading the audit…".
- **No findings in a category**: "Nothing to fix on this page."
- **No tool matches the search**: "No tools match “<query>”." plus a "Clear the search" control that empties the field. The count line above still reads "Showing 0 of 4 tools", so the live region and the empty state never disagree about what is showing.

## Known limits

- The diff and the similarity read at most 20,000 words per page. Beyond that a notice above the diff says the rest was not compared.
- The scan shows no progress while it runs. A 50-page self-scan on a local site with a 300 ms delay per request took 7 seconds.
- There is no category sidebar and no side-by-side diff.
- Lora has no metric-matched fallback the way Inter does: headings and prose reflow slightly on first paint while the woff2 downloads, since deriving one needs Georgia's published metrics, which are not in this repo.

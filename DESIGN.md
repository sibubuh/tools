# Design

The look of sibubuh-tools as built: its tokens, layout, and components. Where a component is not built, this file says so.

## What the design has to do

The product is a report. One scan produces findings across five categories, and the reader is working through them with a deadline. Three things follow:

1. **Density over decoration.** A long findings list must stay readable. Whitespace separates groups; a row does not get extra padding to feel roomy.
2. **Severity is the first thing you see.** `critical`, `warning`, and `info` are distinguishable before you read a word, and without relying on colour alone.
3. **Evidence is quoted, never rendered.** A finding shows text from a scanned site, in a monospace block, as text. Scanned HTML is never rendered as markup. A repository test enforces this: nothing under `src/` uses `dangerouslySetInnerHTML`.

## Tokens

Defined in `src/styles.css` with Tailwind v4's CSS-first configuration. A component uses a token, never a raw hex value. No component in `src/components/` or `src/routes/` has a raw hex value.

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

Two families, each with a job only the other cannot do. `--font-sans` (Inter Variable, self-hosted, Latin subset, weight axis only — no italic, no optical-size tuning anywhere in this product) carries every heading and every line of body copy; `--font-mono` is unchanged, pinned to quoted evidence, URLs, and the diff. Inter ships with a metric-matched `@font-face` fallback over the local system sans (`size-adjust`, `ascent-override`, `descent-override`), so the page does not reflow when the real face finishes downloading.

A role scale replaces what used to be ad hoc `text-sm`/`text-lg`/`font-semibold` combinations with no logic behind them. Six roles, each a size and a weight a reader can tell apart without reading the words:

| Role | Used for | Size | Weight | Line height |
| --- | --- | --- | --- | --- |
| Page title | A page's own `<h1>`, and a score header's headline number | 1.75rem | 700 | 1.2 |
| Section heading | A section, a card, a fieldset, or a pane's own name (`<h2>`/`<h3>`/`<legend>`) | 1.125rem | 600 | 1.35 |
| Body | Prose a reader reads start to end: a page's subtitle, a card's description, a form's own explanation | 1rem | 400 | 1.6, capped at a 70ch measure |
| Label | A control's or a column's own name, not its data: a field label, a table header, a score tile's caption | 0.8125rem | 500 | 1.35 |
| Metadata | Counts, statuses, and dense table or list rows | 0.75–0.875rem (`text-xs`/`text-sm`) | 400 | Tailwind's default | 
| Monospace evidence | Quoted evidence, URLs, the diff | `text-sm`/`text-xs`, `--font-mono` | 400 | Tailwind's default |

A role class (`text-title`, `text-heading`, `text-body`, `text-label`) sets size, weight, and line height only — never colour, so a heading still carries severity, grade, or site-accent colour from its own call site. Metadata and the monospace role are not new classes: they are the existing `text-muted`/`text-sm`/`text-xs`/`font-mono` combinations, named here rather than replaced, because nothing about their look was wrong.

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

One set, `lucide-react`, at one size (20px) and one stroke (2). It is used on the tool index and nowhere else: a report is text and evidence, and an icon beside a finding would compete with the severity badge, which is the one glyph on a report page that carries meaning.

An icon here never carries information on its own. Each one sits beside the name it belongs to and is `aria-hidden`, so a reader who cannot see it loses nothing. It exists to make three cards tellable apart in peripheral vision, which is the one job the names alone do slowly.

### Theme

The theme follows the system: `:root { color-scheme: light dark; }` and each colour is a `light-dark()` pair. There is no override control. A reader who wants a fixed theme sets it in the operating system.

Two browser defaults are themed rather than left as an unexamined default: a reader's own text selection (`::selection`, `ink` on `page`) and the underline offset on every link and diff segment that carries the `underline` utility. Both reuse existing tokens; neither adds a colour.

**Prettier playground screens reuse the existing token set.** The two panes and the options fieldsets use `sunken` surface and `font-mono` text from the existing catalogue, the same as the comparison tool's evidence blocks. No new token was added for this tool.

## Layout

Every page is one centred column at every width, and breakpoints only change how a row of items wraps. The tool index is the one exception: it has no column to read down, only four choices to compare, so it lays them side by side.

Every page but the tool index carries a slim bar above its own content: a single link back to the index, reading "Daily Toolkit" (its own `<h1>`), with the same horizontal padding every page's content uses so the two line up. It lives in the root shell, so it is the first focusable thing on every page and shows on a route's pending and error states too, not only its loaded one.

| Page | Width | Shape |
| --- | --- | --- |
| Tool index (`/`) | `max-w-5xl` | An `<h1>` and a one-line description, then the four tools as a grid: one column below 640px, two from 640px, four from 1024px. Four cards do not divide into three columns, so the breakpoints step 1 → 2 → 4 and every row stays full at every width. Each card is a link carrying its icon beside the tool's name, one sentence on what it does, and a two-row summary of what the tool takes and what it gives, pushed to the card's foot with `mt-auto` so the summaries line up however long the sentences above them run. The summary is the card's reason for existing: the reader is choosing between four tools, and that choice is settled by the input they already have. |
| Scan form (`/compare`) | `max-w-xl` | One column: the two site fieldsets, the options, the checkbox, the submit button. |
| Result (`/compare/$scanId`) | `max-w-5xl` | One column: header, score tiles, the two site cards side by side from 768px, the pages table and its diff, the security matrix, the findings list. |
| Site audit form (`/audit`) | `max-w-xl` | One column: the page address, the authorization checkbox, the submit button. |
| Site audit report (`/audit/$auditId`) | `max-w-5xl` | One column: header, the site audit score, the category tabs, the active category's panel (the measurement table for Performance, the record table for DNS, the certificate panel for SSL), the findings list. |
| Prettier playground (`/prettier`) | `max-w-6xl` | One column: header, toolbar with language picker and buttons, status messages, then two panes side by side from `md:` up and stacked on smaller screens — source pane and formatted output pane, each with a label and a monospace block. Below that, the options panel as a grid of one `<fieldset>` per group, with `items-start` to prevent short groups from stretching to the height of the tallest one. |
| Minifier (`/minify`) | `max-w-6xl` | The playground's shape, with one row added: the size bar sits between the status messages and the panes, so the saving is read before the output rather than after it. Two option groups instead of four, so the grid stops at two columns. |

There is no category sidebar and no side-by-side diff at 1280px. Both are not built. The diff is inline at every width.

## Components

Each component lives in `src/components/`. Each is a function of its props.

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
- **`ExpiredDialog`**: what a held scan or site audit shows once its id is unknown or its one-hour TTL has passed, shared by both result routes. A native `<dialog>` rather than a hand-rolled overlay, because the browser already gives it the focus trap, the backdrop, and Esc for free. A dialog that closed to the dead static page the two routes used to render underneath would be worse than no dialog, so Esc is wired to the same redirect as the countdown and the button — all three close the dialog, and the one `close` event sends the reader home, rather than three separate places deciding to navigate.
- **`PrettierPlayground`**: the whole formatter page, and the first screen in the suite with more than one button. A toolbar carries the language `<select>`, then Copy output in the filled style every other form reserves for its one primary action, then Copy link in the bordered style, then Reset in the bordered style pushed to the far right — spacing, not colour, is what sets the destructive action apart, because the severity tokens stay pinned to severity. Copy output is the one control that goes disabled, and it does so whenever there is no output to copy, so the button never promises a clipboard write it cannot make. Status messages stack together under the toolbar rather than around the panes: a format error, then one line for the clipboard — a confirmation naming what was copied, the output or the link, or a `role="alert"` failure that tells the reader to select the text by hand — then a note in muted text when a share link grows long enough that a chat client might cut it. The confirmation clears the moment the source, the language, or an option changes, because it described an output that no longer exists.

Below them the two panes, each under its own `text-sm font-semibold` label, side by side from `md:` and stacked under it, both on `sunken` with `font-mono`; the output wraps rather than clipping, matching the textarea beside it. The source pane starts from the chosen language's own sample, deliberately unformatted so the first render already shows the tool working rather than opening on a blank page; changing the language swaps in the new sample only while the pane still holds one, so a visitor's own pasted code is never overwritten by a later pick. The output pane carries three states. Empty source reads "Nothing to format" with the way out. A format with nothing on screen yet reads `Formatting…` inside the pane, where the reader is already looking. A format that replaces a result already on screen keeps that result and moves `Formatting…` up beside the pane's label, because the stale result would otherwise be indistinguishable from a finished one — a parser is a download, and the heaviest is measured in megabytes. The options panel is a grid of one `<fieldset>` per group, holding a checkbox, a number input or a `<select>` per option, showing only what the chosen language honours, with `items-start` so a group of two does not stretch to the height of a group of nine. Each control also carries its own Prettier default beside it, read rather than hidden: muted text in the label row, in the same place and the same words for every kind of control, because a hint that appears on a number and not on the dropdown under it reads as a gap rather than a style. A choice marks its default a second time, `(default)` appended inside the `<select>`'s own option, where the reader meets it while choosing. The hint stays inside the label's accessible name rather than `aria-hidden`, because a sighted reader already gets the same fact for free by looking at the control, and hiding it would leave a screen-reader user as the only one who cannot tell stock from changed.

- **`MinifyPlayground`**: the minifier page, built on `PrettierPlayground`'s skeleton deliberately — the same toolbar order, the same two-pane split, the same three output states, the same default hints beside every control — because the two pages do opposite things to the same pasted code, and a reader who learns one should not have to learn the other. Two option groups, Minify and Output, in a two-column grid rather than four, since there are five controls instead of twenty.

  What only this page has is the size bar, one muted `tabular-nums` line between the status messages and the panes: `Original 393 B · Minified 266 B · 32% smaller · gzip 182 B`. It sits **above** the panes rather than under the output, because it is the answer the page exists to give — a reader who came to find out whether minifying is worth it should not have to scroll past the result to learn it. It is metadata rather than a headline figure for the opposite reason: the number is only ever read once per edit, and a 1.75rem percentage would out-shout the output it is describing. `tabular-nums` keeps the figures from jittering as they update on every keystroke. The gzip segment disappears rather than reading zero where `CompressionStream` is missing, and the whole line is hidden while the source pane is empty.

  The bar is deliberately **not** a live region. It changes on every keystroke, and a byte count announced each time the typist pauses would bury everything else on the page; the figures sit in the reading order right above the output, where a screen-reader user meets them on the way to it.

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

## Known limits

- The diff and the similarity read at most 20,000 words per page. Beyond that a notice above the diff says the rest was not compared.
- The scan shows no progress while it runs. A 50-page self-scan on a local site with a 300 ms delay per request took 7 seconds.
- There is no dark-mode override, no category sidebar, and no side-by-side diff.

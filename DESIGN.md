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
- **Text**: `ink` for primary text, `muted` for metadata, counts, and URLs. A monospace family (`--font-mono`) for evidence, URLs, and the diff.
- **Rules**: `rule` for borders and dividers.

### Sites and the diff

- **Sites**: site A and site B have one accent each (`--color-site-a`, `--color-site-b`). They are applied to the site headings, the pages table headers, and the security matrix headers. They are identity, not severity: low saturation, and never used for a finding's severity.
- **Diff**: `added` is underlined and green; `removed` is struck through and red. Both carry meaning without colour: the underline and the strike-through. A removed word is not a critical finding, and the diff uses none of the severity tokens.

### Theme

The theme follows the system: `:root { color-scheme: light dark; }` and each colour is a `light-dark()` pair. There is no override control. A reader who wants a fixed theme sets it in the operating system.

## Layout

The layout is one centred column at every width. Breakpoints only change how a row of items wraps.

| Page | Width | Shape |
| --- | --- | --- |
| Tool index (`/`) | `max-w-xl` | One column: an `<h1>`, a one-line description, then one card per tool, each a link with the tool's name and one sentence on what it does. |
| Scan form (`/compare`) | `max-w-xl` | One column: the two site fieldsets, the options, the checkbox, the submit button. |
| Result (`/compare/$scanId`) | `max-w-5xl` | One column: header, score tiles, the two site cards side by side from 768px, the pages table and its diff, the security matrix, the findings list. |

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
- **`FindingCard`**: the severity badge, the site, the page URL when there is one (a link only for `http` and `https`), the title, the quoted evidence in a sunken monospace block, and the suggestion, labelled "Suggestion:". The evidence is what the site says; the suggestion is what to do.
- **`ReportDownload`**: two buttons in the scan header, "Download Markdown" and "Download JSON". Each fetches the held result through `getReport` and saves the file. The button reads "Preparing…" while it fetches, and a failure shows a line with `role="alert"`. The files use no colour; severity is written as text.

## Lists

No virtualization library is used. A long list is capped: the findings list shows 50 at a time and a "Show more" button adds the next 50. The page pairs and the security matrix show every row; the scan caps pages per site at 200, so these lists are bounded at that size.

## States

- **No pairs**: "No pages paired. The two sites share no page addresses or titles." The diff section is absent.
- **No findings in a category**: the count line reads "0 findings" under the filter. The filter stays visible, so the reader can clear it.
- **A site that could not be read**: its card says how many URLs could not be read, with each URL and the message. The other site's findings still show.
- **An unknown or expired scan**: "This scan is unknown or has expired." Results are kept for an hour.
- **Loading a result**: "Loading the scan…".
- **Scan running**: see `ScanForm`. The page shows no progress. The request returns when the whole scan is done, so a large site waits without a bar; the form says so.

## Known limits

- The diff and the similarity read at most 20,000 words per page. Beyond that a notice above the diff says the rest was not compared.
- The scan shows no progress while it runs. A 50-page self-scan on a local site with a 300 ms delay per request took 7 seconds.
- There is no dark-mode override, no category sidebar, and no side-by-side diff.

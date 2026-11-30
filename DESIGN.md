# Design

The look of sibubuh-tools: its tokens, layout, and components.

> **Not built yet.** The application does not exist. This file is the design direction `plan-00001` builds against; the phase that lands the first screens rewrites it from what shipped.

## What the design has to do

The product is a report. One scan produces hundreds of findings across five categories, and the reader is working through them with a deadline. Three things follow:

1. **Density over decoration.** A hundred rows on one screen must stay readable. Whitespace is spent on separating groups, not on making each row feel spacious.
2. **Severity is the first thing you see.** `critical`, `warning`, and `info` must be distinguishable before you read a word, and distinguishable without relying on colour alone.
3. **Evidence is quoted, never rendered.** A finding shows text from a scanned site. It is shown as text, in a monospace block, escaped. Never as markup (`typescript.md`, "Parsing untrusted markup").

## Tokens

Defined in `src/styles.css` with Tailwind v4's CSS-first configuration. A component uses a token; never a raw hex value, never an arbitrary value where a scale step fits.

### Severity

The one token set with real meaning. Three consumers share it: the badge, the score card, and the Markdown report.

| Token | Role | Carries meaning without colour by |
| --- | --- | --- |
| `--color-critical` | A page is broken, missing, or exposed | A filled badge and a solid left border |
| `--color-warning` | A page works but costs something | An outlined badge and a dashed left border |
| `--color-info` | A difference worth knowing, possibly deliberate | A plain label and no border |

Each has a surface variant for the badge background and a text variant that holds contrast on it. Both themes keep at least 4.5:1 on body text and 3:1 on the borders.

### The rest

- **Surfaces**: page, card, and a sunken surface for quoted evidence. Three levels, no more.
- **Text**: primary, secondary (metadata, counts, URLs), and a monospace family for evidence, URLs, and diffs.
- **Sites**: site A and site B get one accent each, used consistently in the diff view, the match table, and the security matrix. They are identity, not severity — low saturation, never competing with the severity colours.
- **Diff**: added and removed, which must read as different from `critical` and `info`. A removed line is not a critical finding.

Light and dark both ship; the theme follows the system and is overridable.

## Layout

| Breakpoint | Shape |
| --- | --- |
| Under 768px | One column. The scan form stacks; findings are cards; the diff view switches from side-by-side to stacked, A above B. |
| 768px and up | The result page is a fixed category sidebar and a scrolling findings pane. |
| 1280px and up | The diff view gets true side-by-side columns with aligned rows. |

The scan form is a single centred column at every width. It is three fields and a checkbox; it does not need a layout.

## Components

- **Scan form** — two URL fields, the match mode, the source, the page cap, the WXR upload, and the authorization checkbox. The checkbox is not fine print: it states what the scan will do, and the submit button is disabled until it is checked.
- **Score header** — one tile per category with its finding counts by severity. Each tile is a link to that category's tab. This is the first thing the reader sees and often the only thing they read.
- **Finding card** — severity badge, the page URL, the title, the quoted evidence in a sunken monospace block, and the suggestion. The suggestion is visually distinct from the evidence: one is what is, the other is what to do.
- **Finding list** — a filterable, virtualized list of cards. Filters are in the URL so a finding is linkable.
- **Diff view** — a matched pair, side by side, with the similarity percentage in the header and changed segments marked inline. Text only.
- **Security matrix** — one row per check, two columns for the two sites, a pass or fail mark in each. The one place in the product where a table beats a list, because every row has the same two values.
- **Empty and partial states** — "no findings in this category" and "this site could not be read" are designed states, not blank space. A partial scan says which part is missing (`PRODUCT.md`, "Honest about what it did not see").

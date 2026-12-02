# Correctness and finding quality

What to look for when auditing whether the code does what the decisions say, and whether its output is worth reading.

## Correctness

### Against the decisions

- Every behaviour `architecture.md` records: does the code still do it? A decision that drifted is a defect of the change that drifted, not a new decision.
- Every contract in `typescript.md`: `src/lib/**` pure, server functions validating input first, findings carrying a non-generic suggestion.
- A shortcut recorded in a plan is not a finding. A shortcut whose stated limit has been passed is.

### What a real WordPress site serves

The common wrong assumption in this codebase is that WordPress behaves as documented. Check each of these against a fixture:

- The REST API is disabled, or returns 401, or is namespaced behind a prefix that is not `/wp-json/`.
- `X-WP-TotalPages` is absent (a cache stripped it), or lies.
- The sitemap is at a plugin's path, is a sitemap index two levels deep, or is gzipped.
- A page serves `<link rel="canonical">` more than once, or none.
- A post's `content.rendered` is empty because the site builds its pages with a page builder that renders client-side.
- A URL in the sitemap differs from the URL the site redirects to (trailing slash, `www`, protocol).
- HTML is not UTF-8, or declares UTF-8 and is not.

### Edge cases in the comparison

- Zero pages on one side. One page on each side. One side a strict subset of the other.
- Two pages with the same title on one site (fuzzy matching must not pair both to one page).
- A page matched to itself in a self-scan: similarity must be 100%, not 99-point-something from a timestamp in the footer.
- A page whose text is one word, or 200,000 words.
- Non-ASCII slugs, percent-encoded paths, and a path that differs only in case.

### Error paths

- Does one site failing still produce the other site's findings?
- Is every failed URL recorded on the snapshot's `errors`, or does a `catch` swallow it?
- Does a timeout look different from a 404 in the report? It should: one is the scan's fault.

## Finding quality

The product is a list of findings. An audit of this codebase that ignores the output quality has audited half of it.

For a sample of at least 20 findings from a real scan, check each:

| Check | A failure looks like |
| --- | --- |
| Is it true? | The rule fired on correct content (see `issue-example.md`: reduplication, decimal separators) |
| Is the evidence there? | `detail` says "found in page content" instead of quoting the text and its position |
| Is the suggestion actionable? | "Improve the meta description" instead of "Description is 38 characters; write 120-160, e.g. …" |
| Does severity match impact? | A missing `og:image` marked `critical`; a page returning 500 marked `info` |
| Is it deduplicated? | The same site-wide problem reported once per page, 50 times |
| Is `id` stable? | Two scans of an unchanged site produce different ids, so nothing can be compared |
| Is it the user's problem? | A finding about a WordPress core default the user cannot change |

Measure and record the false-positive rate per category. It is the single number that predicts whether anyone keeps using the tool.

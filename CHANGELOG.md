# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- The comparison tool moved from `/` to `/compare`; `/` is now an index of the tools in this suite.
- The tool index lays its five tools side by side from 768px up, each with an icon and a summary of what it takes and what it gives, so the choice between them can be made without opening one.
- The interface now sets its own type: Inter Variable, self-hosted, carries every heading and every line of body copy, with a metric-matched fallback so the page does not reflow while it loads. A six-role scale (page title, section heading, body, label, metadata, and the existing monospace evidence) replaces the ad hoc `text-sm`/`text-lg`/`font-semibold` combinations that used to carry the whole interface at one size. Prose and descriptive copy moved to 16px; a finding's own content, a table row, a badge, and a status message stayed at their existing size, so a long findings list stays as scannable as before. Numerals in the score tiles and the measurement tables now line up in their columns (`tabular-nums`). Text selection and the underline offset on links are themed with the product's own tokens.
- The look now matches bubuh.id, the owner's own site: its warm-paper palette and blue accent, its bumped card radius and two-layer card shadow, and Lora Variable (self-hosted) for every page title, section heading, and line of body prose, with Inter kept for nav, labels, controls, tables, badges, and evidence. A numeral in a score tile and a checkbox's own label stay in Inter, since neither is prose.
- The nav's one pill per tool comes out, leaving only the "SIBUBUH." wordmark and a light/dark theme toggle; reaching another tool from inside one now goes through the wordmark back to the index.
- The tool index's grid steps to three columns (`sm:grid-cols-2 lg:grid-cols-3`) instead of four, so the last row holds two cards when every tool is showing.

### Added

- Compare two WordPress sites from a live address or a WordPress export (WXR), with the page inventory from the REST API, the sitemap, or the export.
- Five categories of findings: content, links, typos, SEO, and security, each with its evidence quoted and a suggested fix.
- A result page with a score header, the two sites, the matched pages with a word diff, a security matrix, and filters for category and severity.
- Download a scan's findings as Markdown or JSON.
- Documentation for each category, in `docs/`, and a page for calling the tools from an agent over MCP: what each tool takes, the limits that bind the two that read a site, why neither belongs on a permission allowlist, and what the MCP surface deliberately does not offer.
- A site audit (`/audit`) for one page, scored across six categories (security, performance, SEO, DNS lookup, SSL, and domain expiration); the performance category measures server response time, weight, delivery, and images within a fixed request budget, and reports findings for each.
- An overall audit score, 0 to 100 with a letter grade, weighted across the categories that could be measured; an unmeasured category is left out of the total rather than scored as zero or full marks.
- Download a site audit's findings as Markdown or JSON.
- A Prettier playground (`/prettier`) that formats a pasted snippet in sixteen languages, with every Prettier option the language honours, and a link that carries the code and the changed options in its hash; it runs entirely in the browser, so nothing typed into it reaches a server. Each option shows its own Prettier default next to the control, so a changed option is visible without pressing Reset. Each language opens with its own short, deliberately unformatted sample, and changing the language never overwrites code you have already typed or pasted.
- A minifier (`/minify`) that shrinks a pasted CSS or JavaScript snippet, with five controls (whitespace, identifiers, syntax, target, and legal comments) and a link that carries the code and the changed options in its hash; it runs entirely in the browser, so nothing typed into it reaches a server. A size readout reports the original and minified byte counts, the percentage saved, and the gzipped size. Each language opens with its own long, deliberately unminified sample, and changing the language never overwrites code you have already typed or pasted.
- A WebP converter (`/webp`) that converts one or more dropped images to WebP, with a quality slider and a size readout per file reporting the original and converted byte counts, the percentage saved, and the image's pixel dimensions; it runs entirely in the browser, so no image reaches a server. A file it cannot convert (an unsupported type, or one over the 25 MB limit) stays in the same list with its reason, and the rest of the batch still converts. "Download all" saves every converted file; each row also downloads on its own.
- A QR code generator (`/qr`) that turns a pasted list of lines into a QR code each, one per non-blank line with no cap on how many, with an error-correction control (Low, Medium, Quartile, or High) and a PNG size control (256, 512, or 1024 pixels); it runs entirely in the browser, so nothing typed into it reaches a server. Each row shows the code's version and its module count, and a line too long to encode at the chosen level stays in the same list with its own message, while the rest of the batch still encodes. "Download all" saves every encoded code as SVG or PNG; each row also downloads its own code either way.
- Build a deployable Node server bundle in place of a Cloudflare Worker (`server/node-server.mjs`, run locally with `pnpm start:node`); the SSL scanner category is not available on the Worker that remains the hosted deployment today, and is left out of a hosted audit's report, the same way any other unmeasured category is.
- A nav at the top of every page, including the index: the "SIBUBUH." wordmark, linking home, and a theme toggle.
- An MCP server, so the tools in this suite can be called from Claude Code and other MCP clients over stdio (`pnpm build:mcp`, then `node dist/mcp/server.js`). It exposes four tools: `format_code` and `minify_code`, which run entirely on your own machine, and `audit_site` and `compare_sites`, which read sites over the network under the same limits the web tools use. The two that reach the network ask for the same authorization the forms do, scan fewer pages than the forms allow, run one at a time, and are hidden entirely while the private-host development flag is set; leave them off your client's permission allowlist so every call stops and asks you first. What a scanned site writes comes back clearly marked as the site's own words, so an agent reading the report treats it as evidence rather than as something to act on.
- An expired scan or site audit opens a dialog naming what expired and counts down to the tool index, instead of a dead-end page.
- A light/dark theme toggle, remembered across visits; the system theme stays the default until a reader picks one, and the pick applies before the page's first paint so there is no flash of the other theme.
- A search field on the tool index that filters the tools live by name, description, takes, and gives, with a count of what is showing.
- A one-line footer on every page: the "SIBUBUH." wordmark and a link to bubuh.id.
- A favicon, so a tab holding one of these tools carries the product's own mark instead of the browser's blank default.

### Fixed

- The audit and compare pages work again when the app is run from source. Adding the MCP server put the code that reads a site within reach of the browser, where the parts of it that resolve DNS and read certificates cannot run at all; the page stopped responding to anything, so the audit button appeared to do nothing and the theme toggle sat blank. The published site was never affected.
- Submitting the audit or the scan form before the page has finished loading no longer throws the form away. Until then the browser handled the submit itself, which reloaded the same page with an empty query string and lost the address that had just been typed, with nothing on screen to say why. The button now waits for the page to be ready before it can be pressed.
- A site audit no longer fails outright when its TLS handshake or its DNS lookup cannot even start (an option a runtime's `node:tls` or `node:dns` shim does not support); the SSL or DNS category is left out of the report instead, the way an unreachable one already was.

### Security

- Scans are read-only: `GET` and `HEAD` only, with requests to private and loopback addresses refused.
- Each scan asks for confirmation that the owner is authorized to scan both sites, and the server refuses a scan without it.

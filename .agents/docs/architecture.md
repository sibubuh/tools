# Architecture

updated: 2026-12-09T11:40:00+07:00

Decision records, approved deviations, and pending decisions. A behaviour change lands its record here in the same commit (`rules.md`, "Where a fact lives"). A record says what was decided, when, by whom, what it costs, and what was rejected.

## Decision: the agent system is ported from fmc, not invented (owner, 2026-11-30)

`AGENTS.md`, the `.agents/docs/` ledger, the `.claude/agents/` roster, and the `agent-docs`, `deep-audit`, and `ship` skills come from <https://github.com/riipandi/fmc>, read on 2026-11-30. fmc is a Rust terminal application; every Rust- and terminal-specific rule was replaced rather than copied.

What changed in the port:

- `rust.md` became `typescript.md`; the `rust-verify-harden` skill was dropped, its job split between `shape.md` ("Commands") and the global `security-review` skill.
- `cargo` gates became `pnpm verify`; the rustfmt hook became a Biome hook.
- fmc's defining safety contract is **"Writes are bounded"** (it writes to the user's files). This project's is **"The network boundary"** (it reads sites it does not own). Same role in the document, different subject.
- The `handoff` skill was not ported: `agent-docs` already defines the handover shape, and the skill is glue. Add it when a session needs a compaction.
- Model ids follow this environment (`claude-opus-5`, `claude-sonnet-5`, `claude-haiku-4-5-20251001`); fmc's frontmatter names a newer scheme that does not resolve here.

Rejected: writing a minimal `CLAUDE.md` instead. It loses the ledger, which is the part that makes a multi-session project reviewable.

## Decision: the tool is fullstack, not a browser-only SPA (owner, 2026-11-30)

Scanning runs on the server. Two reasons, either sufficient: a browser cannot fetch an arbitrary third-party site (CORS), and the security checks need raw response headers, which `fetch` in a browser will not hand over.

Rejected: a client-only SPA (works only against sites that opt into CORS, so most scans fail); an SPA plus a separate proxy service (two deploy targets for no gain, since TanStack Start already runs a server).

## Decision: three data sources, with `auto` preferring the REST API (owner, 2026-11-30)

A site is inventoried from the WP REST API, falling back to its sitemap; each inventoried URL is then fetched as HTML, because the REST API carries no `<head>` metadata and SEO comparison is half the product. A WXR export replaces both for an offline scan.

Cost: a scan is two passes, so it is slower than a REST-only inventory, and the page count is capped to keep it polite.

Rejected: REST only (no SEO data); crawl only (slower, and loses the structured post type and modification date); a headless browser (a scan would need to run JavaScript on an untrusted site, which the network boundary forbids).

## Decision: typo detection is heuristic, with no dictionary and no model (owner, 2026-11-30)

The typo rules look for patterns that are wrong regardless of language: doubled words, doubled punctuation, spacing around punctuation, mojibake, leftover shortcodes, visible entities, and placeholder copy.

Cost: a genuine misspelling of a correctly spaced word is not caught.

Rejected: a Hunspell dictionary (false positives on every brand and product name, in a bilingual Indonesian and English corpus); an LLM pass (accurate, but it needs an API key and a per-scan cost, and it sends a client's content to a third party — which the owner has not authorized).

## Decision: both page-matching modes ship (owner, 2026-11-30)

`strict` matches by normalized pathname, for staging against production. `fuzzy` matches by title similarity, for a site against a competitor. The mode is the owner's choice on the scan form, because the tool cannot tell the two situations apart reliably.

Rejected: picking the mode automatically from the overlap of the two path sets. It guesses wrong exactly when the two sites are a redesign of each other, which is the case the owner cares most about.

## Decision: a scan result lives in memory, keyed by id (owner, 2026-11-30)

`src/server/store.ts` holds results in a `Map`. A result lives for one hour (`SCAN_TTL_MS`), and at most 20 are held (`MAX_SCANS`); when a new scan would exceed that, the oldest is evicted. The id is `crypto.randomUUID()`, so it cannot be guessed, and the scan id is in the URL, so a result is linkable for as long as it is held.

Cost: a restart loses every result, and a result cannot be shared across instances. Accepted while the tool runs as one process; the upgrade to SQLite is recorded as a shortcut in `plan-00001`.

Rejected: a database (nothing needs to outlive a session yet); the browser's storage (a result can be megabytes of page text, and the server produced it anyway).

## Decision: the fetcher refuses private and loopback addresses by default, with a development flag (owner, 2026-11-30)

### Context

The tool takes a URL from the user and requests it from the server. That is server-side request forgery by design, and the URL is attacker-controlled: a scanned site can redirect the fetch anywhere it can reach. The dangerous targets are the ones a server can reach and the internet cannot: loopback services, private networks, and cloud instance metadata at `169.254.169.254`, which hands out credentials to anything that asks.

A public hostname can also resolve to a private address, so a check on the literal string of the URL is not enough. And a developer legitimately points the tool at a staging site on `http://localhost:8080`, so a refusal with no way out would make the tool useless for the case the owner cares about.

### Decision

`src/server/http.ts` enforces these, each as a refusal in code:

- **Scheme.** Only `http` and `https`. `file:`, `data:`, `ftp:`, and every other scheme are refused before a request.
- **Credentials.** A URL carrying a username or password is refused.
- **Addresses.** Loopback (`127.0.0.0/8`, `::1`, the name `localhost`), private (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `fc00::/7`), and link-local (`169.254.0.0/16`, `fe80::/10`) are refused. The fetcher also refuses `0.0.0.0/8` and `::`, which Linux and macOS treat as "this host".
- **Resolution.** A hostname is resolved with `node:dns` (`lookup`, all addresses) and every resolved address is checked. A literal IP is checked directly. An address the parser cannot read is refused.
- **The development flag.** `SIBUBUH_ALLOW_PRIVATE_HOSTS=1` lifts the address check for the initial target only. The scheme and credential refusals still apply.
- **Redirects are checked on every hop.** The flag does not reach them. A redirect to a private or loopback address is refused even when the flag is set, because the flag describes where the owner points the tool, not where a third-party site can send it.
- **The scanned site.** A redirect that leaves the site is recorded and not followed. "The site" is the same port as the initial URL; the same host, or the host with or without a leading `www.` (`hogwarts.test` and `www.hogwarts.test` are one site, the normal WordPress setup); and the scheme equal or upgraded from `http` to `https`. A downgrade to `http` leaves the site, and so does any other host, a sibling subdomain such as `cdn.` included.

### Consequences

- One extra DNS lookup per request to a hostname, including each redirect hop. A scan of 50 pages on one host therefore does 50 extra lookups. The cost is a few milliseconds per lookup on a warm resolver, and the lookup runs inside the 10s timeout. A cache is the next step if a live run shows the lookups matter.
- **DNS rebinding is accepted, not closed (owner, 2026-11-30).** The address check and the request are two steps. A resolver that answers a public address for the check and a private address for the connection is not caught. Closing it needs the connection pinned to the checked address, which `fetch` does not expose without a dispatcher package, and `undici` is not approved. The owner accepts the gap because of who can exploit it. The tool runs as a process its owner starts, pointed at sites that owner chose. Rebinding needs an attacker who already controls the DNS answer for a host the owner typed, which is a worse position than the attack the guard exists to stop: an ordinary scanned site redirecting the fetch at cloud metadata. That attack is closed. **Named trigger:** the trade flips if R-4, the deployment target (`roadmap-00001`), lands as a public deployment with a form strangers can submit. At that point the connection is pinned, through an approved dispatcher package. The gap is recorded as a shortcut in `plan-00001`, with this trigger. **The trigger has fired (owner, 2026-12-04).** Cloudflare Workers landing as this project's deployment target makes `tools.bukhori.workers.dev/audit` and `/compare` exactly the public form strangers can submit that the trigger named; the gap is now live, not merely accepted-in-principle, recorded as `issue-00006`.
- The flag is a process environment variable, read once when the fetcher is created. It is not a request parameter, so a caller cannot set it per scan.
- A dev run with the flag cannot be used to scan a third-party site that redirects to a private address. That is the intended trade.
- **The `www.` rule covers the setup that exists, and no more.** Registrable-domain (eTLD+1) matching was rejected: it needs a public suffix list, a dependency and a data file to keep current, to buy a case nobody has reported. A site whose canonical host is a different name entirely (a CDN, a second domain) is recorded and not followed; the owner scans that host directly. Trigger to revisit: a reported site whose entry point and canonical host differ by more than `www.`.

### Rejected alternatives

- **Allow every address, with only a scheme check.** It is simpler and lets a developer scan `localhost` with no flag. It also makes the tool a proxy to the server's own network: any scanned page can redirect the fetch to `169.254.169.254` and read the instance's metadata back through the report. The owner turned it down.
- **Refuse private addresses with no escape hatch at all.** It closes the same hole with no exception, but it makes the tool unusable for a developer comparing a staging site on `localhost`, the case the owner named. The owner turned it down; the flag scoped to the initial target keeps the protection for every third-party site.
- **Pinning the connection now, with `undici`.** It closes rebinding, but `undici` is not approved (`rules.md`, "Dependencies"), and the exposure it closes is the one the owner accepted above. Revisit at the trigger named in the Consequences.

## Decision: a live page is a body plus a head, and a read reports notices apart from errors (owner, 2026-11-30)

### Context

Phase 3 reads a site through three adapters. Each one reads a different subset of a page: REST gives a title and a date, the sitemap gives a URL, HTML gives a head and a body, and a WXR export gives a body with no head. The domain types had to say which fields exist for which source, and the adapters had to report two kinds of trouble that look alike: a page that could not be read, and a page that was read with something missing.

### Decision

- **The page types split by what a source can give.** `PageRef` is the inventory's view (url, path, title, modified date). `PageBody` is the visible content. `PageRecord` is a `PageRef` with a body, and it is what a WXR export yields. `LivePage` adds `status` and `head` (`PageHead`), and only a live page has them. A WXR snapshot therefore has no head, and the type says so.
- **`canonicals` is a list.** Zero and two canonicals are both SEO findings, and a single string would hide the difference. The list is kept as found; the comparison decides what to report.
- **Errors and notices are separate.** `errors` (`ScanError`) means "could not read": a URL that failed, an inventory that was not available. `notices` (`ScanNotice`) means "read, but worth knowing": a missing `X-WP-TotalPages`, a REST API that fell back to the sitemap, a windows-1252 page labelled UTF-8, a page with no visible text. A live snapshot and a WXR snapshot both carry the two. A WXR notice has no page to point at, so its `url` is `(export)`.
- **Pagination reads the header, and does not trust its absence.** `X-WP-TotalPages` drives the loop when it is a whole number. When it is missing or not a number, the loop reads until a short page (fewer than 100 items), and records a notice. The reader never treats `Number(null)` as a count.
- **Only published posts and pages are read from a WXR export, and every item not read is counted in a notice.** Drafts, attachments, menu items, and other types are grouped by reason (for example `2 item(s) not read: draft post`), so the report says what the export held. The comparison is of what the public can see, and a draft is not public.
- **Archive pages are not read: authors, categories, and tags.** WordPress generates these from user accounts and from lists of recent posts, so no one wrote them. Their text diff reports that the site published something on every scan, and a deleted category is rare and visible by other means. The archive sitemaps (`wp-sitemap-users-N.xml`, `wp-sitemap-taxonomies-category-N.xml`, `wp-sitemap-taxonomies-post_tag-N.xml`) are never fetched, and a `/author/`, `/category/`, or `/tag/` URL in the inventory is skipped with one count notice per site. The path check covers WordPress's default bases only; a site with a custom base is caught by its sitemap alone. Date archives are not excluded: core does not list them in the sitemap. **Reversal trigger:** an owner reports that they need archive pages compared; then this bullet and the sitemap skip change together.
- **The page cap is reported at the inventory.** The REST reader and the sitemap reader stop at `maxPages`. The readers are asked for one entry more than the cap. When that entry exists, the inventory was cut and the snapshot says more pages exist and were not listed; an inventory of exactly the cap says nothing. A WXR export is parsed whole, so its cap reports the exact count of pages beyond it.
- **The XML parser refuses a document type declaration in the prolog.** An entity declaration is how XXE and entity expansion reach a parser, and no WordPress sitemap or export carries one. The check reads only the prolog, so a `<!DOCTYPE` inside a CDATA code sample of a post is not refused. An export over 20 MiB (measured in UTF-8 bytes) is refused before parsing. A gzipped sitemap is decompressed under a 10 MiB output cap.
- **Sitemap discovery is bounded.** The three candidate paths are tried in order and the first that parses wins. An index may nest two levels, and a child sitemap on another host is recorded and not read. At most 20 sitemap files are fetched for one site.
- **Entities are decoded once, and the charset is honoured.** The charset comes from the `Content-Type` header, else a `<meta charset>` sniffed from the first 2 KiB. UTF-8 is decoded strictly; a page that declares UTF-8 and is not is read as windows-1252 with a notice, rather than showing replacement characters.
- **The fetch outcome carries the response headers.** `FetchOutcome` gains `headers` (lower-case names). The pagination header needs them. The security checks of phase 4 will read them too.

### Consequences

- `PageBody.text` keeps block boundaries as newlines, and a rule that matches across a line break is asserting that two separate blocks are one sentence. So `<h2>Tentang Kami</h2><p>Kami adalah ...` reads as two lines, and the repeated-word rule matches only within a line. A source line break inside a paragraph is a space, not a block break. Word count is unaffected: it splits on any whitespace.
- Link arrays are absolute URLs and are not deduplicated. The header navigation appears in every page's links; the comparison decides what to do with repetition.
- `LiveSnapshot.source` is `'rest' | 'sitemap' | null`. `null` means neither inventory could be read, and the errors say why.

### Rejected alternatives

- **One page type with optional head fields.** It lets a WXR page carry a head by mistake, and every reader would test for `undefined`. The split keeps the mistake out of the type.
- **Canonical as one string, the first one found.** It hides the duplicate. A duplicate canonical is a finding the owner asked for.
- **Parsing the export with entity expansion on.** Billion-laughs input expands in memory before any size check runs. The refusal is cheaper and does not depend on the parser's limits.

## Decision: the passive checks ask a fixed list of questions, and report a secret by location (owner, 2026-11-30)

### Context

Phase 4 adds the security checks: response headers, version disclosure, user enumeration, XML-RPC, directory listing, exposed files, and plugin and theme versions. The network boundary allows only what a site publishes about itself and a fixed list of well-known exposed files. The checks must be unable to probe beyond that list, and a secret a site leaks must not be copied into the report.

### Decision

- **The probe list is fixed and counted.** A scan makes 11 requests for security: the home page, its plain-http address, `readme.html`, `/wp-json/wp/v2/users`, `/?author=1`, `/xmlrpc.php`, `/wp-content/uploads/`, and four exposed files (`/.env`, `/.git/HEAD`, `/wp-config.php.bak`, `/wp-content/debug.log`). Every request is a `GET`, and no path is built from site content.
- **An exposed file counts only when its body matches a signature.** A catch-all page that answers 200 to every path is not a finding. A status alone is not enough evidence.
- **A missing header is warning or info, never critical.** HSTS and CSP are warning; the other four are info. HSTS is checked only on an https site, since browsers ignore it over http.
- **An unreachable plain-http address is no finding and no error.** A site that is https only is a correct site. A plain-http answer that does not redirect to https is critical: every login on that site crosses the network in the clear, which is the most important line of the report.
- **A secret is reported by its line and its kind, never its value.** Secrets are looked for in the home page and in each exposed file that matched. Private keys, AWS key IDs, and database passwords are critical; a generic API key or token is warning. Finding ids name the page and the line, so two scans compare.
- **Plugin and theme versions are inventory.** They come from the `?ver=` of the home page's own asset URLs. The finding says the version and asks the owner to compare it; it never says a version is vulnerable (see "Pending decisions").
- **A transport failure is an error entry.** Each probe that cannot be read is recorded on `errors` and the other checks still run.

### Consequences

- `checkSecurity` takes the site label (`a` or `b`) from its caller, because a `Finding` names its site and the snapshot does not. `fetchSite` does not call it; `readSide` in `src/server/scan.ts` calls it after `fetchSite`, with the label of the side it is reading (plan-00001, phase 6).
- The checks request the home page again, because the page reader does not keep response headers. One extra request per site is the cost.

### Rejected alternatives

- **Reporting an exposed file by its status alone.** Most WordPress hosts answer 200 to any path with an error page, and each would be reported as exposed. The owner stops reading a report with false positives.
- **Copying the matched line into the finding.** The line is the secret. The finding names the line number and the kind, and the owner reads the value in the file.
- **Probing version-specific paths for known vulnerabilities.** It is a check beyond what the site publishes, and the vulnerability question is a pending decision.
- **A site the checks did not read is "Not checked", never "Clear".** `checkSecurity` reports whether the home page answered (`read`), and the snapshot carries it as `securityRead`. The matrix shows "Clear" only for a checked site. A WXR export has no checks, so both its cells read "Not checked". The silence of a check that never ran is not a pass.

## Decision: the comparison is five pure rule families over a matched pair (phase 5, confirmed by the owner)

### Context

Phase 5 turns two read snapshots into findings. `PRODUCT.md` ranks a low false-positive rate above coverage, and the deep-audit "Finding quality" table names the failures a user stops trusting: a rule that fires on correct copy, a site-wide problem reported once per page, an id that changes between two scans of the same site. Each rule below was chosen against that table, not against what a checker could find.

### Decision

- **Pairing.** Strict pairs by normalised path: percent-decoded, NFC, lower-case, trailing slash ignored. Fuzzy pairs by title: Dice over title bigrams, a pair at 0.6 or more, greedy best-first with ties broken on the URLs, so the order the inventory arrived in changes nothing. A page pairs at most once; a title with no bigram never pairs by title.
- **Findings per site-wide problem.** A problem the whole site shares is one finding that names the pages (ten listed, then "and N more"): duplicate paths, duplicate titles or descriptions, a missing title, description or canonical, a missing language. A problem with one page is that page's finding.
- **Ids.** `<category>.<rule>.<site>` for a site-wide finding, `<category>.<rule>.<site>.<page slug>` for a page's. The slug is built from the raw path, so `/About` and `/about/` get two ids; the duplicate-path finding says they are one page. An id never comes from a counter or an index. Findings are sorted by id.
- **Thresholds.** Named constants, technical defaults the owner can change: similarity floor 0.9 (word diff, one minus changed words over both pages' words, the first 20,000 words); a thin page is under 50 words; a title over 60 characters; a meta description under 120 or over 160; a repeated page is chrome as set out below.
- **Link repetition is site chrome.** A link on at least half of a site's pages, and on at least three of them, is chrome: navigation and footer that every page repeats. Chrome is set aside when a page is asked whether it links onward. It is used by one rule only, the dead-end rule. A two-page site has no chrome, because a repeat on two pages proves nothing.
- **Typo rules fire rarely.** A repeated word needs whitespace between the two words; a hyphen joins reduplication (`anak-anak`, `hati-hati`). `sama sama` is allowed as a correct idiom. Missing space after `,` `;` `!` `?`, or a `.` before a capital, in a token with no digit, no `@`, `/`, ``, or `:`: decimals (`Rp1.500.000`, `3,5`), domains and e-mail addresses never reach the rule. Placeholder copy (`lorem ipsum`, `hello world!`, `sample page`) is a warning. There is no dictionary and no model.
- **No acronym rule.** The ALL-CAPS rule in `issue-example.md` stays unshipped: its status is "considering" and its trigger (a real scan of more than 20 pages) has not fired. `PT BPJS KETENAGAKERJAAN` produces no finding because no rule reads case.
- **Empty side.** A site with no pages is one critical finding. The other site's pages are then not reported as missing on it.
- **Self-scan.** A snapshot compared with itself pairs every page at similarity 1 and produces no pair finding (a difference, or a page missing). Thin pages are per-site facts and are set aside in that check, because the fixtures' own pages are short.

### Consequences

- Coverage is low on purpose. A rule that fires on correct copy is removed or narrowed, not tuned by adding exceptions to a list, except `sama sama`, which is listed in code.
- The block-boundary question is resolved (phase 5): the fix is in `readBody`, not in a snapshot field, so no rule needs a new input.
- `src/lib/compare/` depends on `diff` (approved, `rules.md`) for the word diff only.
- One human page per category lives in `docs/` (phase 7), and `rules.md` ("Where a fact lives") says a new category gets its page there.

### Rejected alternatives

- A dictionary spell check. It needs a word list the project does not own, and it would flag every proper name in the sample data.
- One finding per page for a site-wide problem. The same duplicate title fifty times is noise, and the id would change with the page count.
- An ALL-CAPS rule with an allow-list of acronyms. The allow-list is a guess about every client's legal names; the rule waits for a measured hit rate.
- Chrome detection by the page's DOM region (nav, footer). The snapshot does not carry the region, and the body is read as text. Repetition across pages needs only the links the snapshot already has.

## Decision: the scan is one server function, and the result is held whole (phase 6)

### Context

Phase 6 joins the two sites, the five rule families, and the security checks into one result the screens read. A scan of a large site takes time, and the owner needs to know when a result is ready and what a site that failed did to the rest.

### Decision

- **One function, validated first.** `runScan` (`src/server/scan.ts`) is a `POST` server function. Its input is a zod schema, and the first thing the handler does is the schema. `authorized` is `z.literal(true)`, so a request without the flag is refused by the schema before any fetch, and the refusal is tested by calling the function directly (`tests/scan.test.ts`).
- **Site label, option A.** `readSide` calls `checkSecurity(fetcher, origin, 'a' | 'b')` after `fetchSite`, and the snapshot's `security` holds the findings for that site. `fetchSite` stays site-agnostic, so the source adapters do not know which side they read.
- **Both sites read at once, with one fetcher.** `scanSites` creates one fetcher and reads both sides with `Promise.all`. The concurrency cap of 6 (`http.ts`) is shared across the two sites, so a scan never makes more than six requests at a time.
- **One site failing does not fail the scan.** A thrown read becomes an error on an empty snapshot for that side, and the other side's findings still come back. The card shows the error (`typescript.md`, "Errors").
- **The whole result is returned at the end.** `runScan` returns a scan id after both sites are read and the comparison has run. `getScan` and `getPairDiff` read the held result. The route shows a pending state while the request runs, and the form says that progress is not shown. A 50-page self-scan on a local site with a 300 ms delay per request took 7 seconds; that is the measured figure, and a real network is not yet measured (owner check).
- **Ids name the site.** Security ids are `security.<rule>.<a|b>`. Phase 4 built them without the site, so the two sites' findings collided in a list keyed by id. The fix is in this phase (`src/server/security.ts`), and the matrix strips the prefix and suffix to group the rows.
- **The diff and the similarity stop at 20,000 words per page, and the screen says so.** `capWords` and `similarity` in `src/lib/compare/content.ts` read only a page's first 20,000 words. `getPairDiff` returns `truncated` when either page is longer (`isOverDiffCap`), and `PairDiff` shows a notice. A reader is told when the rest of a page was not compared; the cap is not raised silently.
- **The screens render text, never markup.** No component uses `dangerouslySetInnerHTML`; a repository test checks it (`tests/repo.test.ts`). The fetch layer is the only file that calls `fetch(`, and the same test checks that too.

### Consequences

- `zod` (4.6.7, pinned exact) is the one dependency added in this phase (`rules.md`, "Dependencies").
- A scan result is held for an hour, and at most 20 are held, so the in-memory store cannot grow without limit.
- The comparison's page cap (200 per site) bounds the screen lists: the page table and the security matrix show every row.

### Rejected alternatives

- **Streaming progress.** It needs SSE or a job queue, and the owner has not raised the page cap enough to need it (R-2, `roadmap-00001`).
- **A side-by-side diff.** The inline diff keeps the reader in one column at every width and needs no second scroll; `DESIGN.md` records the choice.
- **A virtualization library for the findings list.** A list capped at 50 per batch with "Show more" needs no dependency.

## Decision: a report is a file made from the held result, and its text is escaped at the boundary (phase 7)

### Context

The owner needs the findings outside the tool: in a ticket, a spreadsheet, or a script. A finding quotes a scanned site, and a Markdown file is read by editors that render it. A quote with a `<script>` tag, a fence, or a `# heading` must stay quoted text in every renderer.

### Decision

- **The report is made on the server, when it is asked for.** `getReport` (`src/server/scan.ts`) reads the held result and returns the file body. The browser saves it through a Blob. Nothing is written to disk, and no new request reaches a scanned site.
- **`src/lib/report.ts` is pure.** `toMarkdown` and `toJson` take the findings and the labels; the caller supplies the time, so the module reads no clock.
- **Text outside a block is escaped.** `inline` joins a value onto one line and backslash-escapes only what opens emphasis, a link, code, or markup in the middle of a line (a backslash, backtick, asterisk, underscore, square brackets, angle brackets, tilde, or ampersand). A dot, a dash, or a parenthesis is not escaped: a line never starts with scanned text, so line-start syntax cannot occur, and `127.0.0.1` stays readable.
- **Quoted evidence is fenced.** `fenced` uses a fence one backtick longer than the longest run in the quote, so no line of the quote closes it.
- **A page address is printed as text, never as a link.** A scanned address can be a `javascript:` URL, and a link would make it clickable in the editor that opens the file.
- **The JSON is data.** It has no markup to escape, and it carries the same findings unchanged.

### Consequences

- The Markdown file is safe to open in an editor that renders it. `tests/report.test.ts` checks it by reading the output the way a renderer does: the lines outside a fence must be the report's own.
- A JSON consumer receives scanned text as strings. It must escape it for its own output.

### Rejected alternatives

- **Escaping the evidence with a backslash.** Inside a block a backslash shows as a backslash. A longer fence keeps the quote exact.
- **A rendered HTML report.** It would need a sanitizer for scanned text, and the Markdown and JSON files cover the owner's uses.
- **A stored file on disk.** The result lives in memory for an hour (`store.ts`); a file would outlive it and be written to disk, which the network rules do not allow for scanned content.

## Decision: sibubuh-tools is a suite of tools, not one tool (owner, 2026-12-02)

### Context

The repository shipped one tool: the two-site comparison, served at `/`. `PRODUCT.md` was written as if that tool were the product — "A tool that scans two WordPress sites", and "**The comparison is the product.** Anyone can run a checklist against one site." The owner then asked for a second, deliberately separate tool: a page delivery check that reads one page and scores it. A single-page checklist is exactly what that principle dismissed.

### Decision

The product is a suite. `/` is an index of the tools; the comparison moves to `/compare` and the delivery check takes `/speed`. Each tool owns its paths and its own domain types, and the principle that the comparison *is* the product is rewritten rather than worked around.

The four principles that are about how the project works, not about what it builds, carry over unchanged to every tool: one finding one fix; a low false-positive rate beats broad coverage; we read, we do not touch; honest about what it did not see.

Sharing is limited to what has no product meaning: the fetch layer, the design tokens, the severity badge, and the finding card. In particular `Finding` in `src/lib/types.ts` is not widened — its `category` union and its `'a' | 'b' | 'both'` site field are comparison concepts.

### Consequences

- `PRODUCT.md`, `README.md`, and `docs/index.md` are rewritten around two tools.
- Two tools in one deployment, one `pnpm verify`, one release version.
- A third tool is now cheap to add and expected to follow the same split.
- The URL of the comparison tool changes. Nothing external links to it yet, so the cost is one line in the docs.

### Rejected alternatives

- **A second repository.** The fetch layer, the network boundary and its tests, the tokens, and the agent ledger would all be duplicated or extracted into a package. The two tools are one product for one audience.
- **Folding the check into the comparison as a sixth finding category.** The owner asked for a separate tool, and the shapes genuinely differ: one tool compares two sites, the other scores one page. A shared `category` union would force every comparison screen to know about delivery.
- **Keeping `/` as the comparison and hanging the second tool off a sub-path.** Smaller, but it makes one tool the front page and the other a footnote, which is not what the product is.

## Decision: delivery is measured by this project, passively, with no new dependency (owner, 2026-12-02)

### Context

A performance score can come from three places: a third-party API, a local headless browser, or our own measurement of what a server sends. The project's network boundary already allows exactly the traffic the third option needs, and `rules.md` requires owner approval for any dependency.

### Decision

The delivery check measures what it can see over HTTP, through the existing `createFetcher()`: the document's arrival time (three serial GETs, the lowest of two warm samples after a discarded warm-up), the redirect chain, compression, cache headers, transferred bytes, request count, render-blocking head assets, and image sizes and formats. At most 27 requests per check, twelve of them `HEAD`.

The score is four aspects — server 30, weight 25, delivery 25, images 20 — each a documented linear ramp, combined over the measured aspects only.

Because nothing renders, **no Core Web Vital can be measured**, and the tool says so on the report page rather than in a footnote. The headline is labelled "Delivery score", not "Performance score": a reader who compares a performance score to Lighthouse, finds it disagrees, and concludes the tool is broken has been misled by the name, not by the number.

Three undici behaviours were verified on Node v22.23.2 against a local gzip and brotli origin before the rules were written, because the compression rule and the whole weight aspect depend on them: `accept-encoding` is sent by default as `gzip, deflate` (not `br`, so the header is set explicitly); `content-encoding` is still readable after decompression; and `content-length` is the wire size, not the decoded size. An asset whose size cannot be established is recorded as unmeasured and excluded, never counted as zero.

### Consequences

- No API key, no quota, no per-check cost, and no client address sent to a third party.
- A check finishes in seconds and runs offline against fixtures in the test suite.
- The tool cannot report what most readers mean by "performance", and every screen has to say so.
- Page weight is a lower bound, not a total: at most 24 assets, no fonts, no video, nothing referenced only from CSS.

### Rejected alternatives

- **The Google PageSpeed Insights API.** Real Lighthouse scores and CrUX field data, which is strictly better data. It needs an API key and a daily quota, it sends a client's address to Google on every check, and field data exists only for sites with enough traffic. The owner declined the key and the data transfer.
- **Lighthouse or Puppeteer locally.** The most accurate option, because it actually renders. A ~300 MB browser dependency, a check measured in minutes, and a far heavier build — refused under `rules.md`, "Dependencies".
- **Scoring from markup alone, with no requests.** Cheap and useless: nothing about bytes, compression, caching, or time can be known without asking the server.

## Decision: the delivery check carries its own finding type and its own score arithmetic (plan-00002)

`PerfFinding` is separate from `Finding`. `Finding.site` is `'a' | 'b' | 'both'`, which has no meaning for a one-page check, and widening `Finding.category` would edit three working comparison modules for nothing gained. The five field names the two share (`id`, `severity`, `title`, `detail`, `suggestion`) are kept identical, so `SeverityBadge` is reused untouched and a future merge is mechanical.

An aspect that could not be measured is **excluded from the score's denominator** — not 100, which rewards a page for having nothing to measure, and not 0, which punishes a page for being text-only. Below two measured aspects there is no total and no grade, because a grade from one aspect is that aspect in disguise. A document that could not be read produces no score at all: an error page naming what happened, never an F, since an F caused by our own DNS blink is the worst thing this tool could report. This mirrors `SecurityRead.read`, which exists so that silence is never read as a pass.

Rejected: scoring an unmeasured aspect as 100 (the grade silently inflates), and scoring it as 0 (a text-only page is marked down for text it does not have).

## Decision: a held check is a discriminated union, and the store became generic to hold it (plan-00002)

### Context

Phase 6 needed a place to hold a finished speed check, the way `HeldScan` holds a finished scan. A
check can also fail outright (the document could not be read at all), and that failure has to
reach the report page without a score, an empty report, or a thrown error standing in for it.

### Decision

- **`HeldCheck` is a discriminated union**, not an optional-field bag: `{ ok: true; report: PerfReport }` or `{ ok: false; message: string }`, each carrying `id`, `createdAt`, and `url`. A reader that checks `ok` first can never read a failed check's absent `report` as an empty one, the trap an optional field invites.
- **`createStore<T>({ ttlMs, max })` replaces the scan-only `Map`.** The expiry sweep and the eviction loop (oldest-first, using a `Map`'s own insertion order) now exist once. `holdScan`/`heldScan` keep their exact signatures, including the `now` parameter, so `scan.ts` and `tests/scan.test.ts` needed no change.
- **The built-in `Omit` does not distribute over a union.** `Omit<HeldCheck, 'id' | 'createdAt'>` collapses to the keys common to both branches (`url`, `ok`), silently dropping `report` and `message`. `store.ts` defines a small distributive alias (`T extends unknown ? Omit<T, 'id' | 'createdAt'> : never`) so `hold()`'s parameter keeps both branches; it is a no-op for `HeldScan`, which is not a union.
- **The check store holds at most 50, the same one-hour TTL as the scan store.** A check holds one measured page, not two 200-page snapshots, so it affords a higher cap at the same memory order of magnitude.
- **A failed `runCheck` never throws and never invents a score.** `measurePage`'s `{ ok: false, message }` becomes `{ ok: false, message }` in the held check; `getCheck`'s `CheckView` carries it through so the report page (phase 7) renders an error, never a grade of F caused by the check's own failure to reach the site.

### Consequences

- `src/server/perf/check.ts` and `src/server/store.ts` are the only modules that know `HeldCheck`'s shape; `getCheckReport` returns null for a failed check, since there is no report to render.
- A caller reconstructing `T` inside `createStore` needs one cast through `unknown`, commented at the site: TypeScript cannot see that spreading `HeldValue<T>` plus `id` and `createdAt` reconstructs exactly `T` when `T` is a bare generic parameter.

### Rejected alternatives

- **An optional-field `HeldCheck`** (`report?: PerfReport; message?: string`). It lets a successful check carry a stray `message` and a failed one carry a stray `report`, exactly the shape `typescript.md` asks modules to avoid.
- **A separate, un-generified `checks` `Map` copy-pasted from `store.ts`'s original scan code.** It works, but the eviction loop and the TTL sweep would then exist twice, and the next tool would make it three.

## Decision: the delivery check becomes a six-category site audit (owner, 2026-12-03)

### Context

`/speed` measures one page's delivery today and reports it as four weighted aspects in a single
flat list. The owner asked that report to be regrouped into six tabs: Security, Performance, SEO,
DNS Lookup, SSL Scanner, Domain expiration. Five of the six categories do not exist yet, and three
need network capabilities (DNS record lookup, a TLS handshake, RDAP) this project has never used.

### Decision

The tool is renamed to Site audit at `/audit`. Performance becomes one of six categories rather
than the whole product; its existing measurement (`src/lib/perf/`, `src/server/perf/`) is reused
whole through a thin adapter. Security and SEO reuse `checkSecurity` and
`parseLivePage`/`seoFindings` whole, widened only where a one-page caller needs it. DNS, SSL, and
domain expiration are new check families built for the audit.

### Consequences

- `/speed` and its routes are deleted outright; nothing released links to them (`rules.md`, no
  backward compatibility).
- `PerfGrade` is deleted in favour of a shared `Grade` type, since a six-tab report needs one grade
  shape, not one per category.
- The audit's request budget rises from 27 to at most 40 HTTP requests, plus one TLS connection and
  up to 9 non-HTTP(S) queries (7 DNS, 2 RDAP).

### Rejected alternatives

- **A seventh separate tool per category.** It multiplies the index, the routes, and the held-check
  store for six single-purpose tools that share one report shape; the owner asked for one report
  with six groupings, not six tools.
- **Folding the categories into the comparison tool as new `Finding.category` members.** The
  comparison compares two sites; the audit scores one. Widening `Finding.category` and
  `Finding.site` for a one-site report would force every comparison screen to understand a case it
  never has (see "sibubuh-tools is a suite of tools, not one tool", above).

## Decision: the network boundary widens from one protocol to three, each with one guarded entry point (owner, 2026-12-03)

### Context

Every network rule so far assumed one protocol: HTTP(S) `GET`/`HEAD` through `src/server/http.ts`.
The SSL and DNS tabs need a TLS handshake and DNS record queries, neither of which is HTTP, and the
domain-expiration tab needs RDAP, a third-party lookup service. `rules.md` ("The network boundary")
already says a check needing more than the HTTP boundary "waits for the owner to open its phase" —
this decision is that opening.

### Decision

Three protocols, three guarded entry points, each the only module that performs its kind of
request:

- **HTTP(S)** — `src/server/http.ts`, unchanged in its rules. RDAP is HTTP and is sent through this
  same fetcher, not a new client, so it inherits the timeout, the body cap, and the address refusal
  for free. `tests/repo.test.ts` still pins `fetch(` to this one file.
- **DNS records** — `src/server/dns.ts`, a new module. `node:dns/promises` is used for this beyond
  the single `lookup` call `http.ts` already makes for its own address check.
- **A TLS handshake** — `src/server/tls.ts`, a new module. The socket is destroyed immediately
  after the handshake; not one byte is sent over it. Connecting to the address already passed
  through `isForbiddenAddress`, with `servername` (SNI) set to the hostname, is strictly safer than
  the HTTP path: `http.ts` re-resolves the hostname on every request (the DNS-rebinding gap recorded
  at `src/server/http.ts:306-310`), while the TLS stage connects to the one address it already
  checked, closing that gap for this one connection.
- **RDAP is the project's first egress to a third party.** `src/server/rdap.ts` sends the audited
  domain name to `rdap.org`, a registry-run bootstrap lookup service, not to the audited site; every
  request before this decision went only to a site the owner typed in or to nowhere at all. rdap.org
  itself answers almost every real domain by redirecting to the per-registry host that holds the
  record, so the counterparty each request actually reaches is rdap.org plus whichever registry host
  it names at runtime, never an open-ended set the request chooses (see "an off-site redirect is
  followed only with an explicit opt-in", below).

`tests/repo.test.ts` gains two pins so the widened boundary is enforced rather than described:
`node:tls` appears only in `src/server/tls.ts`; `node:dns/promises` appears only in
`src/server/http.ts` and `src/server/dns.ts`.

### Consequences

- A TLS and a DNS failure must each degrade to a gap, matching the existing rule that silence is
  never a pass (see "the passive checks ask a fixed list of questions", above).
- A reader auditing "does this tool only talk to the site I typed" now checks three files instead
  of one, and `rdap.org` plus the registry host it redirects an RDAP lookup to.

### Rejected alternatives

- **A WHOIS client dependency.** WHOIS has no uniform machine-readable format across registries; a
  dependency would need to parse prose that differs per TLD. RDAP is the IETF-standardized, JSON
  successor built for exactly this.
- **A raw port-43 WHOIS socket.** Port 43 is not HTTP, so it would be a fourth protocol and a
  fourth entry point for one data point (expiry), with the same per-registry parsing problem and no
  accept-header content negotiation.
- **Skipping domain expiry entirely.** An expired domain is one of the most common ways a WordPress
  site goes dark, and the owner named it as one of the six categories; dropping it empties the
  Domain expiration tab.

## Decision: the tabs are links that write the URL, not a stateful tablist (owner, 2026-12-03)

### Context

`plan-00001` rejected a stateful tab widget for the comparison's category and severity filters:
`.agents/docs/archive/plan-00001-wordpress-comparison-tool.md:105` records "links that set the URL,
not tabs", shipped as `FilterLink` (`src/components/FindingList.tsx:111-135`), a `<Link>` with a
search-param patch and `aria-current`. The site audit's six categories are presented as a tab row,
which looks like the same widget this project already turned down.

### Decision

The rejection in `plan-00001` was of a stateful tablist widget — `role="tab"`, arrow-key
navigation, state held in the component — not of grouping content behind labelled links.
`AuditTabs` is `FilterLink`'s pattern applied to a route rather than a filter: a
`<nav aria-label="Audit categories">` of TanStack `<Link>`s, each writing `?tab=<category>`,
`aria-current="true"` on the active one, and the same active style
`src/components/FindingList.tsx:131` already uses
(`aria-[current=true]:bg-ink aria-[current=true]:text-page`). No `role="tab"`, no `tablist`, no
keyboard arrow handler, no client state, no new dependency.

### Consequences

- A tab's state is the URL: a reload or a shared link lands on the same category, exactly as a
  comparison's filtered finding list already does.
- `validateSearch` on `/audit/$auditId` copies `src/routes/compare.$scanId.tsx:14-22`'s
  `z.object({ ... }).catch(...)` pattern: `z.object({ tab: z.enum(CATEGORIES).catch('performance') })`,
  so an unknown `?tab=` value falls back instead of erroring.

### Rejected alternatives

- **`role="tab"` with arrow-key handling.** The ARIA tabs pattern expects a single-page panel swap
  with no navigation; this project's content lives at a URL on purpose, and arrow-key handling is
  unshipped machinery for a widget already rejected once.
- **Client state (a `useState` holding the active category).** It would make the active tab
  invisible to a reload, a shared link, and the back button — the exact cost `plan-00001` avoided
  by choosing links.
- **A headless UI dependency** (a tabs primitive library). Nothing here needs more than a styled
  `<Link>`; a dependency bought for ARIA attributes this project does not use is not approved
  (`rules.md`, "Dependencies").

## Decision: a category score comes from one of two methods, and the total says which (owner, 2026-12-03)

### Context

Performance's score (`src/lib/perf/score.ts`) is a measurement-based ramp over real quantities
(milliseconds, bytes); the other five categories are rule checks, where a finding is the
measurement. Forcing one method onto all six either throws away performance's real quantities or
invents fake "findings" for passing a load-time threshold.

### Decision

Two scoring methods under one total, stated rather than hidden. Performance keeps `perfScore`
unchanged. The other five use one exported deduction function, `scoreFromFindings`
(`src/lib/audit/score.ts`): 100 minus 25 per critical finding, 10 per warning, 3 per info, floored
at 0. Weights: Performance 25, Security 25, SEO 20, SSL 15, DNS 10, Domain 5.
`total = Σ(weightᵢ × scoreᵢ) / Σ(weightᵢ)` over measured categories only, rounded once, carrying
over the existing rule that an unmeasured category leaves the denominator rather than counting as
0 or 100 (see "the delivery check carries its own finding type and its own score arithmetic",
above). Fewer than two measured categories yields no total and no grade, the same floor the
delivery check already applies.

### Consequences

- `docs/audit.md` states the two-method split in one sentence, so a reader comparing Performance's
  score to a category's deduction score is not left guessing why they move differently.
- A category with the same finding count always scores the same regardless of which rule produced
  it, while Performance's score can still move between two audits of an unchanged page purely from
  network variance — the same honesty tradeoff already recorded for the delivery check alone.

### Rejected alternatives

- **One method for all six.** Converting Performance into deduction-scale findings (for example,
  "response time was over 2 seconds: critical") throws away the ramp's real quantities for a
  coarser pass/fail; converting the other five into measurement-based ramps has no quantity to ramp
  over — a missing security header is not a distance from a threshold.
- **No total at all, six independent scores.** The owner asked for one score per tab, plus one
  overall total; a reader comparing two audits of the same site wants one number to watch move.

## Decision: an all-gap DNS lookup returns `null`, mirroring the SSL and RDAP gap shape (owner, 2026-12-04)

### Context

`lookupRecords` always returned a `DnsRecords` object, even when every one of its seven fields
failed to resolve: each field degrades to `{ ok: false, gap }` on its own, never a thrown error,
but the object as a whole was never `null`. The DNS category's gate in `src/lib/audit/index.ts`
only checks `dns !== null`, so an all-gap record set still entered the category, `dnsFindingsOf`
correctly found nothing to flag in a set it could not read, and `scoreFromFindings([])` scored it
100 — a lookup that read nothing at all was indistinguishable from a domain with clean DNS
(`issue-00003`).

### Decision

`lookupRecords` returns `Promise<DnsRecords | null>`: `null` when every one of the seven fields
came back a gap, including the existing `localhost`/`*.localhost`/IP-literal refusal, which now
short-circuits straight to `null` rather than building a fully-gapped object first. A lookup where
even one field is readable still returns the record set, gaps and all, since a partial answer is
real evidence and its findings stay valid. This mirrors the precedent already correct elsewhere:
`certificateFactsOf` returns `null` for a handshake that never happened, and `lookupRegistration`
reports a gap rather than an empty registration. The existing `if (dns !== null)` gate in
`src/lib/audit/index.ts` needed no change; it was already written for this contract. `audit()`
(`src/server/audit/run.ts`) now passes a possibly-null `dns` into the TLS stage, which returns no
certificate facts for a null DNS result rather than re-resolving the name to work around it: a dead
DNS stage means no SSL tab either.

### Consequences

- A domain the resolver could not reach at all (a self-scan of `localhost`, a resolver timeout on
  every query) shows the DNS tab as "not checked", the same copy an unmeasured category always
  shows, instead of a false 100/100.
- The SSL category is now also absent whenever the DNS stage is, on an `https` target with no
  resolved address to hand the TLS handshake.

### Rejected alternatives

- **Scoring the gap as a finding.** Turning "every field failed" into a manufactured `AuditFinding`
  would need a finding id with no rule behind it, and would still enter the category as scored
  rather than absent, unlike every other unmeasured category in this report.
- **Changing the gate in `src/lib/audit/index.ts` instead of the return type.** The gate already
  reads `dns !== null` correctly; the bug was that `lookupRecords` never produced `null` for the
  case the gate was written to catch.

## Decision: an off-site redirect is followed only with an explicit opt-in (owner, 2026-12-04)

### Context

`src/server/rdap.ts`'s `lookupRegistration` GETs `https://rdap.org/domain/<name>`, expecting rdap.org
to answer in place. It does not: rdap.org is a bootstrap redirector, and for almost every real
domain it 302s to the per-registry RDAP host that actually holds the record (Verisign for `.com`,
say); only a genuinely unregistered name answers directly. `followChain`'s `sameSite` guard
(`src/server/http.ts`) stops the chain at that redirect, since the target host is not rdap.org, so
`requestOne` reads the unfollowed 302 as a non-200, non-404 status and reports a gap. The Domain
category was absent from every live audit's score, not only for the ccTLDs the original phase
anticipated (`issue-00004`).

### Decision

Follow the redirect, narrowly. `FetchRequest` gains `followOffSiteRedirects`, off by default; only
`src/server/rdap.ts` sets it, pinned by a `tests/repo.test.ts` check that the name appears nowhere
else in `src/`. `followChain` skips the `sameSite` refusal only when the request carries the flag;
every other rule still binds the hop: `MAX_REDIRECTS` still caps the chain, `checkTarget` (the
address refusal) still runs on every hop so a redirect to a private or loopback address is still
refused, the `SIBUBUH_ALLOW_PRIVATE_HOSTS` escape stays first-hop-only, and a new rule — a downgrade
from `https:` to `http:` is refused even with the flag set — closes the one gap the flag would
otherwise open: the domain name travelling to a redirect target in plaintext. This widens the
project's third-party counterparty from the single fixed `rdap.org` to "`rdap.org` plus whatever
host it redirects an RDAP lookup to"; `rules.md` ("Read-only HTTP", "A redirect is followed", and
"RDAP") and the RDAP module header now say so.

### Consequences

- A real audit's Domain category now scores for ordinary registries instead of gapping on nearly
  every domain; the gap narrows to registries whose bootstrap hop needs more than a followed
  redirect (recorded as the module's second `shortcut` comment).
- `sameSite` itself is unchanged; a reader checking "what can this request talk to" now also checks
  one field name (`tests/repo.test.ts`'s pin) rather than one function.

### Rejected alternatives

- **Leaving the Domain tab a permanent gap.** The owner named domain expiration as one of six
  categories; a category that never scores for ordinary domains is not worth shipping.
- **A blanket flag that loosens `sameSite` for every caller.** It would let any future HTTP call
  silently start following off-site redirects; an explicit, named, single-call-site opt-in keeps the
  widening visible and testable.
- **Matching rdap.org specifically inside `http.ts`.** It would put a third party's hostname inside
  the one module that is supposed to know nothing about who calls it; the generic flag keeps
  `http.ts` free of any caller-specific knowledge.

## Decision: Cloudflare Workers is the deployment target, with the SSL tab accepted as absent there (owner, 2026-12-04)

**Superseded (owner, 2026-12-08):** see "the deployment target moves from Cloudflare Workers to the
owner's VPS", below. The record stays as the history of what was decided and why; the Workers-shaped
build it describes (`@cloudflare/vite-plugin`, `wrangler.jsonc`) is removed from the tree.

### Context

`roadmap-00001` (R-4) parked the deployment target with no unlock named. The owner approved
Cloudflare Workers, in a minimal shape: `@cloudflare/vite-plugin` ahead of `tanstackStart()` in
`vite.config.ts`'s plugin order (TanStack Start 1.170 builds on Vite's Environment API with a server
environment literally named `'ssr'`; the plugin order lets a platform plugin register its handlers
before Start's own preview-server plugin, which is ordered last on purpose), and `wrangler.jsonc` at
the repo root (`name: "tools"`, matching the owner's existing `tools.bukhori.workers.dev` Worker, so
redeploying does not create a second one; `main` the real `@tanstack/react-start/server-entry`
export, which the plugin resolves to the built entry; no hand-written `assets` binding, since the
plugin wires Workers-with-static-assets from the client build output itself).

### Decision

Five of six audit categories work unchanged on Workers: Performance, Security, SEO, DNS, and Domain.
**The SSL tab cannot work there, and is accepted as absent rather than worked around.** Cloudflare's
`node:tls` refuses a non-default `rejectUnauthorized` deliberately, because outbound TLS handshakes
on Workers are performed by Cloudflare's edge rather than by userland code, and no Cloudflare API at
any layer — including `cloudflare:sockets`' `connect()`/`startTls()` — exposes a peer certificate to
a Worker. `src/server/tls.ts`'s `inspectCertificate` already catches a synchronous throw from
`connect()` or `Resolver()` as a gap (the fix that shipped immediately before this decision), so the
category degrades cleanly to absent, the same "not checked" rendering every other unmeasured
category already uses — never an error page, never a false pass. No runtime branch and no polyfill
were added to work around it; there is nothing on the platform to work around it with.
`node:dns` does work on Workers (Cloudflare's own docs list every `node:dns` function except
`lookupService`), so the DNS tab and `http.ts`'s private-address guard are unaffected.

Confirmed by a real build: `pnpm build` emits `dist/client/` (the static assets Workers-with-assets
serves) and `dist/server/index.js` plus a generated `dist/server/wrangler.json` naming
`"assets":{"directory":"../client"}` and `"name":"tools"` — the Workers-shaped output the plugin
promises, not merely an exit code of 0.

Two devDependencies were added for this, pinned exact like every other dependency in
`package.json`: `@cloudflare/vite-plugin` 1.72.0 (not the `2.0.0-rc` line, a release candidate
reported to drop `wrangler.jsonc` support) and `wrangler` 4.171.0.

### Consequences

- The deployment makes the audit and compare forms a public form strangers can submit, which is the
  named trigger for the DNS-rebinding gap above; see that bullet's 2026-12-04 update and
  `issue-00006`.
- `src/server/store.ts`'s module-level `Map` does not survive across Worker isolates, so a report
  can intermittently read as "unknown or expired" immediately after its own scan or audit succeeded;
  accepted to ship the deployment, recorded as `issue-00005` (a Durable Object-backed store is the
  fix shape; Workers KV is not a substitute, since its up-to-~60s propagation would make an
  immediate read-your-own-write stale).

### Rejected alternatives

- **A `node:tls` polyfill or a Workers-specific TLS workaround for the SSL tab.** No Cloudflare API
  at any layer exposes a peer certificate to a Worker; there is nothing to polyfill against, and a
  fake success would be a false pass, which the whole project's "silence is never a pass" rule
  exists to prevent.
- **The `@cloudflare/vite-plugin` `2.0.0-rc` line.** Newer, but a release candidate reported to drop
  `wrangler.jsonc` support — too large a risk for a minimal deployment brief to absorb.
- **Downgrading Vite or swapping its bundling pipeline to chase a reported Rolldown incompatibility.**
  The build was verified working as-is on this project's `vite@8.4.0` (Rolldown-powered); no such
  incompatibility was hit, and chasing one that did not occur would be a much larger decision than
  this brief covers.

## Decision: `/prettier` runs entirely in the browser, with no server function and no store (owner, 2026-12-07)

### Context

Prettier's standalone build (`prettier/standalone`) has no Node dependency, so nothing about
formatting needs the server. `issue-00005` already found that `src/server/store.ts`'s module-level
`Map` does not survive across Worker isolates, so a tool with no state to hold cannot inherit that
gap in the first place. The deployment target is Cloudflare Workers, whose free-plan Worker script
cap is 3 MB gzipped (`shape.md`, `wrangler.jsonc`); Prettier's built plugin chunks alone measure
well over that, before counting the rest of the app.

### Decision

`/prettier` has no server function and nothing held in `src/server/store.ts`. Formatting runs
client-side through `formatSource` (`src/lib/prettier/format.ts`), and the playground's whole state
— language, source, option values — lives in React state and the URL hash (see the next decision),
never in a request the server sees.

### Consequences

- The tool has no state to lose across a Worker isolate restart: `issue-00005`'s store gap, which
  affects the scan and audit stores, does not reach `/prettier` at all — the first tool in the
  suite this is true of.
- The network boundary (`rules.md`) does not apply to this tool: it makes no request to a scanned
  site, because it scans nothing; `tests/repo.test.ts`'s `fetch(` pin on `src/server/http.ts` holds
  unchanged, since this tool adds no `fetch` call anywhere.
- Roughly 4 MB of parser code (measured: `dist/client/assets/typescript-*.js` at 894.96 kB and
  `flow-*.js` at 1,821.29 kB alone, after `pnpm build`) never enters `dist/server/`, confirmed by
  `grep -rl "prettier/standalone\|prettier/plugins" dist/server/` finding nothing; the next decision
  is what keeps even the client bundle from paying for every language on every visit.

### Rejected alternatives

- **A server function that formats.** It would spend Worker CPU on every edit, with no cap the way
  the audit's HTTP budget is capped, and it would need the parsers bundled into the Worker script,
  eating directly into the 3 MB budget the client-side design keeps clear.

## Decision: parsers load on demand, one dynamic `import()` per language (owner, 2026-12-07)

### Context

Built as route chunks, the Flow plugin measures 1,821.29 kB and the TypeScript plugin 894.96 kB
(`dist/client/assets/`, `pnpm build`). A visitor who pastes CSS and never touches JavaScript or
TypeScript must not pay to download either.

### Decision

`src/lib/prettier/format.ts`'s `loadPlugin` dynamic-imports each plugin from its own string-literal
`import()` call (`pluginLoaders`, one entry per `PluginId`), never a computed specifier, so Vite can
code-split each into its own chunk; `loadStandalone` does the same for `prettier/standalone` itself.
Each loaded module is cached (`pluginCache`, `standaloneModule`), so a second format of the same
language loads nothing further.

### Consequences

- The client entry chunk (`dist/client/assets/index-*.js`) stays at 415.05 kB; each language's
  parser is a separate chunk fetched only the first time that language is picked.
- A visitor who only ever formats CSS downloads `postcss` (159.89 kB) and never `typescript` or
  `flow`.

### Rejected alternatives

- **One static import of every plugin.** It collapses every language's parser into a single
  multi-megabyte route chunk, paid by every visitor regardless of which language they use.

## Decision: the playground's state lives in the URL hash (owner, 2026-12-07)

### Context

A share link has to carry the code a visitor typed, the language, and any option that differs from
its default — with no server involved at all (the decision above), the link itself is the only
persistence this tool has.

### Decision

`src/lib/prettier/share.ts` is a pure codec with no DOM access: `encodeShare` writes a
`URLSearchParams` string (`lang`, `code`, and only the option values that differ from
`DEFAULT_OPTION_VALUES`), and `decodeShare` validates every field against the catalogues, falling
back to the default for anything unknown or out of range, returning `null` only when there is no
`code` field at all. `PrettierPlayground.tsx` writes `location.hash` only when "Copy link" is
clicked, and reads it once, in an effect on mount.

### Consequences

- The hash never reaches the server: a shared snippet is not sent anywhere, consistent with the
  tool making no request at all.
- Only the options that differ from their default are written, so a plain link with no
  customization stays short.
- Nothing is persisted until "Copy link" is clicked: a reload before that loses the in-progress
  work, the same tradeoff as any unsaved form.

### Rejected alternatives

- **A server-stored share id.** It would make a stateless tool stateful, store a visitor's source
  code on the server, and reintroduce the kind of store `issue-00005`'s gap already affects.

## Decision: `prettier` is a direct dependency (owner, 2026-12-07)

Approved and recorded in `rules.md` ("Dependencies"), pinned exact at 3.10.2. `/prettier`'s whole
product is formatting with Prettier; no platform feature replaces it, so the "prefer the platform"
default does not turn this down. The approval and its date live in `rules.md`; this entry exists
only so the four decisions behind the playground stay grouped together.

## Decision: the deployment target moves from Cloudflare Workers to the owner's VPS (owner, 2026-12-08)

### Context

Cloudflare Workers was breaking the product in three measured ways. **`issue-00007`:** a Worker
invocation on this account stops at 50 subrequests, but one audit costs 60–130, so categories
silently vanish from a hosted audit and the performance score is read off assets that never
answered. **The SSL category cannot exist on Workers at all:** no Cloudflare API exposes a peer
certificate, which the "Cloudflare Workers is the deployment target" decision above already accepted
as the platform's limit, not a bug to work around. **`issue-00005`:** the in-memory result store does
not survive across isolates, so a scan id can stop resolving between the submit and the reload.

### Decision

The deployment target becomes a long-lived Node process, removing all three limits at once: no
subrequest ceiling, `node:tls` works so `inspectCertificate` starts returning facts instead of a gap,
and one process means one store. No product change was needed to earn this:
`src/server/audit/run.ts:138` already degrades the SSL category to `null` rather than gating on a
platform, so it starts reporting the moment the runtime can open a socket.

`vite.config.ts` drops `cloudflare()` and takes over the bundling it was doing by hand:
`environments: { ssr: { resolve: { noExternal: true } } }` inlines every dependency into the server
bundle, so a release stays a directory of files a host can rsync, never an `npm install`. It is
applied on `command === 'build'` only: the dev server runs SSR through Vite's module runner, which
evaluates an inlined module as ESM, so inlining CommonJS packages there makes the first render die
on `module is not defined` inside `react/index.js`. `srvx`
(1.0.8, MIT, zero dependencies) bridges `node:http` to the built fetch handler, since Start's server
entry only exports `{ fetch }` and does not itself listen on a port. `wrangler.jsonc`,
`@cloudflare/vite-plugin`, and `wrangler` are removed outright (no backward compatibility); nothing
in the tree refers to the Cloudflare Worker after this.

### Consequences

- The built server entry's filename changes from `dist/server/index.js` (an artifact of
  `@cloudflare/vite-plugin`'s own `rollupOptions.input`) to `dist/server/server.js`, named from the
  entry's own basename once no platform plugin forces it.
- Provisioning the VPS process (pm2, one fork-mode instance so the store stays one process) and
  wiring a deploy path are later phases of the same plan, not yet built.

### Rejected alternatives

- **Staying on Cloudflare Workers and working around each limit.** The subrequest ceiling is an
  account property with no code-level fix; the SSL gap has no API to close; the store gap needs a
  Durable Object, a larger change than the deployment target itself. Moving the target removes all
  three at once instead of patching three different platform ceilings.

## Decision: `/minify` runs entirely in the browser, on `esbuild-wasm`, not on the server (owner, 2026-12-08)

### Context

`/prettier` already proved the shape: a client-side code tool with no server function and no
store, so the network boundary (`rules.md`) does not apply to it. The owner asked for the other
half of the same job, minifying a pasted CSS or JavaScript snippet, and the same question came up
again: run the engine in the visitor's browser, or on the server, where `esbuild` already sits in
`node_modules` through Vite.

### Decision

The engine is `esbuild-wasm` 0.28.2, reached only through a dynamic `import()` behind
`import.meta.env.SSR`, the same guard `PrettierPlayground.tsx` uses, so the WebAssembly binary
never enters the server build. One package, MIT, zero transitive dependencies, and the same
version `esbuild` already resolves to in `pnpm-lock.yaml`. One engine covers both languages
through its `loader` field.

The cost accepted is a 14 MB `.wasm` file (about 3 MB brotli), which the dynamic import code-splits
so it is fetched only on the first minify, and which nginx already serves from `/assets/` with a
one-year immutable cache.

The gate that the binary stays out of the server build is `grep -rl "wasm_exec" dist/server/`
finding nothing and no `.wasm` file under `dist/server/`. Plain `grep esbuild dist/server/` is
useless as a gate: it matches pnpm's own directory names (`react-start@1.170.0_..._esbuild@0.28.2`,
baked into several chunks by the package manager) and a runtime-detection string one of cheerio's
own dependencies carries, so it hits in multiple server chunks that contain no esbuild code at all.

### Consequences

- The tool has no state to lose across a server restart, the same property `/prettier` already
  has: formatting and minifying both run client-side, so neither inherits the in-memory store gap
  recorded for the scan and audit stores (`issue-00005`).
- `tests/repo.test.ts`'s `fetch(` pin on `src/server/http.ts` holds unchanged: `/minify` makes no
  request to a scanned site, because it scans nothing.

### Rejected alternatives

- **`terser` + `csso`.** Far lighter on the wire, about 350 KB gzip against roughly 3 MB brotli for
  `esbuild.wasm`, but two direct dependencies and six transitive ones (`acorn`, `commander`,
  `source-map-support`, `@jridgewell/source-map`, `css-tree`, `mdn-data`). terser's browser entry is
  an unverified bundle whose three Node dependencies would have to be kept out of the client graph,
  a risk the single zero-dependency package does not carry.
- **A server function over the `esbuild` already in `node_modules`.** No new dependency, but it
  would send the visitor's pasted code to the VPS, breaking the promise `/prettier` already makes
  and that this page inherits. esbuild's native binary also does not survive the server build's
  `noExternal: true` (`vite.config.ts`), so the release pipeline would have to ship
  `@esbuild/linux-x64` separately and set `ESBUILD_BINARY_PATH`, a packaging cost with no safety
  benefit over the client-side choice.

## Decision: `/webp` converts on the browser's own canvas, not a WASM encoder and not the server (owner, 2026-12-09)

### Context

`/prettier` and `/minify` already proved the shape: a client-side code tool with no server function
and no store, so the network boundary (`rules.md`) does not apply to it, because the tool makes no
request to a scanned site. The owner asked for a third such tool, converting a dropped image to
WebP, and the same question came up again: run the engine in the visitor's browser, on a WASM
encoder shipped as a new dependency, or on the server, where a native image library could run.

### Decision

The engine is the platform alone: `createImageBitmap(file, { imageOrientation: 'from-image' })` →
`<canvas>` → `canvas.toBlob(resolve, 'image/webp', quality / 100)` (`src/lib/webp/convert.ts`). Zero
new dependencies and zero extra bytes downloaded; the "nothing is uploaded" promise `/prettier` and
`/minify` already make holds here by construction, since no library is shipped to make it true.

What the canvas costs is recorded as the accepted price, not an oversight:

- **Lossy only.** `canvas.toBlob` has no WebP lossless mode; `quality` only ever controls a lossy
  encode.
- **EXIF is dropped.** The canvas carries pixels, not metadata. `imageOrientation: 'from-image'`
  bakes a phone photo's orientation into the decoded pixels before the metadata that described it is
  discarded, but nothing else in EXIF survives the trip.
- **An animated GIF converts its first frame only.** `createImageBitmap` reads one frame from an
  animated source; nothing this tool calls reads the rest.

`@jsquash/webp`, a WebAssembly build of libwebp, buys all three back — true lossless, EXIF
preservation, animated WebP out — for a new dependency measured at roughly 300 KB, shipped to every
visitor the way `esbuild-wasm` ships to `/minify`. The owner chose not to pay it for a tool whose
whole job is shrinking an image before it goes into a WordPress post, a case lossy compression
already serves.

### Consequences

- `docs/webp.md` states the three limits above plainly, in its own "What the converter cannot do"
  section, plus a fourth the tool never attempted (no resizing), rather than a visitor discovering
  any of them by comparing file sizes.
- The tool has no state to lose across a server restart, the same property `/prettier` and
  `/minify` already have; `issue-00005`'s store gap does not reach it.
- `tests/repo.test.ts`'s `fetch(` pin on `src/server/http.ts` holds unchanged: `/webp` makes no
  request to a scanned site, because it scans nothing.
- `src/lib/webp/convert.ts` carries no unit test: `createImageBitmap` and `<canvas>` do not exist in
  this project's `node`-environment unit tests, so a live run is the only proof (`AGENTS.md`,
  "Validation").

### Rejected alternatives

- **`@jsquash/webp`.** Buys back WebP lossless, EXIF preservation, and animated WebP, at the cost of
  a new ~300 KB dependency every visitor downloads, for a tool whose job the canvas already does at
  lossy quality. The owner chose not to pay it.
- **A server-side encoder** (a native image library run from a server function). It would send the
  visitor's image to the server, breaking the "nothing is uploaded" promise `/prettier` and
  `/minify` already make and that this tool inherits; it would also need a native binary shipped
  through the server build, the same packaging cost `esbuild`'s own binary does not survive
  `noExternal: true` (`vite.config.ts`), which `/minify`'s own decision record turned down for the
  identical reason.

## Decision: the MCP server speaks hand-rolled JSON-RPC, not `@modelcontextprotocol/sdk` (owner, 2026-12-17)

### Context

The owner asked for this suite's own tools to be callable from the Claude Code CLI, not only from a browser: an agent working inside a WordPress repository should be able to format a snippet, minify a stylesheet, or audit a site without a round trip through the UI. Nothing MCP-related existed in the tree before this. The question was the one `/prettier`, `/minify`, and `/webp` each already answered for their own engine: reach for the obvious library, or for what the platform already does.

### Decision

`src/mcp/server.ts` speaks MCP over stdio with no SDK. `src/mcp/stdio.ts` buffers newline-delimited UTF-8 frames on an injected stream, dispatches `initialize`, `notifications/initialized`, `ping`, `tools/list`, and `tools/call`, and writes JSON-RPC responses back — about 150 lines, generic over a tool table it is handed rather than wired to this project's own tools. `src/mcp/tools.ts` is that table: one entry per tool, each a name, a description, a zod input schema, and a `run`. The `inputSchema` reported to `tools/list` comes from `z.toJSONSchema(input, { io: 'input' })`, which zod 4.6.7 already ships, so one schema per tool produces both the protocol's JSON Schema and the runtime validation with nothing to keep in sync by hand.

The server is built by its own Vite config (`vite.mcp.config.ts`) rather than a flag on `vite.config.ts`: `tanstackStart()` owns the environments and the builder there, and the app's SSR build inlines every dependency, which is the opposite of what a Node process launched from a path needs.

### Consequences

- Given up, and worth naming so it can be pushed back on: HTTP and SSE transport, resources, prompts, sampling, progress notifications, and automatic tracking of protocol revisions. Each is additive, and the cost of adding one is a change to `stdio.ts` alone, not to the tool table.
- `initialize` echoes the client's `protocolVersion` back unchecked rather than validating it against a supported list. A tools-only server has no revision-specific surface to validate against; the shortcut carries its own comment naming when to upgrade.
- A new tool is one more entry in `tools.ts`. `stdio.ts` needs no change to carry it.
- A diagnostic written to stdout would corrupt the protocol stream, so the module writes JSON-RPC and nothing else; anything else goes to stderr.

### Rejected alternatives

- **`@modelcontextprotocol/sdk` 1.32.2.** It carries 17 runtime dependencies — `express`, `hono`, `@hono/node-server`, `cors`, `jose`, `ajv`, `eventsource`, `pkce-challenge` among them — and not one of them serves a stdio, tools-only server. Its HTTP transport, its auth layer, and its own schema validation all exist for a surface this server does not expose. It would replace roughly 150 lines of newline-delimited JSON-RPC in a project whose dependency rule already turns down a package that saves a few lines over what the platform does (`rules.md`, "Dependencies").
- **A WebP tool alongside the others.** `toWebp` converts on the browser's own canvas, and no installed dependency can encode WebP in a Node process. Shipping one would mean `sharp` or `@jsquash/webp`, reversing this document's own decision on `/webp` for a surface nobody has asked for yet. `/webp` stays browser-only and has no MCP tool.

## Decision: an MCP tool returns its whole report in one call (owner, 2026-12-17)

### Context

The web app runs a scan or an audit, holds the result in memory under an id, and navigates the browser to a page that reads it back. The obvious translation to MCP is the same split: a `run_audit` tool returning an id, and a `get_audit` tool fetching the report. The question was whether that split carries any weight away from a browser.

### Decision

`audit_site` and `compare_sites` block and return the finished report as text, rendered by `toAuditMarkdown` and `toMarkdown` — the same renderers the download buttons use. There is no follow-up tool.

The result still passes through `holdAudit`/`holdScan`, and the returned text leads with the id, so the MCP path stays the web path rather than a parallel one, and a result stays referenceable while it lives.

### Consequences

- The id a tool returns resolves only inside the MCP process. The web app runs in a different process with a store of its own, so an id from one cannot be opened in the other. Neither is a database, and this does not make one.
- An audit is a bounded ~40 requests and finishes in seconds, which a single blocking call handles. A scan of two large sites takes longer; if a client's own timeout ever becomes the limit, that is the signal to revisit this, not the tool count.
- `compare_sites` takes two origins and no WXR branch. A multi-megabyte WordPress export passed as a JSON-RPC string argument is the wrong shape for the transport — `MAX_WXR_BYTES` would be reached by the frame before the validator ever saw it.

### Rejected alternatives

- **An id plus a `get_audit`/`get_scan` follow-up, mirroring the routes.** The split exists because a browser *navigates* between the form and the result page. MCP has no navigation, so the second tool buys a client nothing and costs it a round trip, a tool slot in every listing, and a way to hold an id that has since expired.

## Decision: a module that defines a server function exports nothing else (2026-12-17)

### Context

Giving the MCP server the web app's own runners looked free: `audit` and `scanSites` already existed, already went through the one fetcher, and already carried every network rule. Exporting them where they sat — `src/server/audit/run.ts` and `src/server/scan.ts` — reused them without a wrapper layer, and the suite stayed green through all of it.

It was not free. A page that calls a server function imports the module that defines it, so the bundler builds the browser a copy of that module with each handler body replaced by an RPC stub and the rest dead-code eliminated. A runner exported beside its server function is not dead: the export has to survive, and so does every import it needs. `audit` reaches the resolver and the TLS layer, `scanSites` reaches the resolver through the fetcher, and Node's own modules behind those are stubs in a browser that throw on property access. The throw happened while the client entry was still evaluating, so React never hydrated — on every page, not only `/audit`. The symptom was a form that looked ordinary and, when submitted, reloaded the same path with a bare `?`: the browser handling a submit no listener was attached to, discarding what had been typed. Production hid it, because Rollup's tree-shaking is thorough enough to drop the runner from the real build; only the dev server, which does not tree-shake across modules, ever showed it.

### Decision

A module that defines a server function exports its server functions and the types the pages read, and nothing more. Work a second surface needs lives in its own module, reached from inside a handler: `src/server/audit/audit.ts` and `src/server/scanSites.ts`. The one live reference is then inside a body the client never receives, and the import goes with it.

`tests/repo.test.ts` holds this as a tree-wide rule rather than a convention, since nothing about the mistake is visible in a type error, a lint, or a passing unit suite.

### Alternatives

- **Keep the export and accept it.** Rejected: it was already broken in dev, which is where the tool is developed, and it rests on a bundler's tree-shaking being thorough enough — an invariant nothing checks and a dependency bump can change.
- **Have the MCP server hold its own copy of each runner.** Rejected for the reason the MCP decision record gives: two copies of the audit drift, and the copy that drifts is the one no form exercises.
- **Mark the server modules server-only so the client never loads them.** Not available: the pages have to import these modules, since that is where the RPC stubs live.

### Consequences

One more module per surface, and an import hop from `run.ts` to `audit.ts`. In exchange, what reaches the browser is decided by a rule a test enforces, rather than by how well a bundler happens to eliminate dead code.

## Decision: one QR matrix feeds the preview and both downloads, with the quiet zone added at render time (owner, 2027-01-01)

### Context

`/qr`'s encoder returns one matrix per line: a plain grid of dark and light modules. That matrix has three consumers — the on-screen preview, the downloaded SVG, and the downloaded PNG — and each needed a decision about how the matrix becomes pixels or markup, inside the shape the rest of the suite already sets: no markup string reaches a raw-HTML sink anywhere in this tree, and a browser-only canvas tool reaches its engine through a dynamic `import()` guarded by `import.meta.env.SSR`, the pattern `/minify` and `/webp` already use.

### Decision

- **One matrix, three renderers, no redundant encoding.** A line is encoded once per error-correction level; the preview, the SVG download, and the PNG download all read that one matrix rather than each calling the encoder again.
- **The preview draws the matrix as path data in JSX, never as a markup string.** One function turns a matrix into a single SVG path `d` string; the standalone SVG document the download produces wraps that same string, and the preview reuses it inside a JSX `<path d={...}>` rather than handing a markup string to a raw-HTML sink, since this repo sends no markup string to one anywhere in the tree.
- **The PNG is drawn from the matrix, on a canvas, never by loading the SVG into an `Image`.** Loading an SVG into an `Image` and drawing that to a canvas taints the canvas in some browsers, which would block the PNG download from ever resolving; drawing the matrix's own modules with `fillRect` avoids that path entirely.
- **The quiet zone is a rendering concern, not a property of the matrix.** The encoder's own border is turned off, so the matrix is exactly as wide as the code's modules; the preview, the SVG, and the PNG each add their own quiet zone in modules at render time. The matrix stays the one shared fact about a line's code, and the border becomes a choice each renderer makes for its own medium: a thin border on a small on-screen preview, and a standard four-module border on the exported SVG and PNG, which a phone camera needs to lock onto at a normal reading distance.

### Consequences

- A change to the border width is a one-line change in a renderer, never a re-encode.
- The SVG the download produces and the path the preview draws can never drift apart, since they are the same string.

### Rejected alternatives

- **Re-encoding the line separately for the SVG and PNG downloads.** It would run the same encode twice per download for no reason, and risks a subtly different matrix if a renderer ever called it with different options than the preview did.
- **Loading the downloaded SVG into an `Image` to draw the PNG.** Less code, but an SVG-to-`Image`-to-canvas path taints the canvas in some browsers, which silently breaks `toBlob` rather than producing a visibly wrong PNG.

## Pending decisions

- **Vulnerability data.** Plugin and theme versions are reported as inventory, not checked against a CVE feed. Checking them means a third-party API (WPScan) with a key and a rate limit, and it changes the tool's promise from "what differs" to "what is vulnerable". Waiting for the owner to open it; it is a roadmap entry, not part of `plan-00001`.
- **Scan progress.** The scan is one synchronous server function. Streaming progress (SSE or a job queue) is worth it above roughly 100 pages per site; below that a pending state is honest enough. Trigger: a page cap above 100 per site (`roadmap-00001`, R-2). The owner accepted the pending state for now (2026-11-30).
- **The in-memory store on Workers.** Decided to accept, not fix, as part of landing the deployment; see "Cloudflare Workers is the deployment target" above and `issue-00005` for the fix shape.

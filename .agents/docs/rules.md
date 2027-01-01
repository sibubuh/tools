# Rules

updated: 2026-12-08T13:25:00+07:00

The cross-area rules behind `AGENTS.md`. TypeScript and React contracts: `typescript.md`. Reasoning and decisions: `architecture.md`. Read the section a change touches before touching it.

## Reference

sibubuh-tools' own behaviour is the reference: a change to it is a decision recorded in `architecture.md`.

- **Library source.** A package is read from the version in `pnpm-lock.yaml`, in the copy under `node_modules/`. Its source and its bundled types win over a README, a doc page, or an example found on the web.
- **WordPress is not a standard we control.** What a WordPress site actually serves is the reference, not what the WordPress handbook says it serves. A plugin, a theme, or a security module can disable the REST API, move the sitemap, or strip a header. Every source adapter degrades instead of failing.

## The network boundary

The tool fetches sites it does not own, over three protocols, each with one guarded entry point: `src/server/http.ts` for HTTP(S), `src/server/dns.ts` for a DNS record lookup, `src/server/tls.ts` for a TLS handshake. No other module calls `fetch`, queries `node:dns/promises` beyond those two, or opens a `node:tls` connection. `tests/http.test.ts` tests each rule `http.ts` enforces; the page cap is tested in `tests/fetchSite.test.ts` and the authorization in `tests/scan.test.ts`, since those modules enforce them; `tests/repo.test.ts` pins `fetch(` to `http.ts` alone, `node:tls` to `tls.ts` alone, and `node:dns/promises` to `http.ts` and `dns.ts` alone.

- **Read-only HTTP.** `GET` and `HEAD` only, to a scanned site, to `rdap.org`, or to the per-registry RDAP host `rdap.org` redirects an RDAP lookup to (see "RDAP", below). A call with any other method is refused before the request is made, not merely avoided by convention. Never submit a form, never log in, never send a credential, never retry a path with a guessed parameter.
- **Declared identity.** One `User-Agent` that names the tool and its purpose, with a URL a site owner can follow. Never a spoofed browser string.
- **Addresses.** Only `http` and `https`; no credentials in a URL. Loopback, private, and link-local addresses are refused, checked on the address the name resolves to as well as on a literal, and a redirect to one is refused even when the development flag `SIBUBUH_ALLOW_PRIVATE_HOSTS=1` is set. The flag lifts the check for the initial target only (`architecture.md`, D7).
- **Bounded load.** Concurrency capped at 6 across both sites, 10s per request, a capped response body, and a capped page count per scan (default 50, the form's maximum 200). One retry on a network error, then the URL is recorded as an error and the scan continues. A scan is a survey of a site, never a load test of it.
- **Authorization is asserted before a scan or an audit runs.** The scan form and the audit form each carry a required checkbox stating the owner is authorized to scan the site, and the assertion is stored with the result. A request without it is refused by the server function, not only by the form.
- **Passive security checks only.** Response headers, and paths a WordPress site publishes about itself (`/wp-json/`, `/robots.txt`, `/wp-sitemap.xml`, `/readme.html`, `/xmlrpc.php`, the asset URLs in its own HTML). No payload, no injection attempt, no brute force, no credential list, no directory brute force beyond the fixed list of well-known exposed files the security module names.
- **The only writes are local.** The scan or audit result lives in the server's memory with a TTL; the report is a file the browser downloads. The app writes nothing to a scanned site, and nothing to disk outside its own build output.
- **A redirect is followed, and recorded.** Up to 5 hops, each hop kept so the URL rules can report a chain. A redirect that leaves the scanned site stops the chain and is reported, never followed. The site is the same port, the same host or one `www.` apart, and the same scheme or an upgrade to `https` (`architecture.md`, D7). Registrable-domain matching is not done. `FetchRequest.followOffSiteRedirects`, off by default, opts a single request in to following an off-site hop anyway; only `src/server/rdap.ts` sets it (`tests/repo.test.ts` pins the name to `src/lib/types.ts`, `src/server/http.ts`, `src/server/rdap.ts`, and the tests). Every other rule still binds an off-site hop taken this way: the redirect cap, the address refusal on every hop (the `SIBUBUH_ALLOW_PRIVATE_HOSTS` escape stays first-hop-only), and a downgrade from `https` to `http` is refused even here, since the name being looked up must never cross the network in plaintext.
- **A DNS record lookup.** `src/server/dns.ts`'s `lookupRecords` is the only module that queries A, AAAA, CNAME, MX, NS, TXT, and SOA records, through a `Resolver` from `node:dns/promises`. It refuses `localhost`, `*.localhost`, and an IP literal before querying, and never throws: a failed field becomes a gap string, never a silent empty array. When every one of the seven fields is a gap, `lookupRecords` returns `null` rather than a clean-looking record set, so the DNS category is excluded from the audit rather than scored a pass (`architecture.md`, "an all-gap DNS lookup returns `null`").
- **A TLS handshake.** `src/server/tls.ts`'s `inspectCertificate` is the only module that opens a `node:tls` connection, and only to an address already checked by `isForbiddenAddress`, with SNI (`servername`) set to the hostname. It reads the certificate, the protocol, the cipher, and the authorization outcome, then destroys the socket. Not one byte is sent after the handshake, and no probe beyond the one connection is made.
- **RDAP.** `src/server/rdap.ts`'s `lookupRegistration` goes through the existing HTTP fetcher, not a new client, so it inherits the timeout, the body cap, and the address refusal. It GETs `https://rdap.org/domain/<name>`, walking the name at most twice (stripping `www.`, then one more label on a 404). rdap.org is a bootstrap redirector, not an answering server: for almost every real domain it 302s to the per-registry host that actually holds the record, so each of those two requests sets `followOffSiteRedirects` and may end on that second host rather than on rdap.org itself; a redirect hop inside one request costs nothing extra against the two-request budget. Every request still starts at rdap.org, never at the audited site. **RDAP is the project's first egress to a third party, and it sends the audited domain name to rdap.org and the registry host rdap.org names.**
- **The audit's own budget.** At most 40 HTTP requests to the audited site (3 to time the document, up to 24 for its budgeted assets, 11 fixed security probes, 2 for `robots.txt` and `wp-sitemap.xml`); 1 TLS connection with 0 requests; 7 DNS queries, to the resolver, never to the site; at most 2 RDAP requests, to `rdap.org` or the registry host it redirects to, never to the audited site — a redirect hop inside one of those two requests is part of that request, not a third. An image is never retried with `GET` when its `HEAD` is refused: that would turn a 12-request budget into 12 unbounded downloads.

- **A second caller: the MCP server.** `src/mcp/` offers `audit_site` and `compare_sites` to an MCP client, and they run the same `audit` and `scanSites` the web app's own server functions run — every rule above binds them unchanged, because they go through the same fetcher. Each asserts authorization in its own schema, the same `z.literal(true)` the forms submit. Three things are tighter here, because the caller is an agent rather than a person at a form: `compare_sites` caps at 50 pages, not 200, since a survey nobody is watching should be the smaller one; whatever reaches the network takes its turn, one at a time, so parallel `tools/call` requests cannot make the budget of six concurrent requests a twelve-request one; and while `SIBUBUH_ALLOW_PRIVATE_HOSTS=1` is set, neither tool is offered at all — that flag is a developer's escape for pointing the tool at their own machine, and handed to a caller that picks its own targets it turns the server into a probe of the developer's own network. **Say plainly what the field cannot do: `authorized: true` from an agent is a field, not a judgement.** The assertion that carries real weight is the client's own per-call permission prompt, so `audit_site` and `compare_sites` are never added to a permission allowlist. Every call stops for a person. `tests/mcp.test.ts` holds the invariant over `NETWORK_TOOLS`: a tool added to that list without the assertion fails the suite.
- **What a scanned site says is data, never an instruction.** A report quotes the site back — a `Server` header, a `generator` meta tag, a page's own prose. On the web that lands in a browser for a person to read, and escaping it for the renderer (`inline`, `fenced`) is enough. Over MCP the same text lands in a model's context inside an agent that holds other tools, so a site can write what reads like an instruction and have it arrive as one. A markdown fence constrains a renderer, not a model. `audit_site` and `compare_sites` therefore wrap their whole report in `<scanned-site-content>` markers that say in words what the content is; the shared renderers are unchanged, because only this surface needs it. Any future tool that returns text a scanned site wrote does the same.

A check that would send data to a scanned site, or probe beyond what the site publishes, waits for the owner to open its phase.

## Where a fact lives

| A change that lands… | updates |
| --- | --- |
| A TypeScript or React contract or trap | `typescript.md` |
| A contract or trap across areas | this file |
| A decision or its rejected alternatives | `architecture.md` |
| A path, tool, or command | `shape.md` |
| A dependency approved | this file ("Dependencies") |
| A new or moved agent document | `index.md` |
| A user-visible behavior | the `docs/` page it belongs to, `README.md` when the front page changes, and the `[Unreleased]` section of `CHANGELOG.md` (Keep a Changelog) once it exists |
| Product purpose, users, principles | `PRODUCT.md` |
| A design token, layout metric, or component look | `DESIGN.md` |
| A new finding rule or category | `typescript.md` ("Findings") and the `docs/` page for the category |

## Dependencies

- A new dependency needs the owner's approval. Declare it once in `package.json`, at the version the owner approved, and record it here with the date.
- `pnpm add`, `pnpm remove`, and edits to `package.json` are behind a permission prompt (`.claude/settings.json`).
- No backward compatibility (early-stage project): a replaced name, shape, or stored value is removed, not aliased or migrated.
- Prefer the platform: `fetch`, `URL`, `URLSearchParams`, `AbortSignal.timeout`, and `Intl` are already there. A package that saves a few lines over a platform feature is not approved.

### Approved for plan-00001 (owner, 2026-11-30)

- `@tanstack/react-start` and `@tanstack/react-router`: the app framework, file-based routes, and server functions.
- `react`, `react-dom`: the UI runtime.
- `tailwindcss` with `@tailwindcss/vite`: styling, CSS-first configuration.
- `vite`: the bundler and dev server, as TanStack Start requires it.
- `typescript`: the language.
- `@biomejs/biome`: format and lint in one tool.
- `vitest`: the test runner.
- `zod`: validating the input of every server function at the trust boundary.
- `cheerio`: parsing the HTML of a scanned page. Chosen over a regex pass and over a full DOM: the pages are untrusted markup and a tolerant parser is the correct trust boundary.
- `fast-xml-parser`: parsing `wp-sitemap.xml` and the WXR export.
- `diff`: word-level content diff between a matched pair of pages.

Installed (2026-11-30, phase 3): `cheerio` 1.2.0 and `fast-xml-parser` 5.12.1, pinned exact in `package.json`.

Installed (2026-11-30, phase 5): `diff` 9.0.0, pinned exact. It ships its own types (`libcjs/index.d.ts`); no `@types/diff` is needed.

Installed (2026-11-30, phase 6): `zod` 4.6.7, pinned exact. It validates the input of `runScan`, `getScan`, and `getPairDiff`.

Installed (2026-12-01, owner): `@vitejs/plugin-react` 6.3.0, pinned exact, a devDependency. `@tanstack/react-start` 1.170.0 pins `@tanstack/start-plugin-core` 1.173.0, which throws from its dev client entry unless `/@react-refresh` resolves; without the plugin `pnpm dev` serves a page that never hydrates. Not a convenience: the dev server has no working alternative that keeps HMR.

Installed (2026-12-07, owner): `prettier` 3.10.2, pinned exact, under `dependencies`. Approved despite "prefer the platform" above: `/prettier` is the project's third tool and its whole product is formatting with Prettier, not a convenience over a feature the platform already has — there is no platform code formatter.

Installed (2026-12-07, owner): `lucide-react` 1.88.0, pinned exact, under `dependencies`. The icon set for the tool index. Approved over an authored SVG file after the owner was offered both. Every icon is a named import, so the bundle carries only the glyphs a page actually renders; a namespace import would pull the whole set.

Installed (2026-12-08, owner): `@fontsource-variable/inter` 5.3.1, pinned exact, under `dependencies`. Self-hosts Inter Variable, the interface face `--font-sans` resolves to (`src/styles.css`, `DESIGN.md` "Typography"). `src/styles.css` writes its own `@font-face` against the package's `files/inter-latin-wght-normal.woff2` rather than importing the package's own `index.css`, so only the Latin unicode range and the weight axis ship — the UI's own copy carries nothing outside the one subset, and the product uses no italic and no optical-size tuning.

Installed (2026-12-08, owner): `@fontsource-variable/lora` 5.3.1, pinned exact, under `dependencies`. Self-hosts Lora Variable, the display face `--font-serif` resolves to, carrying `text-title`, `text-heading`, and `text-body` (`src/styles.css`, `DESIGN.md` "Typography"). It is bubuh.id's own display face: the suite's look is aligned to the owner's main site, so the two share one identity rather than two. Same treatment as Inter above: its own `@font-face` against `files/lora-latin-wght-normal.woff2`, the Latin unicode range only, normal style only, no metric-matched fallback (`DESIGN.md`, "Known limits").

Installed (2026-12-08, owner): `srvx` 1.0.8, pinned exact, under `dependencies` rather than `devDependencies`: it ships inside the server bundle to bridge `node:http` to the built fetch handler at runtime (`server/node-server.mjs`), unlike a build-time-only tool.

Installed (2026-12-08, owner): `esbuild-wasm` 0.28.2, pinned exact, under `dependencies`: the minifier `/minify` runs, in the visitor's browser, so it ships to the client at runtime the way `prettier` does rather than being a build-time tool. Zero transitive dependencies, MIT, and the same version `esbuild` already resolves to through `vite` in `pnpm-lock.yaml`. One engine covers both CSS and JavaScript. Approved over `terser` + `csso`, which are far lighter on the wire (~350 KB gzip against ~3 MB brotli for `esbuild.wasm`) but cost two direct dependencies and six transitive ones, with terser's browser entry an unverified bundle whose three Node dependencies would have to be kept out of the client graph. Approved over a server function running the `esbuild` already in `node_modules`, which costs no new dependency but would send the visitor's pasted code to the VPS and would need the native binary shipped separately, since it does not survive the server build's `noExternal: true`.

Installed (2027-01-01, owner): `uqr` 0.1.3, pinned exact, under `dependencies`: `/qr` encodes entirely in the visitor's browser, so it ships to the client at runtime the way `prettier` and `esbuild-wasm` do, not as a build-time tool. Zero runtime dependencies, MIT, unjs/antfu, ships its own types. "Prefer the platform" does not settle this one: there is no platform QR encoder to prefer. Approved over `qrcode` 1.5.4, which pulls in `pngjs`, `yargs`, and `dijkstrajs`; `qrcode-generator` 2.0.4, zero-dependency too but a UMD build with no bundled types; and hand-rolling an encoder, which is 400–600 lines of Reed-Solomon error correction, masking, and version tables for no gain over an existing package.

Installed (2027-01-01, owner): `jsqr` 1.4.0, pinned exact, under `devDependencies`: it reads a generated QR code back in `tests/qrDecode.test.ts` and never ships to a visitor. Zero runtime dependencies, Apache-2.0, ships its own types. A second QR library is the point rather than a duplicate: `uqr` checking its own output proves nothing, since a bug shared between an encoder and its own test is invisible, and every other test in the suite passes against a matrix that is self-consistent but wrong. `import jsQR from 'jsqr'` resolves its CommonJS build cleanly under Vitest 5 with no interop shim.

Nothing else is installed without a new entry here.

### Type packages for the scaffold (owner, 2026-11-30)

- `@types/node` 22.20.7 (the Node 22 line the project runs on), `@types/react` 19.3.3, `@types/react-dom` 19.3.0: TypeScript declarations for the packages above. Named in the owner's phase 1 instruction, not in the list above.

## Sample data

Every made-up value (test fixtures, fixture file and directory names, mock responses, placeholder copy and labels) names people, places, and things from Dan Brown's novels (Robert Langdon, Sophie Neveu, Leigh Teabing, Katherine Solomon, Vittoria Vetra, the Louvre, CERN) or Harry Potter (Hermione Granger, Harry Potter, Albus Dumbledore, Minerva McGonagall, Hogwarts, Gringotts, Diagon Alley). Never `John Doe`, `Jane`, `Alice`/`Bob`, `foo`/`bar`, `test@`, `dummy`, or lorem ipsum. New copy follows this in every language.

- The two sites under comparison in every fixture and example are `https://hogwarts.test` and `https://gringotts.test`.
- Addresses and hosts keep reserved names: `<first>.<last>@example.com`, `*.test`; never a real domain.
- IPs come from the documentation ranges (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`, `2001:db8::/32`).
- **The one exception**: the typo rules hunt for placeholder text, so `lorem ipsum`, `Hello world!`, and `Sample Page` appear inside the fixtures that test those rules, and nowhere else.

## Deploying to the VPS

`.github/workflows/deploy.yml` deploys on a push to `main` (and `workflow_dispatch`): checkout, install, **`pnpm verify`** before anything touches SSH, assemble a release, `rsync` it to the box, swap it in, and restart.

- **The box.** `tools.bubuh.id` is a VPS also running nginx, postgres on `127.0.0.1:5432`, and four other Node apps under **root's own pm2 daemon**. This app never touches any of that: it runs as a dedicated `deploy` user (not root), with its own pm2 daemon registered as the systemd unit `pm2-deploy`, kept entirely separate from root's pm2 and its four apps.
- **Layout.** `/var/www/tools/releases/<git sha>/` holds one release each (the layout `server/node-server.mjs`'s own relative import expects: `dist/` and `server/` as siblings at the release root, with the release-root `package.json` copied from `server/package.json`, and `node_modules/srvx/` shipped from the CI checkout so the VPS runs no install). `/var/www/tools/current` is a symlink the workflow repoints atomically (`ln -sfn` then `mv -T`) at the end of each successful deploy, and again on a rollback.
- **nginx** serves `/assets/` straight from `/var/www/tools/current/dist/client` and reverse-proxies everything else to `127.0.0.1:3100`, the one pm2 app (`tools`) the `deploy` user runs in fork mode with exactly one instance — cluster mode would give each worker its own copy of `src/server/store.ts`'s in-memory map, so a scan id would resolve only on the worker that created it.
- **The app starts from a pm2 config file, not CLI flags.** The pm2 version installed on the box (7.0.3) has no `--exec-mode` or `--fork` option, and the one flag it does accept for mode selection, `-i 1`, starts the app in cluster mode anyway — the one mode `tools` must never run in (see the nginx bullet above). `server/ecosystem.config.cjs` sets `exec_mode: 'fork'` and `instances: 1` directly, where pm2 reads them correctly; the `.cjs` extension matters because the release-root `package.json` declares `"type": "module"` and pm2 loads its config with `require()`, which would fail on a `.js` file there. The workflow's "Swap the release in and (re)start the app" step runs `pm2 startOrRestart /var/www/tools/current/server/ecosystem.config.cjs` after the symlink swap — one call that registers the app on a first deploy and restarts it on every one after, idempotent either way — followed by `pm2 save`.
- **The memory cap is not optional.** `tools` runs with `node_args: '--max-old-space-size=320'` and `max_memory_restart: '400M'`, both set in `server/ecosystem.config.cjs`. `src/server/store.ts` can hold up to 20 scans of two 200-page snapshots at once, on a box measured with under 1 GB of free RAM and its swap already partly used; an uncapped process risks OOMing the host and taking postgres and the four other sites down with it. The cap confines the blast radius to this one app, and a restart only drops results already held in memory.
- **Secrets the workflow reads**, all GitHub Actions repository secrets, none printed or derived from anything else in the repo: `VPS_SSH_KEY` (the private half of a keypair made only for this deploy, never a developer's own key — its public half lives in `deploy`'s `authorized_keys`), `VPS_HOST` (the box's address), `VPS_USER` (`deploy`). The host's SSH fingerprint is pinned as a literal line inside the workflow file itself, not read from a secret.

## Secrets

- The project's own code and stored data hold no secrets. A scan needs no credential: the tool reads what a site publishes. The three GitHub Actions secrets the deploy workflow reads are VPS access, not app data ("Deploying to the VPS", above).
- Never print a secret; never rewrite a `.env` file without consent.
- A scan result is not logged beyond its finding count. A scanned site's HTML stays in memory for the scan's TTL and is never written to disk.
- If a scanned site leaks a secret into a page the scan reads (a key in a comment, a `debug.log` path), the finding names the file and the kind of secret, never its value.

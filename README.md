# sibubuh-tools

Six tools: compare two WordPress sites and get one list of what differs and what to fix, audit one page across six categories, format a snippet with Prettier, minify a snippet of CSS or JavaScript, convert an image to WebP, or turn a list of lines into QR codes.

**Compare two sites** (`/compare`): give it two addresses, and it reads what each site publishes, pairs the pages up, and reports every difference that matters, with the evidence quoted and the fix named. Built for the checks you run before a launch, after a handover, or against a competitor.

**Audit one page** (`/audit`): give it one address, and it scores the page across security, performance, SEO, DNS lookup, SSL, and domain expiration. It reads the page over the network and looks up its DNS, certificate, and domain registration; it does not open the page in a browser, so it reports no Core Web Vital.

**Prettier playground** (`/prettier`): paste source code, pick a language, and tune Prettier's formatting options. Formats entirely in your browser; nothing is uploaded to a server.

**Minifier** (`/minify`): paste CSS or JavaScript and see how many bytes a minifier saves. Runs entirely in your browser; nothing is uploaded to a server.

**WebP converter** (`/webp`): drop in one or more images and get WebP back, with the bytes each one saved. Runs entirely in your browser; nothing is uploaded to a server.

**QR code generator** (`/qr`): paste one address or line of text per line and get a QR code back for each, as SVG or PNG. Runs entirely in your browser; nothing is uploaded to a server.

See [PRODUCT.md](PRODUCT.md) for what it is for and what it deliberately is not.

## Status

Early. `/` lists six tools, all built. The comparison tool reads two sites, compares them across five categories, and downloads the findings as Markdown or JSON. The site audit scores one page across six categories, performance among them, and downloads the same way, grouped by category. The Prettier playground formats sixteen languages in the browser and puts the result in a shareable link. The minifier shrinks CSS and JavaScript in the browser and reports the bytes saved. The WebP converter shrinks images to WebP in the browser and reports the bytes saved. The QR code generator turns a list of lines into a QR code each, downloadable as SVG or PNG, entirely in the browser. What each tool does is in [docs/](docs/index.md).

## How it reads a site

This section describes the comparison tool.

- The WordPress REST API (`/wp-json/wp/v2/`) for the page inventory, falling back to the sitemap when the API is off.
- Each page's HTML for the title, the meta description, the headings, the links, and the text.
- A WordPress export file (WXR) when you want to compare offline.

A scan reads at most 200 pages per site and keeps its result for one hour.

Scanning is read-only: `GET` and `HEAD` only, a capped number of requests, a declared user agent, and nothing that logs in or submits. The security checks read response headers and the paths a WordPress site publishes about itself. Scan only sites you are authorized to scan.

## Development

```sh
pnpm install
pnpm dev        # the dev server
pnpm verify     # format, lint, typecheck, test, build
```

Requires Node 22 and pnpm 10.

## Use it from Claude Code

The code tools are also reachable over MCP, on stdio, from Claude Code or any other MCP client:

```sh
pnpm build:mcp
claude mcp add sibubuh -s project -- node "$PWD/dist/mcp/server.js"
```

`.mcp.json` at the repository root already names the server, so a project-scoped install needs nothing more. `/mcp` lists it once added.

Four tools. `format_code` and `minify_code` are the same formatter and minifier `/prettier` and `/minify` run, and work entirely on your own machine. `audit_site` and `compare_sites` read sites over the network, the same way the web tools do: `GET` and `HEAD` only, a capped number of requests, and nothing that logs in or submits.

Those last two need a word of care. The web forms ask a person to tick a box confirming they are authorized to scan the site; over MCP that box becomes a field an agent fills in, which is a weaker thing. Leave `audit_site` and `compare_sites` off your permission allowlist, so every call stops and asks you first. Scan only sites you are authorized to scan.

Each tool's inputs, the limits that bind it, and what it will not do are in [Using the tools from Claude Code](docs/mcp.md).

## Deployment

The app deploys to Cloudflare Workers:

```sh
pnpm deploy:worker
```

This builds the app and publishes it with Wrangler. It needs a one-time `wrangler login` to
authenticate with the Cloudflare account that owns the Worker. One category, the SSL scanner, is
not available on this platform and does not appear in a hosted audit's report; every other category
works the same as running the app yourself.

Working on this with an AI agent: start at [AGENTS.md](AGENTS.md).

## Credits

The agent system — the working rules, the `.agents/docs/` ledger, and the project skills — is adapted from [riipandi/fmc](https://github.com/riipandi/fmc).

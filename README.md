# sibubuh-tools

Two tools for a WordPress site: compare two sites and get one list of what differs and what to fix, or check one page's delivery and get a score.

**Compare two sites** (`/compare`): give it two addresses, and it reads what each site publishes, pairs the pages up, and reports every difference that matters — with the evidence quoted and the fix named. Built for the checks you run before a launch, after a handover, or against a competitor.

**Check one page's delivery** (`/speed`): give it one address, and it reads what the server sends for that page and scores how it is delivered. It reads the page over the network — it does not open it in a browser, so it reports no Core Web Vital.

See [PRODUCT.md](PRODUCT.md) for what it is for and what it deliberately is not.

## Status

Early. `/` lists both tools, and both are built. The comparison tool reads two sites, compares them across five categories, and downloads the findings as Markdown or JSON. The delivery check measures one page's server response, weight, delivery, and images, scores it, and downloads the same way. What each finding means is in [docs/](docs/index.md).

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

Working on this with an AI agent: start at [AGENTS.md](AGENTS.md).

## Credits

The agent system — the working rules, the `.agents/docs/` ledger, and the project skills — is adapted from [riipandi/fmc](https://github.com/riipandi/fmc).

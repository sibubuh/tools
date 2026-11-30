# sibubuh-tools

Compare two WordPress sites and get one list of what differs and what to fix: content, URLs, typos, SEO, and security.

Give it two addresses. It reads what each site publishes, pairs the pages up, and reports every difference that matters — with the evidence quoted and the fix named. Built for the checks you run before a launch, after a handover, or against a competitor.

See [PRODUCT.md](PRODUCT.md) for what it is for and what it deliberately is not.

## Status

Early. The tool reads two sites, compares them across five categories, and downloads the findings as Markdown or JSON. What each finding means is in [docs/](docs/index.md).

## How it reads a site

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

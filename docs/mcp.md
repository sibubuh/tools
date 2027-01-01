# Using the tools from Claude Code

The same tools the web pages run are also reachable over MCP, on stdio, from Claude Code or any other MCP client. An agent working inside a WordPress repository can format a snippet, minify a stylesheet, or audit a site without a round trip through a browser.

Four of the six tools are offered. The WebP converter cannot be: it converts on your browser's own canvas, and there is nothing outside a browser for it to use. The QR code generator is not offered for a different reason — its encoder would run outside a browser perfectly well, it simply is not offered today.

## Setting it up

```sh
pnpm build:mcp
claude mcp add sibubuh -s project -- node "$PWD/dist/mcp/server.js"
```

The repository already names the server at project scope, so the install needs nothing beyond the build. `/mcp` lists it once added, and `/mcp` again shows the four tools.

The build is a separate step from the app's own, and it is not part of `pnpm verify`. After pulling a change that touches any of these tools, run `pnpm build:mcp` again; the client runs what was last built, not the source.

For a client other than Claude Code, point it at `node dist/mcp/server.js` with the repository as the working directory. The server speaks stdio only: there is no HTTP endpoint, no port, and nothing to expose to a network.

## The four tools

| Tool | What it takes | What it gives |
| --- | --- | --- |
| `format_code` | `source`, `language`, `options` | the formatted code |
| `minify_code` | `source`, `language`, `options` | the minified code and a size line |
| `audit_site` | `url`, `authorized` | the audit as Markdown, led by its id |
| `compare_sites` | `originA`, `originB`, `authorized`, and four settings | the findings as Markdown, led by its id |

### `format_code`

Prettier, in the sixteen languages the playground supports: `javascript`, `typescript`, `flow`, `json`, `json5`, `jsonc`, `css`, `scss`, `less`, `html`, `vue`, `angular`, `markdown`, `mdx`, `yaml`, and `graphql`.

`options` is optional, and holds any Prettier option named in [Using the Prettier playground](prettier.md) — `printWidth`, `singleQuote`, `semi`, `tabWidth`, and the rest. An option the chosen language does not honour is dropped rather than passed on, the same way the playground's panel only shows the controls that apply. Anything you leave out keeps Prettier's own default.

Code that does not parse comes back as an error carrying Prettier's own message, with the line it gave up on.

### `minify_code`

esbuild, for `css` or `javascript`. `options` takes the same five the playground offers: `minifyWhitespace`, `minifyIdentifiers`, `minifySyntax`, `target`, and `legalComments`. All three `minify*` switches are on unless you turn one off.

The result is the minified code, then a blank line, then the sizes:

```
393 B → 266 B (32% smaller), 182 B gzipped
```

`minifyIdentifiers` and `target` apply to JavaScript only; passing either for CSS has no effect.

### `audit_site`

One page, scored across security, performance, SEO, DNS lookup, SSL, and domain expiration, exactly as [Reading a site audit](audit.md) describes. `url` must be `http` or `https`. The reply is the Markdown report, the same one the result page downloads.

### `compare_sites`

Two sites, compared across content, links, typos, SEO, and security, as [Reading a report](index.md) describes. Beyond the two addresses:

- `match`: `fuzzy` (the default) or `strict`, how a page on one site is paired with a page on the other.
- `source`: `auto` (the default), `rest`, or `sitemap`, where the page inventory comes from.
- `maxPages`: 20 by default, 50 at most.

Comparing a WordPress export (WXR) is not offered here. An export is a file of several megabytes, and a tool call is a poor way to carry one; use `/compare` in the browser for that.

## Authorization

Both networked tools require `authorized: true`, and refuse the call without it. That field is the web form's checkbox, and it is a weaker thing: on the page a person ticks a box, here an agent fills in a field.

**Leave `audit_site` and `compare_sites` off your client's permission allowlist.** The assertion that carries real weight is your client's own permission prompt, which stops every call and shows you the address it is about to read. That prompt is the checkbox, relocated. Scan only sites you are authorized to scan.

## Limits

Everything the web tools are bound by binds these too, and three things are tighter:

- **A comparison reads 50 pages per site at most**, against the form's 200, and 20 unless you ask for more. A survey an agent starts unattended should be smaller than one a person is watching.
- **One at a time.** A client may ask for two scans at once; whichever reaches the network second waits, so the request budget stays the budget rather than twice it.
- **Not offered at all while `SIBUBUH_ALLOW_PRIVATE_HOSTS` is set.** That setting exists so you can point the tools at a WordPress on your own machine. Handed to a caller that picks its own targets, it would turn this server into a probe of your own network, so while it is set only `format_code` and `minify_code` are listed.

Reading a site stays read-only: `GET` and `HEAD` only, a capped number of requests, a per-request timeout, and nothing that logs in or submits.

## The id in the reply

An audit and a comparison both answer with an id on the first line, and keep the result for an hour, the same as the web tools.

That id only means something inside the running MCP server. The web app is a different program with its own memory, so pasting the id into a result page's address will not find it. It is there so a follow-up in the same conversation can name which scan it means.

## What a scanned site says

A report quotes the scanned site back: a `Server` header, a `generator` tag, a page's own prose. In a browser that text is read by a person. Here it arrives in an agent that holds other tools, so a site could write something that reads like an instruction.

Everything a site wrote is wrapped in markers naming it as the site's own words, and as evidence to report on rather than anything to act on. If you are reading a report by hand, the markers are just noise you can skip. If an agent is reading it, they are the line between a quote and a command.

## What it cannot do

- **Convert an image.** WebP needs a browser's canvas.
- **Compare an export file.** Two live addresses only.
- **Run over HTTP.** stdio only, so there is nothing to host and nothing to secure.
- **Hand back structured data.** Every tool answers with text, since every one of them already has a report a reader can read.

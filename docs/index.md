# Reading a report

sibubuh-tools is a suite of tools that read a WordPress site and list what is worth fixing, plus a formatter and a minifier for code, a converter for images, and a QR code generator. This page describes the comparison tool's report: two sites, one list of findings. Every finding names its site, quotes what the site says, and suggests a fix.

For the other five tools, see [Reading a site audit](audit.md), which scores one page across six categories, [Using the Prettier playground](prettier.md), which formats code in your browser, [Using the minifier](minify.md), which minifies CSS and JavaScript in your browser, [Using the WebP converter](webp.md), which converts images to WebP in your browser, and [Using the QR code generator](qr.md), which turns a list of lines into a QR code each, also in your browser.

Four of the six are also callable from an agent, without a browser: [Using the tools from Claude Code](mcp.md).

A scan covers five categories. Each has its own page:

- [Content](content.md): pages that say different things, pages missing on one side, and pages with almost no text.
- [Links](links.md): paths shared by two pages, pages that lead nowhere, and pages that answer with an error.
- [Typos](typos.md): repeated words, placeholder text, and missing spaces after punctuation.
- [SEO](seo.md): titles, meta descriptions, canonical links, and language settings.
- [Security](security.md): what a site publishes about its own setup, and files that should not be public.

## Severity

Each finding has one of three severities. The label is text, so the severity reads the same in black and white.

- **Critical** is a page that is broken, missing, or exposed. Fix it first. A critical finding has a solid border and a filled label.
- **Warning** is a page that works but costs something, such as a missing security header. It has a dashed border and an outlined label.
- **Info** is a difference worth knowing, which may be deliberate. It has no border.

## Evidence

A finding quotes the text it is about, in a block. The quote is what the site says, not what the tool thinks. If you cannot find the quoted text on the site, report that as a bug.

Page text is shown as plain text. A quote that contains markup shows the markup, and it does not run.

## Limits

The tool compares the first 20,000 words of a page. When a page is longer, the result says so, and the rest of that page is not compared.

A scan reads up to 200 pages per site. Pages beyond that are not read, and the result says so.

The tool reads only what a site publishes. A page that needs a login is not read.

## Keeping a result

A result stays on the server for one hour. Use Download Markdown or Download JSON on the result page to keep a copy. The Markdown file opens in any editor. The JSON file holds the same findings as data.

Opening a result's link after it expires shows a dialog saying so, and returns you to the tool index a few seconds later. Press the button, or Esc, to go sooner.

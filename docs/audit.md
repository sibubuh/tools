# Reading a site audit

sibubuh-tools is a suite of tools that read a WordPress site and list what is worth fixing. The site audit (`/audit`) reads one page and scores it across six categories: security, performance, SEO, DNS lookup, SSL, and domain expiration. Every finding names what it found, quotes the evidence where there is any, and suggests a fix.

For the other tool in the suite, see [Reading a report](index.md), which compares two sites.

## Severity

Each finding has one of three severities. The label is text, so the severity reads the same in black and white.

- **Critical** is broken, exposed, or expired. Fix it first.
- **Warning** is something that works but costs something, or carries real risk.
- **Info** is worth knowing, and may be a deliberate choice.

## How the overall score works

Two scoring methods sit under one total. The performance category is measured: real milliseconds and bytes, turned into a 0-100 number. The other five categories are scored from their findings: 100 to start, minus a fixed amount per finding (more for critical, less for warning, least for info), floored at 0.

Each category carries a weight toward the overall total: Security 25, Performance 25, SEO 20, SSL 15, DNS Lookup 10, Domain expiration 5. The total is the weighted average of every category the audit actually measured, rounded to a whole number, with a letter grade (A 90 and up, B 80, C 70, D 60, F below that). A category the audit could not measure is left out of that average entirely: never counted as a 0, and never as a full 100. With fewer than two categories measured, there is no overall score and no grade at all.

## Security

The same checks the comparison tool runs on each of its two sites, run here against this one page: response headers, version disclosure, exposed files, and more. See [Security](security.md) for the full list of what is checked and what each finding means.

## Performance

How long the page takes to arrive, how much it weighs, and how it is delivered, measured from what the server actually sent.

### Document time

How long the page's own document takes to arrive is reported once it is over 800 ms, as a warning past 2 seconds. The suggestion is to add a page or object cache, or to look at the server's own response time directly.

### Redirects

Being reached through a redirect is reported. One redirect that only upgrades `http` to `https` or normalises a `www.` prefix is not reported; any other single redirect is a hint, and two or more is a warning. The suggestion is to point links and bookmarks straight at the final address.

### Compression

Text (the document, a stylesheet, or a script) sent with no compression, at 2 KB or more, is reported. It is a warning once the document itself is uncompressed or the total reaches 100 KB. The suggestion is to turn on gzip or brotli compression for text responses.

### Caching

Assets whose cache policy would make a browser or a CDN refetch them within a day are reported. The suggestion is to send a cache policy of at least a day: longer, and marked immutable, for an asset whose address already changes when its content does.

### Page weight

A page whose document and measured assets add up to more than 1 MB is reported, as a warning past 2.5 MB. The suggestion is to compress and resize the largest images first, then drop any stylesheet or script the page does not use.

### Heavy images

Images of 200 KB or more are reported, the five largest named, as a warning past 500 KB. The suggestion is to resize or re-encode each one: a modern format, or smaller dimensions.

### Image format

A JPEG, PNG, or GIF image of 100 KB or more with no modern alternative offered alongside it is reported. The suggestion is to offer a WebP or AVIF version next to the original.

### Render-blocking scripts

Scripts in the page's head that delay rendering are reported: one or two is a hint, three or more is a warning. The suggestion is to move these scripts to the end of the page, or mark them so they do not block rendering.

### Stylesheets in the head

More than five stylesheets applying in the page's head is reported. The suggestion is to combine them into fewer files, or inline the smallest ones.

### Request count

A page that references more than 40 up-front requests is reported, as a warning past 80. The suggestion is to combine or remove stylesheets and scripts, and to mark offscreen images so they load later.

### Broken assets

An asset that answers with an error is reported. The suggestion is to confirm the break with a real visitor first, since a bot request alone can be refused by protection that a browser passes cleanly, then fix or remove the reference.

### Lazy loading

Images past the first three with no sign of lazy loading are reported, once there are several of them. The suggestion is to mark offscreen images so they load only when needed, leaving the first few as they are.

### Image dimensions

Several images with neither a width nor a height set are reported. The suggestion is to add both, matching each image's real proportions, so the browser can reserve its space before it loads.

### What this check cannot see

This check reads what a page sends. It does not open the page in a browser.

- No LCP, CLS, INP, FCP, TBT, or Speed Index: every Core Web Vital needs a renderer.
- No field data and no real-user timings.
- Nothing a script builds after the page loads.
- No layout shift, font swap, or anything visual.
- No first byte separated from transfer: one duration covers the whole chain.
- No HTTP version, no connection reuse, and no reliable way to tell an edge server from the origin.
- No fonts, video, iframe content, or anything referenced only from CSS.
- Nothing a logged-in visitor sees.

At most 24 of the page's referenced assets are measured, in document order: stylesheets and scripts that block rendering first, then the rest, then up to 12 images. A page with more references than that has an unmeasured remainder, so every weight figure is a lower bound, never a total.

## SEO

The same head rules the comparison tool checks (title, meta description, canonical link, language, and index setting) run here against this one page; see [SEO](seo.md) for what each of those findings means. Five more rules look at things only a single page audit can check:

- A page with no `<h1>`, or with more than one, is reported.
- A page with no `<meta name="viewport">` is reported: without it, the page does not scale on a phone.
- A page with no Open Graph tags is reported: a link to it shared on social media shows no preview.
- No `robots.txt` found at all is reported.
- No sitemap found at all is reported.

Every one of these five is reported as info: a single page cannot tell a deliberate choice from a mistake the way comparing two sites sometimes can.

## DNS Lookup

See [DNS Lookup](dns.md).

## SSL Scanner

See [SSL Scanner](ssl.md).

## Domain expiration

See [Domain expiration](domain.md).

## A category the audit did not check

A category the audit could not measure at all (the DNS resolver read nothing, the page is not `https`, no certificate authority answered, no RDAP record exists) shows as not checked on its tab, never as a clean pass and never as a failing score.

## Limits

The audit reads one page, once. It does not crawl, and it does not compare two runs of the same page.

## Keeping a result

A result stays on the server for one hour. Use Download Markdown or Download JSON on the report page to keep a copy. Both group every finding under its own category, and name a category that was not measured as not checked rather than leaving it out.

Opening a result's link after it expires shows a dialog saying so, and returns you to the tool index a few seconds later. Press the button, or Esc, to go sooner.

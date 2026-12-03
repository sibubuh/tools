# Reading a site audit: performance

sibubuh-tools is a suite of tools that read a WordPress site and list what is worth fixing. The site audit (`/audit`) reads one page and scores it across six categories; this page describes the performance category's report: one page, one score, and a list of findings that each name a fix. The audit's other categories — security, SEO, DNS lookup, SSL, and domain expiration — are documented as they ship.

## Document time

How long the page's own document takes to arrive is reported once it is over 800 ms, as a warning past 2 seconds. The suggestion is to add a page or object cache, or to look at the server's own response time directly.

## Redirects

Being reached through a redirect is reported. One redirect that only upgrades `http` to `https` or normalises a `www.` prefix is not reported; any other single redirect is a hint, and two or more is a warning. The suggestion is to point links and bookmarks straight at the final address.

## Compression

Text (the document, a stylesheet, or a script) sent with no compression, at 2 KB or more, is reported. It is a warning once the document itself is uncompressed or the total reaches 100 KB. The suggestion is to turn on gzip or brotli compression for text responses.

## Caching

Assets whose cache policy would make a browser or a CDN refetch them within a day are reported. The suggestion is to send a cache policy of at least a day — longer, and marked immutable, for an asset whose address already changes when its content does.

## Page weight

A page whose document and measured assets add up to more than 1 MB is reported, as a warning past 2.5 MB. The suggestion is to compress and resize the largest images first, then drop any stylesheet or script the page does not use.

## Heavy images

Images of 200 KB or more are reported, the five largest named, as a warning past 500 KB. The suggestion is to resize or re-encode each one — a modern format, or smaller dimensions.

## Image format

A JPEG, PNG, or GIF image of 100 KB or more with no modern alternative offered alongside it is reported. The suggestion is to offer a WebP or AVIF version next to the original.

## Render-blocking scripts

Scripts in the page's head that delay rendering are reported: one or two is a hint, three or more is a warning. The suggestion is to move these scripts to the end of the page, or mark them so they do not block rendering.

## Stylesheets in the head

More than five stylesheets applying in the page's head is reported. The suggestion is to combine them into fewer files, or inline the smallest ones.

## Request count

A page that references more than 40 up-front requests is reported, as a warning past 80. The suggestion is to combine or remove stylesheets and scripts, and to mark offscreen images so they load later.

## Broken assets

An asset that answers with an error is reported. The suggestion is to confirm the break with a real visitor first — a bot request alone can be refused by protection that a browser passes cleanly — then fix or remove the reference.

## Lazy loading

Images past the first three with no sign of lazy loading are reported, once there are several of them. The suggestion is to mark offscreen images so they load only when needed, leaving the first few as they are.

## Image dimensions

Several images with neither a width nor a height set are reported. The suggestion is to add both, matching each image's real proportions, so the browser can reserve its space before it loads.

## How the performance score works

Four aspects make up this category's own 0-100 score: server response (weight 30), page weight (weight 25), delivery (weight 25), and images (weight 20). Each is scored 0 to 100 and combined into a weighted total, rounded once. The site audit's overall letter grade is computed from the weighted total of every category it could score, uniformly for all six; performance's own number feeds that total but carries no letter grade of its own.

An aspect this check could not measure is left out of the score altogether — not counted as a perfect result, and not counted as a failing one. Below two measured aspects this category has no score at all: too little was seen to say anything.

Image weight is counted twice — once inside page weight, once inside images — because burying a page's heaviest, most fixable problem inside one combined number would hide it. Images is given a smaller share of the total to balance that.

## What this check cannot see

This check reads what a page sends. It does not open the page in a browser.

- No LCP, CLS, INP, FCP, TBT, or Speed Index — every Core Web Vital needs a renderer.
- No field data and no real-user timings.
- Nothing a script builds after the page loads.
- No layout shift, font swap, or anything visual.
- No first byte separated from transfer: one duration covers the whole chain.
- No HTTP version, no connection reuse, and no reliable way to tell an edge server from the origin.
- No fonts, video, iframe content, or anything referenced only from CSS.
- Nothing a logged-in visitor sees.

## Limits

The check measures one page, once. It does not crawl, and it does not compare two runs of the same page.

At most 24 of the page's referenced assets are measured, in document order: stylesheets and scripts that block rendering first, then the rest, then up to 12 images. A page with more references than that has an unmeasured remainder, so every weight figure is a lower bound, never a total.

## Keeping a result

A result stays on the server for one hour. Use Download Markdown or Download JSON on the report page to keep a copy.

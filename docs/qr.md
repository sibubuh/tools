# Using the QR code generator

The QR code generator (`/qr`) turns a list of addresses or lines of text into a QR code each. Paste one address or line per entry, and get back one QR code per line, each downloadable as SVG or PNG.

It runs in your browser. Nothing you type is uploaded anywhere, the same promise the Prettier playground, the minifier, and the WebP converter make — and unlike a scan or an audit, there is no result held on a server to expire. Close the tab and it is gone, but nothing was ever sent anywhere to begin with.

## Lines

Every non-blank line you paste becomes its own QR code, a moment after you stop typing. A blank line is skipped. There is no limit on how many lines you paste: an address list, a batch of product codes, a stack of links for a print run all encode in one pass, each with its own row.

## Error correction

A QR code carries spare data on purpose, so a copy that gets scratched, smudged, or printed a little blurry still scans. This control sets how much spare data is built in:

- **Low** survives up to 7% data loss.
- **Medium** (the default) survives up to 15%.
- **Quartile** survives up to 25%.
- **High** survives up to 30%.

A higher level survives more damage, at the cost of a denser code for the same text — watch the module count under a row change when you move the level up. Medium is a reasonable default for most uses; reach for Quartile or High when a code will be handled roughly or printed small, and stay at Low or Medium when it will not.

## PNG size

The PNG download comes in three fixed sizes: 256, 512 (the default), or 1024 pixels square. Pick the size the code will actually be shown or printed at — a PNG scaled up past its own size in an editor or a slideshow can blur, where a larger size from here stays sharp. The SVG download has no size to choose, because a vector file scales to any size with no blur at all.

## A line that will not encode

A QR code has a maximum capacity, and a long line can exceed it, especially at a high error-correction level. A line that cannot be encoded keeps its row and explains why in place of a code, and every other line in the batch still encodes. Shortening the line, or dropping to a lower error-correction level, is usually enough to bring it back under the limit.

## Downloads

Each row offers its own **SVG** and **PNG** buttons, and two buttons above the list, **Download all (SVG)** and **Download all (PNG)**, save every line that did encode. A downloaded file is named after its line and its position in the list, so two identical lines save as two distinct files rather than one overwriting the other.

The SVG is a vector file: it scales to any size with no blur, and it carries no script and no reference to anything outside itself, so it is safe to open directly or drop into another document. The PNG is drawn at the size you picked, on your own browser, and decodes back to exactly the line it was made from.

## What the generator does not do

- **No colour, and no logo in the middle.** A QR code's ability to survive damage depends on the contrast of its modules, and this tool does not offer a way to trade that away for looks.
- **No dynamic code.** Every code here encodes the line itself, directly. A code whose target can be changed after it is printed needs a server to hold that redirect and a record of who asked for it, which is the opposite of a tool that sends nothing anywhere and keeps nothing.
- **No reading a QR code from an image.** This tool only makes codes; it does not decode one back into text.

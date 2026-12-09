# Using the WebP converter

The WebP converter (`/webp`) turns an image into WebP and shows what that saved. Drop in a PNG, a JPEG, a GIF, a BMP, or an AVIF file — or several at once — and get back a WebP version of each, with the before and after sizes beside it.

It converts in your browser. Nothing you drop onto the page is uploaded anywhere, the same promise the Prettier playground and the minifier make.

## Supported files

PNG, JPEG, GIF, BMP, AVIF, and WebP itself — useful for re-encoding an existing WebP file at a different quality. SVG is not accepted: it is a different kind of file, not a raster image, and this tool only converts pixels. A file over 25 MB is refused, named in the list with the reason, and the rest of a batch still converts.

## Quality

One slider, from 1 to 100, defaulting to 80. A lower number encodes smaller and rougher; a higher number encodes larger and closer to the original. There is no single right answer — a photo and a flat graphic behave differently at the same number — so move the slider, look at the result and the size together, and settle where both look right. Moving it re-converts every file already in the list at the new value.

## How the size figures are counted

Each row shows the original file's own byte count beside the converted one, the percentage saved between them, and the image's pixel dimensions. The line above the list adds up every file that has converted so far.

How much an image shrinks depends entirely on what is in it. A photograph typically lands well under half its JPEG size; a flat graphic — a screenshot, a logo, an illustration with large areas of one colour — can lose far more. Read a figure here as what *this* image did, not a promise about the next one.

## A file already named `.webp`

Converting a file that is already named `.webp` keeps that name. Convert the same file a second time and your browser saves the new download under its own name for a repeated file, beside the first rather than over it.

## What the converter cannot do

- **Lossy only.** It cannot produce WebP's lossless mode. The quality slider always trades some detail away for size, even at its highest setting.
- **EXIF is dropped.** Camera make and model, GPS coordinates, the capture date — none of it survives the conversion. A photo's own orientation is kept, but the metadata that recorded it is not.
- **An animated GIF converts its first frame only.** The result is one still image, never an animation.
- **No resizing.** The converted image keeps the exact pixel dimensions of the one you dropped in. Resize it yourself first if a smaller image is what you need.

/**
 * The outcome of converting one image to WebP: either the encoded blob and the image's own pixel
 * dimensions, or a message naming what went wrong. Never throws, the same contract
 * `src/lib/prettier/format.ts` and `src/lib/minify/minify.ts` use for their own engines.
 *
 * @since 0.2.0
 */
export type ConvertOutcome =
    | { ok: true; blob: Blob; width: number; height: number }
    | { ok: false; message: string }

/**
 * Converts `file` to a WebP blob at `quality` (1–100) entirely on the browser's own canvas. Never
 * throws: a decode failure and a browser that cannot encode WebP at all both come back as
 * `{ ok: false, message }` naming `file`.
 *
 * Browser only — `createImageBitmap` and `<canvas>` do not exist in this project's unit-test
 * environment, so this function carries no unit test; only a live run proves it.
 *
 * @since 0.2.0
 */
export async function toWebp(file: File, quality: number): Promise<ConvertOutcome> {
    let bitmap: ImageBitmap
    try {
        // `imageOrientation: 'from-image'` bakes a phone photo's EXIF orientation into the decoded
        // pixels at this step: the canvas below discards EXIF entirely, so orientation not read
        // here is lost for good.
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
        return { ok: false, message: `${file.name} could not be decoded as an image.` }
    }

    const { width, height } = bitmap
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) {
        bitmap.close()
        return { ok: false, message: `${file.name} could not be drawn to a canvas.` }
    }
    context.drawImage(bitmap, 0, 0)
    // Closed before encoding, not after: an unclosed bitmap stays fully decoded in memory, and a
    // batch converted one file after another would otherwise hold every one of them at once.
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/webp', quality / 100)
    })
    if (!blob) {
        return { ok: false, message: `${file.name} could not be encoded.` }
    }
    // `toBlob` falls back to PNG silently when the browser cannot encode the requested type, so
    // the result's own type is checked rather than trusted.
    if (blob.type !== 'image/webp') {
        return {
            ok: false,
            message: `This browser cannot encode WebP; ${file.name} was not converted.`,
        }
    }

    return { ok: true, blob, width, height }
}

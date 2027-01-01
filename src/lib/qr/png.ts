import type { QrMatrix } from './qr'

// A reader needs a real quiet zone to lock on; 1 module (uqr's own default) is too thin for a
// phone camera at a normal reading distance, so the PNG draws a standard 4-module border even
// though the matrix itself carries none.
const BORDER_MODULES = 4

/**
 * The outcome of rasterizing one matrix to PNG: the blob, or a message naming why the browser
 * could not produce one. Never throws, the same contract `src/lib/webp/convert.ts` uses for its
 * own engine.
 *
 * @since 0.2.0
 */
export type PngOutcome = { ok: true; blob: Blob } | { ok: false; message: string }

/**
 * Draws `matrix` to a `size` by `size` canvas, one `fillRect` per dark module, and encodes it as
 * PNG. Drawn from the matrix directly rather than by loading `svgOf`'s SVG into an `Image`, which
 * taints the canvas in some browsers and would block `toBlob` from ever resolving.
 *
 * Browser only — `document` and `<canvas>` do not exist in this project's unit-test environment,
 * so this function carries no unit test, the same reason `toWebp` carries none; only a live run
 * proves it.
 *
 * @since 0.2.0
 */
export async function toPngBlob(matrix: QrMatrix, size: number): Promise<PngOutcome> {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) {
        return { ok: false, message: 'This browser could not draw the QR code to a canvas.' }
    }

    const moduleSize = size / (matrix.size + BORDER_MODULES * 2)
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, size, size)
    context.fillStyle = '#000000'
    matrix.data.forEach((dataRow, row) => {
        dataRow.forEach((isDark, col) => {
            if (isDark) {
                context.fillRect(
                    (col + BORDER_MODULES) * moduleSize,
                    (row + BORDER_MODULES) * moduleSize,
                    moduleSize,
                    moduleSize,
                )
            }
        })
    })

    const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/png')
    })
    if (!blob) {
        return { ok: false, message: 'This QR code could not be encoded as a PNG.' }
    }
    return { ok: true, blob }
}

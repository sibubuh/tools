import { encode } from 'uqr'
import type { EccLevel } from './options'

/**
 * One QR code's module grid: `data[y][x]` is `true` for a dark module, `false` for a light one.
 * `size` is the side length in modules, with no quiet-zone border baked in — uqr's own border is
 * turned off at the encode call, so the border is a rendering concern `qrPath` and `svgOf` add
 * back, never a property of the matrix itself.
 *
 * @since 0.2.0
 */
export type QrMatrix = {
    version: number
    size: number
    data: boolean[][]
}

/**
 * The outcome of encoding one line: the matrix, or a message naming why it would not encode.
 * Never throws, the same contract `src/lib/webp/convert.ts` uses for its own engine.
 *
 * @since 0.2.0
 */
export type QrMatrixOutcome = { ok: true; matrix: QrMatrix } | { ok: false; message: string }

/**
 * Encodes `line` at error-correction level `ecc`. uqr's `encode` throws a `RangeError` when
 * `line` has no version up to 40 that fits (`'Data too long'`), and can throw other errors for
 * input this tool never produces; every one is caught here rather than left to crash the batch
 * the line sits in.
 *
 * @since 0.2.0
 */
export function qrMatrix(line: string, ecc: EccLevel): QrMatrixOutcome {
    try {
        const result = encode(line, { ecc, border: 0 })
        return {
            ok: true,
            matrix: { version: result.version, size: result.size, data: result.data },
        }
    } catch (error) {
        if (error instanceof RangeError && error.message === 'Data too long') {
            return {
                ok: false,
                message:
                    'This line is too long to fit in a QR code at this error-correction level. Shorten it or choose a lower level.',
            }
        }
        return { ok: false, message: 'This line could not be encoded as a QR code.' }
    }
}

/**
 * One SVG path `d` string covering every dark module of `matrix`, each drawn as its own closed
 * rectangle subpath at `pixelSize` modules apart, offset by `border` modules of quiet zone on
 * every side. The one source of geometry: the React preview renders this string as a `<path d=…>`
 * and `svgOf` wraps the same string in a standalone document, so the two renderers can never drift
 * apart. This is path data for a `<path d=…>` attribute, never markup handed to a raw-HTML sink.
 *
 * @since 0.2.0
 */
export function qrPath(matrix: QrMatrix, pixelSize: number, border: number): string {
    const subpaths: string[] = []
    matrix.data.forEach((dataRow, row) => {
        dataRow.forEach((isDark, col) => {
            if (isDark) {
                const x = (col + border) * pixelSize
                const y = (row + border) * pixelSize
                subpaths.push(`M${x},${y}h${pixelSize}v${pixelSize}h-${pixelSize}z`)
            }
        })
    })
    return subpaths.join('')
}

/**
 * The standalone SVG document for a downloaded QR code: a white background sized from `matrix`'s
 * side plus `border` quiet-zone modules on every edge, and `qrPath`'s own path data drawn over it
 * in black. No script, no external reference — the file is safe to open directly.
 *
 * @since 0.2.0
 */
export function svgOf(matrix: QrMatrix, pixelSize: number, border: number): string {
    const dimension = (matrix.size + border * 2) * pixelSize
    const d = qrPath(matrix, pixelSize, border)
    // `width`/`height` beside the `viewBox`: a viewBox alone scales to whatever a consumer asks
    // for, and a word processor or a printer driver that asks for nothing lays the file out at
    // zero. `crispEdges` keeps a module's edge on the pixel grid, since a reader looking for a
    // sharp boundary is what antialiasing blurs away.
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${dimension}" height="${dimension}" viewBox="0 0 ${dimension} ${dimension}" shape-rendering="crispEdges"><rect width="${dimension}" height="${dimension}" fill="#ffffff"/><path d="${d}" fill="#000000"/></svg>`
}

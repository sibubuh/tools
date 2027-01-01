// The encoder read back by a decoder that shares none of its code. A matrix that is plausible but
// wrong passes every other test in this suite: the geometry is self-consistent, the version
// arithmetic holds, and nothing throws. Only a second implementation reading the result back can
// tell a working QR code from something merely QR-shaped.

import jsQR from 'jsqr'
import { describe, expect, it } from 'vitest'
import type { EccLevel } from '../src/lib/qr/options'
import { qrMatrix, svgOf } from '../src/lib/qr/qr'

const PIXEL = 4
const BORDER = 4

// Rasterized from `svgOf`'s own output rather than from the matrix, so one failing assertion
// covers the encoder, the quiet zone, and the path geometry together: an off-by-one in the border
// stops a code decoding, where reading the matrix directly would never notice.
function rasterize(svg: string): { data: Uint8ClampedArray; side: number } {
    const side = Number(/viewBox="0 0 (\d+) \d+"/.exec(svg)?.[1])
    const d = /<path d="([^"]*)"/.exec(svg)?.[1] ?? ''
    const data = new Uint8ClampedArray(side * side * 4).fill(255)
    for (const [, left, top, width, height] of d.matchAll(/M(\d+),(\d+)h(\d+)v(\d+)h-\d+z/g)) {
        const x0 = Number(left)
        const y0 = Number(top)
        for (let y = y0; y < y0 + Number(height); y++) {
            for (let x = x0; x < x0 + Number(width); x++) {
                const i = (y * side + x) * 4
                data[i] = 0
                data[i + 1] = 0
                data[i + 2] = 0
            }
        }
    }
    return { data, side }
}

function decode(line: string, ecc: EccLevel): string | null {
    const outcome = qrMatrix(line, ecc)
    if (!outcome.ok) throw new Error(`refused to encode: ${outcome.message}`)
    const { data, side } = rasterize(svgOf(outcome.matrix, PIXEL, BORDER))
    return jsQR(data, side, side)?.data ?? null
}

const LEVELS: EccLevel[] = ['L', 'M', 'Q', 'H']

describe('a generated QR code, read back by an independent decoder', () => {
    const lines = {
        'a short line': 'Robert Langdon',
        'a URL': 'https://hogwarts.example/letters',
        'a line of non-ASCII characters': 'Platform 9¾, King’s Cross — Hogwarts Express',
    }

    for (const [name, line] of Object.entries(lines)) {
        for (const ecc of LEVELS) {
            it(`decodes ${name} back at error correction ${ecc}`, () => {
                expect(decode(line, ecc)).toBe(line)
            })
        }
    }

    it('decodes a line long enough to push the code past version 20', () => {
        const line = `https://hogwarts.example/owlery/${'a'.repeat(700)}`
        const outcome = qrMatrix(line, 'M')
        expect(outcome.ok).toBe(true)
        if (!outcome.ok) throw new Error('unreachable')
        expect(outcome.matrix.version).toBeGreaterThan(20)
        expect(decode(line, 'M')).toBe(line)
    })
})

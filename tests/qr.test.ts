import { describe, expect, it } from 'vitest'
import { clampPngSize, DEFAULT_PNG_SIZE } from '../src/lib/qr/options'
import type { QrMatrix } from '../src/lib/qr/qr'
import { qrMatrix, qrPath, svgOf } from '../src/lib/qr/qr'

describe('qrMatrix', () => {
    it('encodes a known string with size === 4 * version + 17', () => {
        const outcome = qrMatrix('https://hogwarts.test', 'M')
        expect(outcome.ok).toBe(true)
        if (!outcome.ok) throw new Error('unreachable')
        expect(outcome.matrix.size).toBe(4 * outcome.matrix.version + 17)
    })

    it('never produces a lower version at a higher ecc for the same string', () => {
        const low = qrMatrix('Gringotts, the wizarding bank', 'L')
        const high = qrMatrix('Gringotts, the wizarding bank', 'H')
        expect(low.ok).toBe(true)
        expect(high.ok).toBe(true)
        if (!low.ok || !high.ok) throw new Error('unreachable')
        expect(high.matrix.version).toBeGreaterThanOrEqual(low.matrix.version)
    })

    it('returns ok: false with a message, and does not throw, past capacity', () => {
        const tooLong = 'Gryffindor '.repeat(500)
        expect(() => qrMatrix(tooLong, 'H')).not.toThrow()
        const outcome = qrMatrix(tooLong, 'H')
        expect(outcome.ok).toBe(false)
        if (outcome.ok) throw new Error('unreachable')
        expect(outcome.message.length).toBeGreaterThan(0)
    })

    it('returns a matrix whose outer length equals size', () => {
        const outcome = qrMatrix('Diagon Alley', 'Q')
        expect(outcome.ok).toBe(true)
        if (!outcome.ok) throw new Error('unreachable')
        expect(outcome.matrix.data.length).toBe(outcome.matrix.size)
        for (const row of outcome.matrix.data) {
            expect(row.length).toBe(outcome.matrix.size)
        }
    })
})

describe('qrPath', () => {
    const matrix: QrMatrix = {
        version: 1,
        size: 2,
        data: [
            [true, false],
            [false, true],
        ],
    }

    it('returns the exact d string, including the border offset', () => {
        expect(qrPath(matrix, 10, 1)).toBe('M10,10h10v10h-10zM20,20h10v10h-10z')
    })
})

describe('svgOf', () => {
    const matrix: QrMatrix = {
        version: 1,
        size: 2,
        data: [
            [true, false],
            [false, true],
        ],
    }

    it('contains the path, a viewBox sized from the matrix plus the border, and no script', () => {
        const svg = svgOf(matrix, 10, 1)
        expect(svg).toContain('M10,10h10v10h-10zM20,20h10v10h-10z')
        expect(svg).toContain('viewBox="0 0 40 40"')
        expect(svg).not.toContain('<script')
    })
})

describe('clampPngSize', () => {
    it('clamps below the smallest size to the smallest size', () => {
        expect(clampPngSize(100)).toBe(256)
    })

    it('clamps above the largest size to the largest size', () => {
        expect(clampPngSize(2000)).toBe(1024)
    })

    it('rounds a fraction to a whole number', () => {
        expect(clampPngSize(511.6)).toBe(512)
    })

    it('falls back to the default for NaN', () => {
        expect(clampPngSize(Number.NaN)).toBe(DEFAULT_PNG_SIZE)
    })
})

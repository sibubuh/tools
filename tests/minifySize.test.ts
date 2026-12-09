import { describe, expect, it } from 'vitest'
import { byteLength, gzipLength } from '../src/lib/minify/size'

describe('byteLength', () => {
    it('counts ASCII as one byte per character', () => {
        expect(byteLength('Gringotts')).toBe(9)
    })

    it('counts a multi-byte character as the bytes it really costs', () => {
        // The em dash in the CSS sample's own comment is three bytes, not one character's worth.
        expect(byteLength('—')).toBe(3)
        expect('—'.length).toBe(1)
    })

    it('counts nothing for an empty string', () => {
        expect(byteLength('')).toBe(0)
    })
})

describe('gzipLength', () => {
    it('is smaller than the raw bytes for repetitive input', async () => {
        const source = '.vault-door{border:1px solid gold}'.repeat(50)
        const gzipped = await gzipLength(source)
        expect(gzipped).not.toBeNull()
        expect(gzipped as number).toBeLessThan(byteLength(source))
    })

    it('compresses an empty string without failing', async () => {
        expect(await gzipLength('')).toBeGreaterThan(0)
    })
})

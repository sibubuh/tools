import { describe, expect, it } from 'vitest'
import { DEFAULT_QUALITY, clampQuality } from '../src/lib/webp/quality'

describe('clampQuality', () => {
    it('clamps below the floor to 1', () => {
        expect(clampQuality(0)).toBe(1)
        expect(clampQuality(-50)).toBe(1)
    })

    it('clamps above the ceiling to 100', () => {
        expect(clampQuality(150)).toBe(100)
    })

    it('rounds a fraction to a whole number', () => {
        expect(clampQuality(79.6)).toBe(80)
    })

    it('falls back to the default for NaN', () => {
        expect(clampQuality(Number.NaN)).toBe(DEFAULT_QUALITY)
    })

    it('keeps a value already inside the range', () => {
        expect(clampQuality(42)).toBe(42)
    })
})

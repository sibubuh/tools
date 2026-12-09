import { describe, expect, it } from 'vitest'
import { formatBytes, savingPercent } from '../src/lib/size'

describe('formatBytes', () => {
    it('renders whole bytes under the kilobyte boundary', () => {
        expect(formatBytes(999)).toBe('999 B')
    })

    it('renders a kilobyte with no decimal', () => {
        expect(formatBytes(1024)).toBe('1 KB')
    })

    it('stays in kilobytes one short of the megabyte boundary', () => {
        expect(formatBytes(1023 * 1024)).toBe('1,023 KB')
    })

    it('renders a megabyte with one decimal', () => {
        expect(formatBytes(1024 * 1024)).toBe('1.0 MB')
    })

    it('rounds a count just under a boundary up into the unit above it', () => {
        // 1023.6 KB, in bytes: rounds to 1,024 KB on its own unit, so it carries into megabytes
        // rather than printing a KB figure at or past the boundary it is meant to stay under.
        expect(formatBytes(1023.6 * 1024)).toBe('1.0 MB')
    })
})

describe('savingPercent', () => {
    it('reports the whole-percent reduction', () => {
        expect(savingPercent(1000, 400)).toBe(60)
        expect(savingPercent(3, 2)).toBe(33)
    })

    it('reports nothing for an empty input', () => {
        expect(savingPercent(0, 0)).toBe(0)
    })

    it('reports nothing when the result did not shrink', () => {
        expect(savingPercent(100, 100)).toBe(0)
        expect(savingPercent(100, 140)).toBe(0)
    })
})

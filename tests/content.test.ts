import { describe, expect, it } from 'vitest'
import {
    diffSegments,
    isOverDiffCap,
    differs,
    emptySite,
    missing,
    similarity,
    thin,
    THIN_WORDS,
} from '../src/lib/compare/content'
import { record, words } from './support/pages'

describe('similarity', () => {
    it('is 1 for identical text, the self-match', () => {
        const text = words(120)
        expect(similarity(text, text)).toBe(1)
    })

    it('stays high when one word of a long page changes', () => {
        const a = words(200)
        const b = a.replace('owl3', 'bat')
        expect(similarity(a, b)).toBeGreaterThan(0.98)
    })

    it('is low for text with nothing in common', () => {
        expect(similarity(words(60, 'owl'), words(60, 'bat'))).toBeLessThan(0.1)
    })

    it('is 1 for two empty bodies, and 0 for an empty against a full one', () => {
        expect(similarity('', '')).toBe(1)
        expect(similarity('', words(10))).toBe(0)
    })
})

describe('differs', () => {
    it('reports a matched pair under the floor, quoting the first difference and proposing the copy', () => {
        const a = record('/vaults/', 'Our vaults open at nine every morning.')
        const b = record('/vaults/', 'Our vaults open at ten every morning.')
        const finding = differs(a, b, similarity(a.body.text, b.body.text))
        expect(finding).toMatchObject({
            category: 'content',
            site: 'both',
            pageUrl: a.url,
            id: 'content.differs.vaults_',
        })
        expect(finding?.detail).toContain('"nine"')
        expect(finding?.detail).toContain('"ten"')
        expect(finding?.suggestion).toContain('replace "ten" with "nine"')
    })

    it('reports nothing for a pair at or above the floor', () => {
        const a = record('/vaults/', words(200))
        expect(differs(a, a, 1)).toBeNull()
    })
})

describe('missing', () => {
    it('names the page and the site that lacks it, with a suggestion to publish it there', () => {
        const page = record('/owls/', 'Owls.')
        const finding = missing(page, 'b', 'https://gringotts.test')
        expect(finding).toMatchObject({
            title: 'Page is missing on site B',
            site: 'b',
            severity: 'warning',
            pageUrl: page.url,
            id: 'content.missing.b.owls_',
        })
        expect(finding.suggestion).toContain('Publish /owls/ on https://gringotts.test')
    })
})

describe('thin', () => {
    it('reports a page under the threshold, naming its word count', () => {
        const finding = thin(record('/about/', words(THIN_WORDS - 1)), 'a')
        expect(finding).toMatchObject({
            title: 'Page is thin',
            severity: 'info',
            site: 'a',
            id: 'content.thin.a.about_',
        })
        expect(finding?.detail).toContain(`${THIN_WORDS - 1} word(s)`)
    })

    it('reports nothing for a page at the threshold', () => {
        expect(thin(record('/about/', words(THIN_WORDS)), 'a')).toBeNull()
    })
})

describe('emptySite', () => {
    it('is one critical finding for the site with no pages', () => {
        const finding = emptySite('b', 'https://gringotts.test')
        expect(finding).toMatchObject({
            title: 'No pages were read on site B',
            severity: 'critical',
            site: 'b',
        })
    })
})

describe('diffSegments', () => {
    it('marks the word only on one side, and keeps a line break in the text', () => {
        const segments = diffSegments(
            'Kami adalah bank.\nBuka hari ini.',
            'Kami adalah toko.\nBuka hari ini.',
        )
        expect(segments.filter((s) => s.kind === 'removed').map((s) => s.text)).toEqual(['bank'])
        expect(segments.filter((s) => s.kind === 'added').map((s) => s.text)).toEqual(['toko'])
        expect(segments.map((s) => s.text).join('')).toContain('\nBuka hari ini.')
    })

    it('reports one same segment for identical text', () => {
        expect(diffSegments('Owls were late.', 'Owls were late.')).toEqual([
            { kind: 'same', text: 'Owls were late.' },
        ])
    })
})

describe('isOverDiffCap', () => {
    it('is false at the cap and true one word past it', () => {
        expect(isOverDiffCap('kata '.repeat(20_000))).toBe(false)
        expect(isOverDiffCap('kata '.repeat(20_001))).toBe(true)
    })
})

import { describe, expect, it } from 'vitest'
import { namePages, pageSlug } from '../src/lib/compare/names'

describe('pageSlug', () => {
    it('keeps the case and the trailing slash apart, so two URLs get two ids', () => {
        expect(pageSlug('/About')).toBe('About')
        expect(pageSlug('/about/')).toBe('about_')
        expect(pageSlug('/About')).not.toBe(pageSlug('/about/'))
    })

    it('names the front page home', () => {
        expect(pageSlug('/')).toBe('home')
    })

    it('turns spaces and query characters into dashes', () => {
        expect(pageSlug('/a b/?x=1')).toBe('a-b_-x-1')
    })
})

describe('namePages', () => {
    it('lists a few pages in full, in the order given', () => {
        expect(namePages(['https://a.test/x', 'https://a.test/y'])).toBe(
            'https://a.test/x, https://a.test/y',
        )
    })

    it('says how many more after the first ten', () => {
        const urls = Array.from({ length: 12 }, (_, i) => `https://a.test/${i}`)
        const named = namePages(urls)
        expect(named.endsWith(', and 2 more')).toBe(true)
        expect(named).not.toContain('/10')
    })

    it('adds no "more" at exactly ten', () => {
        const urls = Array.from({ length: 10 }, (_, i) => `https://a.test/${i}`)
        expect(namePages(urls)).not.toContain('more')
    })
})

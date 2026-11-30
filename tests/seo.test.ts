import { describe, expect, it } from 'vitest'
import { seoFindings } from '../src/lib/compare/seo'
import { live } from './support/pages'

const DESCRIPTION_OK = 'x'.repeat(140)

// A page that passes every head rule, so a test can break exactly one of them.
const healthy = (path: string) =>
    live(path, 'Owls carry the post.', { description: `${'x'.repeat(130)}${path}` }, [])
const titled = (path: string, title: string) => ({ ...healthy(path), title })

describe('seoFindings, titles', () => {
    it('reports pages with no title as one finding that names them', () => {
        const pages = [titled('/a/', 'Owls'), titled('/b/', ''), titled('/c/', '')]
        const found = seoFindings(pages, 'a').filter((f) => f.title === 'Pages have no title')
        expect(found).toHaveLength(1)
        expect(found[0]?.detail).toContain('/b/')
        expect(found[0]?.detail).toContain('/c/')
        expect(found[0]?.pageUrl).toBeUndefined()
    })

    it('reports two pages with one title as one finding, not one per page', () => {
        const pages = [titled('/a/', 'Owls'), titled('/b/', 'Owls'), titled('/c/', 'Brooms')]
        const found = seoFindings(pages, 'b').filter((f) => f.title === 'Pages share one title')
        expect(found).toHaveLength(1)
        expect(found[0]?.detail).toContain('2 pages')
    })

    it('flags a title over 60 characters, on that page alone', () => {
        const long = 'A'.repeat(61)
        const pages = [{ ...healthy('/a/'), title: long }, titled('/b/', 'Owls')]
        const found = seoFindings(pages, 'a').filter((f) => f.title.startsWith('Title is longer'))
        expect(found).toHaveLength(1)
        expect(found[0]?.pageUrl).toBe(pages[0]?.url)
    })

    it('does not flag a title of exactly 60 characters', () => {
        const pages = [{ ...healthy('/a/'), title: 'A'.repeat(60) }]
        expect(seoFindings(pages, 'a').some((f) => f.title.startsWith('Title is longer'))).toBe(
            false,
        )
    })
})

describe('seoFindings, descriptions', () => {
    it('reports a site whose pages have no description as one finding', () => {
        const pages = [
            live('/a/', 'x', { description: null }),
            live('/b/', 'x', { description: null }),
        ]
        const found = seoFindings(pages, 'a').filter(
            (f) => f.title === 'Pages have no meta description',
        )
        expect(found).toHaveLength(1)
        expect(found[0]?.detail).toContain('2 page(s)')
    })

    it('reports a description outside 120-160 characters, on that page', () => {
        const pages = [live('/a/', 'x', { description: 'Too short.' })]
        const found = seoFindings(pages, 'a').filter((f) =>
            f.title.startsWith('Meta description is'),
        )
        expect(found).toHaveLength(1)
        expect(found[0]?.severity).toBe('info')
    })

    it('reports one description shared by several pages once', () => {
        const pages = [
            live('/a/', 'x', { description: DESCRIPTION_OK }),
            live('/b/', 'x', { description: DESCRIPTION_OK }),
        ]
        const found = seoFindings(pages, 'a').filter(
            (f) => f.title === 'Pages share one meta description',
        )
        expect(found).toHaveLength(1)
    })

    it('reports nothing for a description inside the range', () => {
        const pages = [live('/a/', 'x', { description: DESCRIPTION_OK })]
        expect(
            seoFindings(pages, 'a').filter((f) => f.title.startsWith('Meta description is')),
        ).toEqual([])
    })
})

describe('seoFindings, canonical and language', () => {
    it('reports a missing canonical as one site-wide finding', () => {
        const pages = [live('/a/', 'x', { canonicals: [] }), live('/b/', 'x', { canonicals: [] })]
        const found = seoFindings(pages, 'a').filter(
            (f) => f.title === 'Pages have no canonical link',
        )
        expect(found).toHaveLength(1)
    })

    it('reports two canonical links on one page, on that page', () => {
        const pages = [
            live('/a/', 'x', {
                canonicals: ['https://hogwarts.test/a/', 'https://hogwarts.test/a2/'],
            }),
        ]
        const found = seoFindings(pages, 'a').filter(
            (f) => f.title === 'Page has more than one canonical link',
        )
        expect(found).toHaveLength(1)
        expect(found[0]?.severity).toBe('warning')
    })

    it('reports a site with no language declared, and an explicit noindex on a page', () => {
        const pages = [live('/a/', 'x', { lang: null, robots: 'noindex, nofollow' })]
        const titles = seoFindings(pages, 'a').map((f) => f.title)
        expect(titles).toContain('Pages declare no language')
        expect(titles).toContain('Page asks search engines not to index it')
    })

    it('reports nothing on a page that passes every head rule', () => {
        const pages = [titled('/a/', 'Owls'), titled('/b/', 'Brooms')]
        expect(seoFindings(pages, 'a')).toEqual([])
    })
})

import { describe, expect, it } from 'vitest'
import { seoFindingsOf } from '../src/lib/audit/seo'
import type { LivePage } from '../src/lib/types'
import { live } from './support/pages'

const DESCRIPTION_OK = `${'x'.repeat(130)}healthy`
const FOUND = { robotsTxtFound: true, sitemapFound: true }

function withHeadings(page: LivePage, headings: { level: number; text: string }[]): LivePage {
    return { ...page, body: { ...page.body, headings } }
}

// A page that passes every rule this module adds, so each test breaks exactly one of them.
function healthy(): LivePage {
    const page = live('/great-hall/', 'The four long tables ran the length of the room.', {
        description: DESCRIPTION_OK,
        viewport: 'width=device-width, initial-scale=1',
        openGraph: { 'og:title': 'The Great Hall' },
    })
    return withHeadings(page, [{ level: 1, text: 'The Great Hall' }])
}

describe('seoFindingsOf, h1-count', () => {
    it('does not flag a page with exactly one <h1>', () => {
        const findings = seoFindingsOf(healthy(), FOUND)
        expect(findings.some((f) => f.id.startsWith('seo.h1-count'))).toBe(false)
    })

    it('flags a page with no <h1>, as info', () => {
        const page = withHeadings(healthy(), [])
        const found = seoFindingsOf(page, FOUND).filter((f) => f.id.startsWith('seo.h1-count'))
        expect(found).toHaveLength(1)
        expect(found[0]?.severity).toBe('info')
        expect(found[0]?.title).toBe('Page has no <h1>')
    })

    it('flags a page with more than one <h1>, as info', () => {
        const page = withHeadings(healthy(), [
            { level: 1, text: 'The Great Hall' },
            { level: 1, text: 'The Entrance Hall' },
        ])
        const found = seoFindingsOf(page, FOUND).filter((f) => f.id.startsWith('seo.h1-count'))
        expect(found).toHaveLength(1)
        expect(found[0]?.severity).toBe('info')
        expect(found[0]?.title).toBe('Page has more than one <h1>')
    })
})

describe('seoFindingsOf, viewport-missing', () => {
    it('does not flag a page that declares a viewport', () => {
        const findings = seoFindingsOf(healthy(), FOUND)
        expect(findings.some((f) => f.id.startsWith('seo.viewport-missing'))).toBe(false)
    })

    it('flags a page with no <meta name="viewport">, as info', () => {
        const page = { ...healthy(), head: { ...healthy().head, viewport: null } }
        const found = seoFindingsOf(page, FOUND).filter((f) =>
            f.id.startsWith('seo.viewport-missing'),
        )
        expect(found).toHaveLength(1)
        expect(found[0]?.severity).toBe('info')
    })
})

describe('seoFindingsOf, og-missing', () => {
    it('does not flag a page carrying an Open Graph tag', () => {
        const findings = seoFindingsOf(healthy(), FOUND)
        expect(findings.some((f) => f.id.startsWith('seo.og-missing'))).toBe(false)
    })

    it('flags a page with no og:* tags, as info', () => {
        const page = { ...healthy(), head: { ...healthy().head, openGraph: {} } }
        const found = seoFindingsOf(page, FOUND).filter((f) => f.id.startsWith('seo.og-missing'))
        expect(found).toHaveLength(1)
        expect(found[0]?.severity).toBe('info')
    })
})

describe('seoFindingsOf, robots-txt-missing', () => {
    it('does not flag a site whose robots.txt was found', () => {
        const findings = seoFindingsOf(healthy(), FOUND)
        expect(findings.some((f) => f.id === 'seo.robots-txt-missing')).toBe(false)
    })

    it('flags a site with no robots.txt, as info, with no page of its own', () => {
        const found = seoFindingsOf(healthy(), { ...FOUND, robotsTxtFound: false }).filter(
            (f) => f.id === 'seo.robots-txt-missing',
        )
        expect(found).toHaveLength(1)
        expect(found[0]?.severity).toBe('info')
        expect(found[0]?.pageUrl).toBeUndefined()
    })
})

describe('seoFindingsOf, sitemap-missing', () => {
    it('does not flag a site whose sitemap was found', () => {
        const findings = seoFindingsOf(healthy(), FOUND)
        expect(findings.some((f) => f.id === 'seo.sitemap-missing')).toBe(false)
    })

    it('flags a site with no sitemap, as info, with no page of its own', () => {
        const found = seoFindingsOf(healthy(), { ...FOUND, sitemapFound: false }).filter(
            (f) => f.id === 'seo.sitemap-missing',
        )
        expect(found).toHaveLength(1)
        expect(found[0]?.severity).toBe('info')
        expect(found[0]?.pageUrl).toBeUndefined()
    })
})

describe('seoFindingsOf, the reused comparison rules', () => {
    it('never fires title-missing or description-missing twice on a page of one', () => {
        const page = { ...healthy(), title: '', head: { ...healthy().head, description: null } }
        const findings = seoFindingsOf(page, FOUND)
        expect(findings.filter((f) => f.title === 'Pages have no title')).toHaveLength(1)
        expect(findings.filter((f) => f.title === 'Pages have no meta description')).toHaveLength(1)
    })

    it('carries every finding under the seo category, with no site label of its own', () => {
        const findings = seoFindingsOf(healthy(), FOUND)
        for (const finding of findings) {
            expect(finding.category).toBe('seo')
            expect(finding).not.toHaveProperty('site')
        }
    })
})

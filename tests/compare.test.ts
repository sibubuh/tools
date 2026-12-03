import { describe, expect, it } from 'vitest'
import { compare } from '../src/lib/compare'
import type { Finding, LivePage, MatchMode, SiteSnapshot, WxrSnapshot } from '../src/lib/types'
import { readWxr } from '../src/server/sources/wxr'
import { fixture } from './support/stub'

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes)
const MODES: MatchMode[] = ['strict', 'fuzzy']

// The findings about the pair: a difference, or a page missing on one side. A thin page is a fact
// about one site, not a drift between two, and the fixture's own pages are short, so it is set aside.
const pairFindings = (findings: Finding[]) =>
    findings.filter((f) => f.category === 'content' && f.title !== 'Page is thin')

function wxrSnapshot(): WxrSnapshot {
    const read = readWxr(text(fixture('hogwarts.test/export.xml')))
    return {
        kind: 'wxr',
        siteUrl: read.siteUrl,
        pages: read.pages,
        errors: read.errors,
        notices: [],
    }
}

// The same pages as a live snapshot, with a head, so the SEO rules see a page they can judge.
function liveSnapshot(): SiteSnapshot {
    const pages: LivePage[] = wxrSnapshot().pages.map((page) => ({
        ...page,
        status: 200,
        head: {
            description: 'A passage of the owl post, kept for the self-scan.',
            canonicals: [page.url],
            robots: null,
            lang: 'en',
            generator: null,
            viewport: 'width=device-width, initial-scale=1',
            openGraph: {},
            twitter: {},
        },
    }))
    return {
        kind: 'live',
        origin: 'https://hogwarts.test',
        source: 'rest',
        pages,
        security: [],
        securityRead: true,
        errors: [],
        notices: [],
    }
}

describe('compare, self-scan', () => {
    it.each(MODES)(
        'a WXR snapshot against itself (%s): 100% similar, no content finding',
        (mode) => {
            const snap = wxrSnapshot()
            const result = compare(snap, snap, mode)
            expect(result.pairs).toHaveLength(snap.pages.length)
            for (const pair of result.pairs) expect(pair.similarity).toBe(1)
            expect(pairFindings(result.findings)).toEqual([])
        },
    )

    it.each(MODES)(
        'a live snapshot against itself (%s): 100% similar, no content finding',
        (mode) => {
            const snap = liveSnapshot()
            const result = compare(snap, snap, mode)
            expect(result.pairs).toHaveLength(snap.pages.length)
            for (const pair of result.pairs) expect(pair.similarity).toBe(1)
            expect(pairFindings(result.findings)).toEqual([])
        },
    )
})

describe('compare, stable ids', () => {
    it('two runs over the same snapshots produce the same finding ids', () => {
        const a = liveSnapshot()
        const b = wxrSnapshot()
        const first = compare(a, b, 'strict').findings.map((f) => f.id)
        const second = compare(a, b, 'strict').findings.map((f) => f.id)
        expect(second).toEqual(first)
    })

    it('the ids do not depend on the order the pages arrive in', () => {
        const a = liveSnapshot()
        if (a.kind !== 'live') throw new Error('expected a live snapshot')
        const reversed: SiteSnapshot = { ...a, pages: [...a.pages].reverse() }
        const b = wxrSnapshot()
        const ids = (s: SiteSnapshot) =>
            compare(s, b, 'strict')
                .findings.map((f) => f.id)
                .sort()
        expect(ids(reversed)).toEqual(ids(a))
    })
})

describe('compare, an empty side', () => {
    it('reports the empty site once and no page as missing on it', () => {
        const full = wxrSnapshot()
        const empty: WxrSnapshot = { ...full, pages: [] }
        const result = compare(full, empty, 'strict')
        const empties = result.findings.filter((f) => f.title.startsWith('No pages'))
        expect(empties).toHaveLength(1)
        expect(empties[0]?.site).toBe('b')
        expect(result.findings.filter((f) => f.title.startsWith('Page is missing'))).toEqual([])
    })
})

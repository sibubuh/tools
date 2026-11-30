// The comparison: pairs the pages of two sites, then runs the five rule families over the pair and
// over each site. Pure: a snapshot in, findings out (`architecture.md`, "The comparison is pure").

import type { Finding, MatchMode, PageRecord, SiteSnapshot } from '../types'
import { emptySite, missing, similarity, differs, thin } from './content'
import { matchPages } from './match'
import { seoFindings } from './seo'
import { typoFindings } from './typos'
import { badStatus, chromeLinks, deadEnd, duplicatePaths } from './url'

/**
 * One matched pair and how alike its text is, for the report's per-page view.
 * @since 0.1.0
 */
export type PagePair = { a: string; b: string; similarity: number }

/**
 * What a comparison found. Findings are sorted by id, so two runs over the same snapshots produce
 * the same list.
 * @since 0.1.0
 */
export type CompareResult = {
    findings: Finding[]
    pairs: PagePair[]
}

/**
 * Compares two read sites. Each site's own findings (thin pages, typos, URLs, SEO) are included,
 * and so are the findings about the pair (content differs, a page missing on one side).
 * @since 0.1.0
 */
export function compare(a: SiteSnapshot, b: SiteSnapshot, mode: MatchMode): CompareResult {
    const findings: Finding[] = []
    const pairs: PagePair[] = []
    const match = matchPages(a.pages, b.pages, mode)

    for (const pair of match.pairs) {
        const score = similarity(pair.a.body.text, pair.b.body.text)
        pairs.push({ a: pair.a.url, b: pair.b.url, similarity: score })
        const diff = differs(pair.a, pair.b, score)
        if (diff) findings.push(diff)
    }

    // An empty side is one finding; the other side's pages are then not "missing" on it.
    if (a.pages.length === 0) findings.push(emptySite('a', originOf(a)))
    if (b.pages.length === 0) findings.push(emptySite('b', originOf(b)))
    if (b.pages.length > 0) {
        for (const page of match.onlyA) findings.push(missing(page, 'b', originOf(b)))
    }
    if (a.pages.length > 0) {
        for (const page of match.onlyB) findings.push(missing(page, 'a', originOf(a)))
    }

    findings.push(...siteFindings(a, 'a'), ...siteFindings(b, 'b'))
    findings.sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
    return { findings, pairs }
}

// The findings of one site on its own. Head-only rules run only on a live site.
function siteFindings(snapshot: SiteSnapshot, site: 'a' | 'b'): Finding[] {
    const pages: PageRecord[] = snapshot.pages
    const chrome = chromeLinks(pages)
    const findings: Finding[] = [...duplicatePaths(pages, site)]
    for (const page of pages) {
        const thinFinding = thin(page, site)
        if (thinFinding) findings.push(thinFinding)
        findings.push(...typoFindings(page.body.text, page.url, page.path, site))
        const stuck = deadEnd(page, site, chrome)
        if (stuck) findings.push(stuck)
    }
    if (snapshot.kind === 'live') {
        findings.push(...seoFindings(snapshot.pages, site))
        for (const page of snapshot.pages) {
            const status = badStatus(page, site)
            if (status) findings.push(status)
        }
    }
    return findings
}

function originOf(snapshot: SiteSnapshot): string {
    return snapshot.kind === 'live' ? snapshot.origin : (snapshot.siteUrl ?? '(the export)')
}

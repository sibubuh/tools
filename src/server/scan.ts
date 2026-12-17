// The scan's server functions: run a scan, read a held scan, read one pair's diff. Each validates
// its input with zod as its first step; a server function is a public endpoint whatever the form
// does. The authorization is refused here, in the
// schema, so a request without it never reaches the network.

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import type { PagePair } from '../lib/compare'
import { compare } from '../lib/compare'
import { type DiffSegment, diffSegments, isOverDiffCap } from '../lib/compare/content'
import { toJson, toMarkdown } from '../lib/report'
import type {
    Fetcher,
    Finding,
    MatchMode,
    PageRecord,
    ScanError,
    ScanInput,
    ScanNotice,
    SiteInput,
    SiteSnapshot,
} from '../lib/types'
import { fetchSite } from './fetchSite'
import { createFetcher } from './http'
import { type HeldScan, heldScan, holdScan } from './store'
import { checkSecurity } from './security'
import { MAX_WXR_BYTES } from './sources/wxr'

const siteInput = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('url'), origin: z.url({ protocol: /^https?$/ }) }),
    z.object({ kind: z.literal('wxr'), xml: z.string().min(1).max(MAX_WXR_BYTES) }),
])

const scanInput = z.object({
    siteA: siteInput,
    siteB: siteInput,
    match: z.enum(['strict', 'fuzzy']),
    source: z.enum(['auto', 'rest', 'sitemap']),
    maxPages: z.number().int().min(1).max(200),
    authorized: z.literal(true, {
        error: 'The scan is refused until the owner confirms they are authorized to scan both sites.',
    }),
})

/**
 * What the result page shows for one site: where it came from and what could not be read.
 * @since 0.1.0
 */
export type SiteView = {
    label: string
    kind: 'live' | 'wxr'
    source: 'rest' | 'sitemap' | null
    pageCount: number
    // false for an export and for a site whose home page could not be read.
    securityRead: boolean
    errors: ScanError[]
    notices: ScanNotice[]
}

/**
 * A finished scan as the result page reads it: no page bodies, so the payload stays small.
 * @since 0.1.0
 */
export type ScanView = {
    id: string
    createdAt: string
    authorizedAt: string
    match: MatchMode
    source: 'auto' | 'rest' | 'sitemap'
    maxPages: number
    sites: { a: SiteView; b: SiteView }
    findings: Finding[]
    pairs: PagePair[]
}

/**
 * Runs a scan and holds its result. Returns the id; the result page reads it with `getScan`.
 * @since 0.1.0
 */
export const runScan = createServerFn({ method: 'POST' })
    .validator(scanInput)
    .handler(async ({ data }) => ({ id: holdScan(await scanSites(data)) }))

/**
 * A held scan by id, or null when it is unknown or has expired.
 * @since 0.1.0
 */
export const getScan = createServerFn({ method: 'GET' })
    .validator(z.object({ id: z.uuid() }))
    .handler(async ({ data }): Promise<ScanView | null> => {
        const held = heldScan(data.id)
        return held === null ? null : viewOf(held)
    })

/**
 * The word diff of one matched pair, by its index in the scan's pairs. Null when the scan or the
 * pair is unknown.
 * @since 0.1.0
 */
export const getPairDiff = createServerFn({ method: 'GET' })
    .validator(z.object({ id: z.uuid(), index: z.number().int().min(0) }))
    .handler(
        async ({
            data,
        }): Promise<{ pair: PagePair; segments: DiffSegment[]; truncated: boolean } | null> => {
            const held = heldScan(data.id)
            const pair = held?.pairs[data.index]
            if (held === null || pair === undefined) return null
            const pagesA: PageRecord[] = held.a.pages
            const pagesB: PageRecord[] = held.b.pages
            const a = pagesA.find((page) => page.url === pair.a)
            const b = pagesB.find((page) => page.url === pair.b)
            if (a === undefined || b === undefined) return null
            const truncated = isOverDiffCap(a.body.text) || isOverDiffCap(b.body.text)
            return { pair, segments: diffSegments(a.body.text, b.body.text), truncated }
        },
    )

/**
 * The findings of a held scan as a downloadable file: Markdown or JSON. Null when the scan is unknown.
 * @since 0.1.0
 */
export const getReport = createServerFn({ method: 'GET' })
    .validator(z.object({ id: z.uuid(), format: z.enum(['md', 'json']) }))
    .handler(async ({ data }): Promise<{ filename: string; type: string; body: string } | null> => {
        const held = heldScan(data.id)
        if (held === null) return null
        const name = data.id.slice(0, 8)
        if (data.format === 'json') {
            return {
                filename: `sibubuh-report-${name}.json`,
                type: 'application/json',
                body: toJson(held.findings),
            }
        }
        const view = viewOf(held)
        const meta = {
            siteA: view.sites.a.label,
            siteB: view.sites.b.label,
            createdAt: new Date(held.createdAt).toISOString(),
        }
        return {
            filename: `sibubuh-report-${name}.md`,
            type: 'text/markdown',
            body: toMarkdown(held.findings, meta),
        }
    })

/**
 * A finished scan, as `holdScan` takes it: everything a held scan carries but the id and the time
 * the store stamps on it.
 * @since 0.2.0
 */
export type Scanned = Omit<HeldScan, 'id' | 'createdAt'>

/**
 * Reads both sites and compares them. Both are read at once, sharing one fetcher, so the six
 * concurrent requests are shared between them as the network rules require. Exported so a second
 * delivery surface runs the same scan the server function does, rather than a copy of it.
 * @since 0.2.0
 */
export async function scanSites(input: ScanInput): Promise<Scanned> {
    const fetcher = createFetcher()
    const options = { maxPages: input.maxPages, source: input.source }
    const [a, b] = await Promise.all([
        readSide('a', input.siteA, fetcher, options),
        readSide('b', input.siteB, fetcher, options),
    ])
    const result = compare(a, b, input.match)
    return {
        authorizedAt: new Date().toISOString(),
        match: input.match,
        source: input.source,
        maxPages: input.maxPages,
        a,
        b,
        findings: [...result.findings, ...securityOf(a), ...securityOf(b)].sort(byId),
        pairs: result.pairs,
    }
}

// One site failing does not fail the scan: a failure is an error on that site's snapshot, and the
// other site's findings still come back.
async function readSide(
    site: 'a' | 'b',
    input: SiteInput,
    fetcher: Fetcher,
    options: { maxPages: number; source: 'auto' | 'rest' | 'sitemap' },
): Promise<SiteSnapshot> {
    try {
        const snapshot = await fetchSite(fetcher, input, options)
        if (snapshot.kind !== 'live') return snapshot
        const security = await checkSecurity(fetcher, snapshot.origin, site)
        return {
            ...snapshot,
            security: security.findings,
            securityRead: security.read,
            errors: [...snapshot.errors, ...security.errors],
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        const errors = [{ url: input.kind === 'url' ? input.origin : '(export)', message }]
        return input.kind === 'url'
            ? {
                  kind: 'live',
                  origin: input.origin,
                  source: null,
                  pages: [],
                  security: [],
                  securityRead: false,
                  errors,
                  notices: [],
              }
            : { kind: 'wxr', siteUrl: null, pages: [], errors, notices: [] }
    }
}

function securityOf(snapshot: SiteSnapshot): Finding[] {
    return snapshot.kind === 'live' ? snapshot.security : []
}

function viewOf(held: HeldScan): ScanView {
    return {
        id: held.id,
        createdAt: new Date(held.createdAt).toISOString(),
        authorizedAt: held.authorizedAt,
        match: held.match,
        source: held.source,
        maxPages: held.maxPages,
        sites: { a: siteView(held.a), b: siteView(held.b) },
        findings: held.findings,
        pairs: held.pairs,
    }
}

function siteView(snapshot: SiteSnapshot): SiteView {
    return snapshot.kind === 'live'
        ? {
              label: snapshot.origin,
              kind: 'live',
              source: snapshot.source,
              pageCount: snapshot.pages.length,
              securityRead: snapshot.securityRead,
              errors: snapshot.errors,
              notices: snapshot.notices,
          }
        : {
              label: snapshot.siteUrl ?? '(export)',
              kind: 'wxr',
              source: null,
              pageCount: snapshot.pages.length,
              securityRead: false,
              errors: snapshot.errors,
              notices: snapshot.notices,
          }
}

function byId(x: Finding, y: Finding): number {
    return x.id < y.id ? -1 : x.id > y.id ? 1 : 0
}

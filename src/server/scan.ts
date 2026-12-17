// The scan's server functions: run a scan, read a held scan, read one pair's diff. Each validates
// its input with zod as its first step; a server function is a public endpoint whatever the form
// does. The authorization is refused here, in the
// schema, so a request without it never reaches the network. The scan itself lives in
// `scanSites.ts`, reached only from inside a handler: a module that defines a server function is
// loaded by the browser too, so anything it exports is something the browser must import.

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import type { PagePair } from '../lib/compare'
import { type DiffSegment, diffSegments, isOverDiffCap } from '../lib/compare/content'
import { toJson, toMarkdown } from '../lib/report'
import type {
    Finding,
    MatchMode,
    PageRecord,
    ScanError,
    ScanNotice,
    SiteSnapshot,
} from '../lib/types'
import { scanSites } from './scanSites'
import { type HeldScan, heldScan, holdScan } from './store'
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

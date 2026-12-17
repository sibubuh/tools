// The scan itself, kept out of `scan.ts` on purpose. A module that defines a server function is
// imported by the form that calls it, so the browser loads a copy of it with the handler bodies
// replaced by RPC stubs; what that copy still exports, it must still import. A scan reaches the
// resolver through the fetcher, and Node's own module behind it is a stub in a browser that throws
// the moment it is touched — enough to kill hydration on every page. Here the only live reference
// is from inside the handler, so nothing of this file survives into the client.

import { compare } from '../lib/compare'
import type { Fetcher, Finding, ScanInput, SiteInput, SiteSnapshot } from '../lib/types'
import { fetchSite } from './fetchSite'
import { createFetcher } from './http'
import { checkSecurity } from './security'
import type { HeldScan } from './store'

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

function byId(x: Finding, y: Finding): number {
    return x.id < y.id ? -1 : x.id > y.id ? 1 : 0
}

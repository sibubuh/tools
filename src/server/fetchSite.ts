// Builds one SiteSnapshot: picks the source, inventories the pages, caps the count, and reads each
// page's HTML. A failed URL lands on `errors` and the scan continues; one bad site never fails a
// scan (typescript.md, "Errors"). Security checks are added in phase 4.

import type {
    Fetcher,
    LivePage,
    PageRef,
    ScanError,
    ScanNotice,
    SiteInput,
    SiteSnapshot,
} from '../lib/types'
import { sameSite } from './http'
import { readPage } from './sources/html'
import { readRest } from './sources/rest'
import { readSitemap } from './sources/sitemap'
import { readWxr } from './sources/wxr'

export type SourceChoice = 'auto' | 'rest' | 'sitemap'

export type FetchSiteOptions = {
    maxPages: number
    // `auto` tries the REST API and falls back to the sitemap (architecture.md).
    source?: SourceChoice
}

/**
 * Reads one site: a live site over the injected fetcher, or an uploaded export without a fetch.
 * @since 0.1.0
 */
export async function fetchSite(
    fetcher: Fetcher,
    input: SiteInput,
    options: FetchSiteOptions,
): Promise<SiteSnapshot> {
    if (input.kind === 'wxr') {
        const read = readWxr(input.xml)
        return {
            kind: 'wxr',
            siteUrl: read.siteUrl,
            pages: read.pages.slice(0, options.maxPages),
            errors: read.errors,
        }
    }
    return fetchLive(fetcher, input.origin, options)
}

async function fetchLive(
    fetcher: Fetcher,
    given: string,
    { maxPages, source = 'auto' }: FetchSiteOptions,
): Promise<SiteSnapshot> {
    let site: URL
    try {
        site = new URL(given)
    } catch {
        return liveResult(given, null, [], [], [{ url: given, message: 'not an absolute URL' }])
    }
    const origin = site.origin
    const inventory = await inventoryOf(fetcher, origin, maxPages, source)
    const notices = [...inventory.notices]
    const errors = [...inventory.errors]

    const seen = new Set<string>()
    const inside: PageRef[] = []
    for (const ref of inventory.refs) {
        if (seen.has(ref.url)) continue
        seen.add(ref.url)
        if (!isOnSite(site, ref.url)) {
            notices.push({ url: ref.url, message: 'outside the site; not read' })
            continue
        }
        inside.push(ref)
    }

    const reads = await Promise.all(
        inside.slice(0, maxPages).map(async (ref) => ({
            ref,
            read: await readPage(fetcher, ref),
        })),
    )
    const pages: LivePage[] = []
    for (const { ref, read } of reads) {
        if (read.ok) {
            pages.push(read.page)
            notices.push(...read.notices)
        } else {
            errors.push({ url: ref.url, message: read.message })
        }
    }
    return liveResult(origin, inventory.source, pages, notices, errors)
}

type Inventory = {
    source: 'rest' | 'sitemap' | null
    refs: PageRef[]
    notices: ScanNotice[]
    errors: ScanError[]
}

// REST first under `auto`; the sitemap when REST cannot serve the site. Either choice alone never
// tries the other.
async function inventoryOf(
    fetcher: Fetcher,
    origin: string,
    limit: number,
    choice: 'auto' | 'rest' | 'sitemap',
): Promise<Inventory> {
    const notices: ScanNotice[] = []
    if (choice !== 'sitemap') {
        const rest = await readRest(fetcher, origin, limit)
        if (rest.ok) {
            return { source: 'rest', refs: rest.pages, notices: rest.notices, errors: [] }
        }
        if (choice === 'rest') {
            return {
                source: null,
                refs: [],
                notices,
                errors: [{ url: origin, message: `REST API: ${rest.reason}` }],
            }
        }
        notices.push({
            url: origin,
            message: `REST API unavailable (${rest.reason}); read the sitemap instead`,
        })
    }
    const sitemap = await readSitemap(fetcher, origin, limit)
    if (!sitemap.ok) {
        return {
            source: null,
            refs: [],
            notices,
            errors: [{ url: origin, message: `no inventory: ${sitemap.reason}` }],
        }
    }
    return { source: 'sitemap', refs: sitemap.pages, notices, errors: sitemap.errors }
}

function isOnSite(site: URL, url: string): boolean {
    try {
        return sameSite(site, new URL(url))
    } catch {
        return false
    }
}

function liveResult(
    origin: string,
    source: 'rest' | 'sitemap' | null,
    pages: LivePage[],
    notices: ScanNotice[],
    errors: ScanError[],
): SiteSnapshot {
    return { kind: 'live', origin, source, pages, security: [], errors, notices }
}

// The WordPress REST API as an inventory: every published post and page, with its link, title, and
// modification date. It carries no HTML and no head, so it is only the first of the two passes
// (architecture.md, "three data sources").

import type { Fetcher, PageRef, ScanNotice } from '../../lib/types'
import { gmt, pathOf } from './common'
import { plainText } from './html'

export const PER_PAGE = 100
// A safety stop for a server that never sends a short page: 500 pages is 50,000 items.
const MAX_PAGES_PER_ENDPOINT = 500
const ENDPOINTS = ['posts', 'pages'] as const

type EndpointRead =
    | { ok: true; pages: PageRef[]; notices: ScanNotice[] }
    | { ok: false; reason: string }

/**
 * Lists the posts and the pages of one site through the REST API, up to `limit` pages in all.
 * Returns the reason when the API cannot serve the site (disabled, forbidden, or not JSON), so
 * the caller can fall back to the sitemap. Never throws.
 * @since 0.1.0
 */
export async function readRest(
    fetcher: Fetcher,
    origin: string,
    limit: number,
): Promise<EndpointRead> {
    const pages: PageRef[] = []
    const notices: ScanNotice[] = []
    for (const endpoint of ENDPOINTS) {
        const read = await readEndpoint(fetcher, origin, endpoint, limit - pages.length)
        if (!read.ok) return read
        pages.push(...read.pages)
        notices.push(...read.notices)
    }
    return { ok: true, pages, notices }
}

async function readEndpoint(
    fetcher: Fetcher,
    origin: string,
    endpoint: (typeof ENDPOINTS)[number],
    remaining: number,
): Promise<EndpointRead> {
    const pages: PageRef[] = []
    const notices: ScanNotice[] = []
    if (remaining <= 0) return { ok: true, pages, notices }

    const base = `${origin}/wp-json/wp/v2/${endpoint}`
    let skipped = 0
    let totalPages: number | null = null
    for (let page = 1; page <= MAX_PAGES_PER_ENDPOINT; page++) {
        const url = `${base}?per_page=${PER_PAGE}&page=${page}&_fields=link,title,modified_gmt`
        const outcome = await fetcher.send({ method: 'GET', url })
        if (outcome.kind === 'failure') {
            return { ok: false, reason: `${endpoint}: ${outcome.reason} (${outcome.detail})` }
        }
        if (outcome.status !== 200)
            return { ok: false, reason: `${endpoint}: HTTP ${outcome.status}` }
        const items = parseList(outcome.bytes)
        if (items === null) return { ok: false, reason: `${endpoint}: the body is not a JSON list` }

        if (page === 1) {
            totalPages = totalPagesOf(outcome.headers)
            if (totalPages === null) {
                notices.push({
                    url: base,
                    message:
                        'X-WP-TotalPages is missing or not a number; read pages until a short page',
                })
            }
        }
        for (const item of items) {
            const ref = refOf(item)
            if (ref === null) skipped++
            else pages.push(ref)
            if (pages.length >= remaining) break
        }
        if (pages.length >= remaining) break

        // With the header, the count is the stop. Without it, a page with fewer items than asked
        // for is the last one. `Number(null)` is NaN, so a missing header must not reach the first
        // branch: that loop stops after one page and reports nothing wrong.
        const more = totalPages !== null ? page < totalPages : items.length === PER_PAGE
        if (!more || items.length === 0) break
    }
    if (skipped > 0) {
        notices.push({
            url: base,
            message: `${skipped} item(s) without a usable link were skipped`,
        })
    }
    return { ok: true, pages, notices }
}

// The X-WP-TotalPages header as a count, or null when it is missing or not a whole number.
function totalPagesOf(headers: Record<string, string>): number | null {
    const raw = headers['x-wp-totalpages']
    if (raw === undefined || !/^\d+$/.test(raw.trim())) return null
    return Number(raw.trim())
}

function parseList(bytes: Uint8Array): unknown[] | null {
    let value: unknown
    try {
        value = JSON.parse(new TextDecoder().decode(bytes))
    } catch {
        return null
    }
    return Array.isArray(value) ? value : null
}

// One REST item as a PageRef, or null when it has no usable link. `title.rendered` is HTML-escaped,
// so it is decoded once here.
function refOf(item: unknown): PageRef | null {
    if (typeof item !== 'object' || item === null) return null
    const url = 'link' in item && typeof item.link === 'string' ? item.link.trim() : ''
    const path = pathOf(url)
    if (path === null) return null
    const title = 'title' in item && isRendered(item.title) ? plainText(item.title.rendered) : ''
    const modified =
        'modified_gmt' in item && typeof item.modified_gmt === 'string' ? item.modified_gmt : ''
    return { url, path, title, modifiedAt: gmt(modified) }
}

function isRendered(value: unknown): value is { rendered: string } {
    return (
        typeof value === 'object' &&
        value !== null &&
        'rendered' in value &&
        typeof value.rendered === 'string'
    )
}

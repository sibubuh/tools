// The sitemap as an inventory. WordPress core publishes /wp-sitemap.xml from 5.5; Yoast and most
// SEO plugins publish /sitemap_index.xml; a hand-made site has /sitemap.xml. The first one that
// parses wins. Sitemaps may be gzipped and may index other sitemaps.

import { gunzipSync } from 'node:zlib'
import type { Fetcher, PageRef, ScanError, ScanNotice } from '../../lib/types'
import { sameSite } from '../http'
import { fieldOf, list, parseXml, pathOf, text } from './common'

export const SITEMAP_PATHS = ['/wp-sitemap.xml', '/sitemap_index.xml', '/sitemap.xml'] as const
// The root plus its children: a cap on how many sitemap files one site can make us read.
export const MAX_SITEMAP_FETCHES = 20
// An index may point to an index that points to a list. Anything deeper is refused.
const MAX_DEPTH = 2
// The decompressed size cap: a small gzip can expand to a very large XML document.
const MAX_XML_BYTES = 10 * 1024 * 1024
// WordPress's archive sitemaps: one page per author, category, or tag. Generated chrome, not pages.
const ARCHIVE_SITEMAP = /\/wp-sitemap-(users|taxonomies-(category|post_tag))-\d+\.xml$/

type Sitemap = { kind: 'urlset'; pages: PageRef[] } | { kind: 'index'; children: string[] }

export type SitemapRead =
    | { ok: true; pages: PageRef[]; errors: ScanError[]; notices: ScanNotice[]; from: string }
    | { ok: false; reason: string }

/**
 * Lists a site's pages from its first parseable sitemap, up to `limit` pages. Returns the reason
 * when no candidate parses. A child sitemap that cannot be read is an error on the result, and the
 * rest still count. Never throws.
 * @since 0.1.0
 */
export async function readSitemap(
    fetcher: Fetcher,
    origin: string,
    limit: number,
): Promise<SitemapRead> {
    const tried: string[] = []
    for (const path of SITEMAP_PATHS) {
        const url = `${origin}${path}`
        const root = await loadSitemap(fetcher, url)
        if (!root.ok) {
            tried.push(`${path}: ${root.reason}`)
            continue
        }
        const walk: Walk = { fetches: 1, pages: [], errors: [], notices: [] }
        await collect(fetcher, origin, root.sitemap, 0, limit, walk)
        return {
            ok: true,
            pages: walk.pages.slice(0, limit),
            errors: walk.errors,
            notices: walk.notices,
            from: path,
        }
    }
    return { ok: false, reason: tried.join('; ') }
}

type Walk = { fetches: number; pages: PageRef[]; errors: ScanError[]; notices: ScanNotice[] }

async function collect(
    fetcher: Fetcher,
    origin: string,
    sitemap: Sitemap,
    depth: number,
    limit: number,
    walk: Walk,
): Promise<void> {
    if (sitemap.kind === 'urlset') {
        walk.pages.push(...sitemap.pages)
        return
    }
    for (const child of sitemap.children) {
        if (walk.pages.length >= limit) return
        const childUrl = tryUrl(child)
        if (childUrl === null) continue
        if (ARCHIVE_SITEMAP.test(childUrl.pathname)) {
            walk.notices.push({ url: child, message: 'archive sitemap; not read' })
            continue
        }
        // A sitemap on another host is not read: the network boundary is the scanned site.
        if (!sameSite(new URL(origin), childUrl)) {
            walk.errors.push({ url: child, message: 'outside the site; not read' })
            continue
        }
        if (depth >= MAX_DEPTH) {
            walk.errors.push({ url: child, message: 'sitemap index nested too deep; not read' })
            continue
        }
        if (walk.fetches >= MAX_SITEMAP_FETCHES) {
            walk.errors.push({
                url: child,
                message: `more than ${MAX_SITEMAP_FETCHES} sitemap files; not read`,
            })
            continue
        }
        walk.fetches++
        const loaded = await loadSitemap(fetcher, child)
        if (!loaded.ok) {
            walk.errors.push({ url: child, message: loaded.reason })
            continue
        }
        await collect(fetcher, origin, loaded.sitemap, depth + 1, limit, walk)
    }
}

async function loadSitemap(
    fetcher: Fetcher,
    url: string,
): Promise<{ ok: true; sitemap: Sitemap } | { ok: false; reason: string }> {
    const outcome = await fetcher.send({ method: 'GET', url })
    if (outcome.kind === 'failure')
        return { ok: false, reason: `${outcome.reason} (${outcome.detail})` }
    if (outcome.status !== 200) return { ok: false, reason: `HTTP ${outcome.status}` }

    let bytes = outcome.bytes
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
        try {
            bytes = gunzipSync(bytes, { maxOutputLength: MAX_XML_BYTES })
        } catch {
            return { ok: false, reason: 'gzip could not be read, or expands past the cap' }
        }
    }
    let root: unknown
    try {
        root = parseXml(new TextDecoder().decode(bytes))
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        return { ok: false, reason: `not XML: ${reason}` }
    }
    const urlset = fieldOf(root, 'urlset')
    if (urlset !== undefined) {
        const pages = list(fieldOf(urlset, 'url')).flatMap((entry): PageRef[] => {
            const url = text(fieldOf(entry, 'loc'))
            const path = pathOf(url)
            if (path === null) return []
            const lastmod = text(fieldOf(entry, 'lastmod'))
            return [{ url, path, title: '', modifiedAt: lastmod || null }]
        })
        return { ok: true, sitemap: { kind: 'urlset', pages } }
    }
    const index = fieldOf(root, 'sitemapindex')
    if (index !== undefined) {
        const children = list(fieldOf(index, 'sitemap'))
            .map((entry) => text(fieldOf(entry, 'loc')))
            .filter((loc) => loc !== '')
        return { ok: true, sitemap: { kind: 'index', children } }
    }
    return { ok: false, reason: 'not a sitemap (no urlset or sitemapindex root)' }
}

function tryUrl(value: string): URL | null {
    try {
        return new URL(value)
    } catch {
        return null
    }
}

// A WordPress export (WXR, the Tools > Export file) as a snapshot with no head and no security
// report. The file is user-supplied, so it is the hostile input here: external entities and
// entity expansion are refused by parseXml, and the size is capped before any parsing.

import type { PageRecord, ScanError } from '../../lib/types'
import { fieldOf, gmt, list, parseXml, pathOf, text } from './common'
import { bodyOfFragment } from './html'

// 20 MiB: a large real export is tens of MB with media metadata; a page's text is what matters.
export const MAX_WXR_BYTES = 20 * 1024 * 1024
const KEPT_TYPES = new Set(['post', 'page'])

export type WxrRead = { pages: PageRecord[]; siteUrl: string | null; errors: ScanError[] }

/**
 * Reads the published posts and pages of an export. Drafts, attachments, and menu items are not
 * read: a comparison is of what the public can see. Never throws.
 * @since 0.1.0
 */
export function readWxr(xml: string): WxrRead {
    const size = new TextEncoder().encode(xml).byteLength
    if (size > MAX_WXR_BYTES) {
        return {
            pages: [],
            siteUrl: null,
            errors: [
                {
                    url: '(export)',
                    message: `export is ${size} bytes; the cap is ${MAX_WXR_BYTES}`,
                },
            ],
        }
    }
    let root: unknown
    try {
        root = parseXml(xml)
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        return { pages: [], siteUrl: null, errors: [{ url: '(export)', message: reason }] }
    }
    const channel = fieldOf(fieldOf(root, 'rss'), 'channel')
    if (channel === undefined) {
        return {
            pages: [],
            siteUrl: null,
            errors: [{ url: '(export)', message: 'not a WordPress export (no rss channel)' }],
        }
    }
    const pages = list(fieldOf(channel, 'item')).flatMap(pageOf)
    return {
        pages,
        siteUrl: text(fieldOf(channel, 'link')) || null,
        errors:
            pages.length === 0
                ? [{ url: '(export)', message: 'no published posts or pages in the export' }]
                : [],
    }
}

function pageOf(item: unknown): PageRecord[] {
    const type = text(fieldOf(item, 'wp:post_type'))
    if (!KEPT_TYPES.has(type) || text(fieldOf(item, 'wp:status')) !== 'publish') return []
    const url = text(fieldOf(item, 'link'))
    const path = pathOf(url)
    if (path === null) return []
    return [
        {
            url,
            path,
            title: text(fieldOf(item, 'title')),
            modifiedAt: gmt(text(fieldOf(item, 'wp:post_modified_gmt'))),
            body: bodyOfFragment(text(fieldOf(item, 'content:encoded')), url),
        },
    ]
}

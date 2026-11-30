// A WordPress export (WXR, the Tools > Export file) as a snapshot with no head and no security
// report. The file is user-supplied, so it is the hostile input here: external entities and
// entity expansion are refused by parseXml, and the size is capped before any parsing.

import type { PageRecord, ScanError, ScanNotice } from '../../lib/types'
import { fieldOf, gmt, list, parseXml, pathOf, text } from './common'
import { bodyOfFragment } from './html'

// 20 MiB: a large real export is tens of MB with media metadata; a page's text is what matters.
export const MAX_WXR_BYTES = 20 * 1024 * 1024
const KEPT_TYPES = new Set(['post', 'page'])

export type WxrRead = {
    pages: PageRecord[]
    siteUrl: string | null
    errors: ScanError[]
    notices: ScanNotice[]
}

/**
 * Reads the published posts and pages of an export. Everything else is counted into a notice, so
 * the report says what the export held and was not read: drafts, attachments, menu items. Never
 * throws.
 * @since 0.1.0
 */
export function readWxr(xml: string): WxrRead {
    const failed = (message: string): WxrRead => ({
        pages: [],
        siteUrl: null,
        errors: [{ url: '(export)', message }],
        notices: [],
    })
    const size = new TextEncoder().encode(xml).byteLength
    if (size > MAX_WXR_BYTES) {
        return failed(`export is ${size} bytes; the cap is ${MAX_WXR_BYTES}`)
    }
    let root: unknown
    try {
        root = parseXml(xml)
    } catch (error) {
        return failed(error instanceof Error ? error.message : String(error))
    }
    const channel = fieldOf(fieldOf(root, 'rss'), 'channel')
    if (channel === undefined) return failed('not a WordPress export (no rss channel)')

    const pages: PageRecord[] = []
    const skipped = new Map<string, number>()
    for (const item of list(fieldOf(channel, 'item'))) {
        const read = pageOf(item)
        if (read.kind === 'page') pages.push(read.page)
        else skipped.set(read.label, (skipped.get(read.label) ?? 0) + 1)
    }
    return {
        pages,
        siteUrl: text(fieldOf(channel, 'link')) || null,
        errors:
            pages.length === 0
                ? [{ url: '(export)', message: 'no published posts or pages in the export' }]
                : [],
        notices: [...skipped].map(([label, count]) => ({
            url: '(export)',
            message: `${count} item(s) not read: ${label}`,
        })),
    }
}

type ItemRead = { kind: 'page'; page: PageRecord } | { kind: 'skip'; label: string }

function pageOf(item: unknown): ItemRead {
    const type = text(fieldOf(item, 'wp:post_type'))
    const status = text(fieldOf(item, 'wp:status'))
    if (type === 'attachment') return { kind: 'skip', label: 'attachment (media, not a page)' }
    if (!KEPT_TYPES.has(type))
        return { kind: 'skip', label: `${type || 'untyped'} (not a post or page)` }
    if (status !== 'publish') return { kind: 'skip', label: `${status || 'unstated'} ${type}` }
    const url = text(fieldOf(item, 'link'))
    const path = pathOf(url)
    if (path === null) return { kind: 'skip', label: `${type} without a usable link` }
    return {
        kind: 'page',
        page: {
            url,
            path,
            title: text(fieldOf(item, 'title')),
            modifiedAt: gmt(text(fieldOf(item, 'wp:post_modified_gmt'))),
            body: bodyOfFragment(text(fieldOf(item, 'content:encoded')), url),
        },
    }
}

// URL rules: two pages that are one path, a page that failed, a page with no way onward. Pure.

import type { Finding, LivePage, PageRecord } from '../types'
import { pageSlug, namePages } from './names'
import { pathKey } from './match'

/**
 * A link on at least this share of a site's pages, and on at least `CHROME_MIN_PAGES` of them, is
 * site chrome: the navigation and footer every page repeats. Chrome is not a way onward.
 * @since 0.1.0
 */
export const CHROME_SHARE = 0.5
export const CHROME_MIN_PAGES = 3

/**
 * The internal links that are site chrome: repeated across the site's pages (on at least half of
 * them, and at least three), so the dead-end rule does not count navigation as a way onward.
 * @since 0.1.0
 */
export function chromeLinks(pages: PageRecord[]): Set<string> {
    const counts = new Map<string, number>()
    for (const page of pages) {
        for (const link of new Set(page.body.links.internal)) {
            counts.set(link, (counts.get(link) ?? 0) + 1)
        }
    }
    const floor = Math.max(CHROME_MIN_PAGES, Math.ceil(pages.length * CHROME_SHARE))
    return new Set([...counts].filter(([, n]) => n >= floor).map(([link]) => link))
}

/**
 * One finding per group of pages whose paths are one path once normalised (`/About` and
 * `/about/`). A site-wide problem: one finding names the group.
 * @since 0.1.0
 */
export function duplicatePaths(pages: PageRecord[], site: 'a' | 'b'): Finding[] {
    const groups = new Map<string, PageRecord[]>()
    for (const page of pages) {
        const key = pathKey(page.path)
        groups.set(key, [...(groups.get(key) ?? []), page])
    }
    return [...groups]
        .filter(([, group]) => group.length > 1)
        .map(([key, group]) => ({
            id: `url.duplicate-path.${site}.${pageSlug(key)}`,
            category: 'url' as const,
            severity: 'warning' as const,
            site,
            title: 'Pages share one path',
            detail: `${group.length} pages are one path once case and trailing slash are ignored: ${namePages(group.map((p) => p.url))}.`,
            suggestion: `Keep one URL for this page and redirect the others to it with a 301, then update the links that point at them.`,
        }))
}

/**
 * A page with no internal link to any other page once chrome is set aside. The page is a dead end
 * for a reader who arrives at it.
 * @since 0.1.0
 */
export function deadEnd(page: PageRecord, site: 'a' | 'b', chrome: Set<string>): Finding | null {
    const onward = page.body.links.internal.filter((link) => !chrome.has(link) && link !== page.url)
    if (onward.length > 0) return null
    return {
        id: `url.dead-end.${site}.${pageSlug(page.path)}`,
        category: 'url',
        severity: 'info',
        site,
        pageUrl: page.url,
        title: 'Page links nowhere else on the site',
        detail: `${page.path} links only to site chrome (navigation, footer) or to itself.`,
        suggestion: `Link ${page.path} to the page a reader would go to next, in its body copy.`,
    }
}

/**
 * The finding for a live page that answered with an error status, or null for a page that did not.
 * A 5xx is the site's fault and a 4xx a broken address; both are named.
 * @since 0.1.0
 */
export function badStatus(page: LivePage, site: 'a' | 'b'): Finding | null {
    if (page.status < 400) return null
    const server = page.status >= 500
    return {
        id: `url.status.${site}.${pageSlug(page.path)}`,
        category: 'url',
        severity: server ? 'critical' : 'warning',
        site,
        pageUrl: page.url,
        title: `Page answered ${page.status}`,
        detail: `${page.url} answered ${page.status} when it was read.`,
        suggestion: server
            ? 'Fix the server error behind this page, then scan again; a page that fails to render is not a page the site can compare.'
            : `Restore ${page.path}, or redirect it with a 301 to the page that replaces it.`,
    }
}

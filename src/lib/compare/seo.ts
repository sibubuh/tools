// SEO rules over a live page's head. A WXR export carries no head, so these rules never see it.
// Pure. A problem the whole site shares is one finding that names the pages; a problem with one
// page is that page's finding.

import type { Finding, LivePage } from '../types'
import { namePages, pageSlug } from './names'

/**
 * A title longer than this is cut in search results.
 * @since 0.1.0
 */
export const TITLE_MAX = 60

/**
 * A meta description outside this range is cut, or too short to say what the page is.
 * @since 0.1.0
 */
export const DESCRIPTION_MIN = 120
export const DESCRIPTION_MAX = 160

/**
 * The SEO findings of one live site's pages.
 * @since 0.1.0
 */
export function seoFindings(pages: LivePage[], site: 'a' | 'b'): Finding[] {
    const findings: Finding[] = []
    const titled = pages.filter((p) => p.title.trim() !== '')
    const untitled = pages.filter((p) => p.title.trim() === '')
    if (untitled.length > 0) {
        findings.push(
            siteWide(site, 'title-missing', 'warning', {
                title: 'Pages have no title',
                detail: `No <title> text on ${untitled.length} page(s): ${namePages(untitled.map((p) => p.url))}.`,
                suggestion:
                    'Give each page a title of its own, under 60 characters, naming what the page is.',
            }),
        )
    }
    for (const group of groupBy(titled, (p) => p.title.trim().toLowerCase())) {
        findings.push(
            siteWide(site, `title-duplicate.${pageSlug(group[0]?.title ?? '')}`, 'warning', {
                title: 'Pages share one title',
                detail: `${group.length} pages have the title "${group[0]?.title.trim()}": ${namePages(group.map((p) => p.url))}.`,
                suggestion:
                    'Write a title for each of these pages that names its own subject, so each title is unique on the site.',
            }),
        )
    }
    for (const page of titled) {
        if ([...page.title.trim()].length > TITLE_MAX) {
            findings.push(
                perPage(site, 'title-long', page, 'info', {
                    title: 'Title is longer than 60 characters',
                    detail: `${page.url} has a ${[...page.title.trim()].length}-character title; search results cut it at about ${TITLE_MAX}.`,
                    suggestion: `Shorten the title to ${TITLE_MAX} characters or fewer, keeping the subject first.`,
                }),
            )
        }
    }

    const described = pages.filter((p) => (p.head.description ?? '').trim() !== '')
    const undescribed = pages.filter((p) => (p.head.description ?? '').trim() === '')
    if (undescribed.length > 0) {
        findings.push(
            siteWide(site, 'description-missing', 'warning', {
                title: 'Pages have no meta description',
                detail: `No meta description on ${undescribed.length} page(s): ${namePages(undescribed.map((p) => p.url))}.`,
                suggestion: `Write a meta description of ${DESCRIPTION_MIN}-${DESCRIPTION_MAX} characters for each page, saying what a reader gets from it.`,
            }),
        )
    }
    for (const group of groupBy(described, (p) => (p.head.description ?? '').trim())) {
        findings.push(
            siteWide(
                site,
                `description-duplicate.${pageSlug((group[0]?.head.description ?? '').slice(0, 40))}`,
                'warning',
                {
                    title: 'Pages share one meta description',
                    detail: `${group.length} pages have the same meta description: ${namePages(group.map((p) => p.url))}.`,
                    suggestion:
                        'Write a description for each page that says what that page holds, not the site in general.',
                },
            ),
        )
    }
    for (const page of described) {
        const length = [...(page.head.description ?? '').trim()].length
        if (length < DESCRIPTION_MIN || length > DESCRIPTION_MAX) {
            findings.push(
                perPage(site, 'description-length', page, 'info', {
                    title: `Meta description is ${length} characters`,
                    detail: `${page.url} has a ${length}-character meta description; write ${DESCRIPTION_MIN}-${DESCRIPTION_MAX}.`,
                    suggestion: `Rewrite the meta description to ${DESCRIPTION_MIN}-${DESCRIPTION_MAX} characters, the first sentence stating what the page is.`,
                }),
            )
        }
    }

    const uncanonical = pages.filter((p) => p.head.canonicals.length === 0)
    if (uncanonical.length > 0) {
        findings.push(
            siteWide(site, 'canonical-missing', 'warning', {
                title: 'Pages have no canonical link',
                detail: `No <link rel="canonical"> on ${uncanonical.length} page(s): ${namePages(uncanonical.map((p) => p.url))}.`,
                suggestion:
                    'Add <link rel="canonical" href="..."> with the page\'s own address to each page\'s head.',
            }),
        )
    }
    for (const page of pages) {
        if (page.head.canonicals.length > 1) {
            findings.push(
                perPage(site, 'canonical-several', page, 'warning', {
                    title: 'Page has more than one canonical link',
                    detail: `${page.url} declares ${page.head.canonicals.length} canonical links: ${page.head.canonicals.join(', ')}.`,
                    suggestion:
                        'Keep one <link rel="canonical"> in the head, naming the page itself, and remove the others.',
                }),
            )
        }
    }

    const unlanguaged = pages.filter((p) => !p.head.lang)
    if (unlanguaged.length > 0) {
        findings.push(
            siteWide(site, 'lang-missing', 'info', {
                title: 'Pages declare no language',
                detail: `No lang attribute on <html> for ${unlanguaged.length} page(s): ${namePages(unlanguaged.map((p) => p.url))}.`,
                suggestion:
                    'Set the language on the html element, for example <html lang="id">, in the theme template.',
            }),
        )
    }
    for (const page of pages) {
        if (page.head.robots?.toLowerCase().includes('noindex')) {
            findings.push(
                perPage(site, 'noindex', page, 'info', {
                    title: 'Page asks search engines not to index it',
                    detail: `${page.url} carries "${page.head.robots}".`,
                    suggestion:
                        'Remove noindex if the page should appear in search; keep it only for a page that should not.',
                }),
            )
        }
    }
    return findings
}

type Copy = { title: string; detail: string; suggestion: string }

// A site-wide finding has no pageUrl: its detail names the group.
function siteWide(
    site: 'a' | 'b',
    rule: string,
    severity: Finding['severity'],
    copy: Copy,
): Finding {
    return {
        id: `seo.${rule}.${site}`,
        category: 'seo',
        severity,
        site,
        ...copy,
    }
}

function perPage(
    site: 'a' | 'b',
    rule: string,
    page: LivePage,
    severity: Finding['severity'],
    copy: Copy,
): Finding {
    return {
        id: `seo.${rule}.${site}.${pageSlug(page.path)}`,
        category: 'seo',
        severity,
        site,
        pageUrl: page.url,
        ...copy,
    }
}

function groupBy<T>(items: T[], key: (item: T) => string): T[][] {
    const groups = new Map<string, T[]>()
    for (const item of items) {
        const k = key(item)
        groups.set(k, [...(groups.get(k) ?? []), item])
    }
    return [...groups.values()].filter((group) => group.length > 1)
}

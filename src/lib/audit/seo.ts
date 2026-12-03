// The SEO category's rules. Pure, like every module here: a crawl of one page cannot tell a
// deliberate choice from a mistake the way a two-site comparison sometimes can, so every rule this
// module adds is `info`. The comparison tool's own head rules (`src/lib/compare/seo.ts`) are reused
// whole over an array of one page, so `title-missing` and `description-missing` stay the
// comparison's own warnings rather than being re-judged here.

import { seoFindings as compareSeoFindings } from '../compare/seo'
import { pageSlug } from '../compare/names'
import type { Finding, LivePage } from '../types'
import type { AuditFinding } from './types'

/**
 * What the caller already read about the site beyond the one page: whether `robots.txt` and a
 * sitemap answered. Reading either is I/O, so this module never does it itself.
 * @since 0.2.0
 */
export type SeoContext = {
    robotsTxtFound: boolean
    sitemapFound: boolean
}

/**
 * The SEO category's findings for one audited page: the comparison tool's existing head rules, run
 * over an array of one page, plus five rules a single-page audit adds (its heading structure,
 * whether it declares a viewport and Open Graph tags, and whether `robots.txt` and a sitemap exist
 * at all).
 * @since 0.2.0
 */
export function seoFindingsOf(page: LivePage, context: SeoContext): AuditFinding[] {
    return [
        ...compareSeoFindings([page], 'a').map(auditFindingOf),
        ...h1CountFinding(page),
        ...viewportMissingFinding(page),
        ...ogMissingFinding(page),
        ...robotsTxtMissingFinding(context),
        ...sitemapMissingFinding(context),
    ]
}

// Drops `site`, which an audit of one page has no use for: every audit finding is implicitly "the"
// site, never one of a labelled pair.
function auditFindingOf(finding: Finding): AuditFinding {
    return {
        id: finding.id,
        category: 'seo',
        severity: finding.severity,
        title: finding.title,
        detail: finding.detail,
        suggestion: finding.suggestion,
        ...(finding.pageUrl === undefined ? {} : { pageUrl: finding.pageUrl }),
    }
}

type Copy = { title: string; detail: string; suggestion: string }

function perPage(page: LivePage, rule: string, copy: Copy): AuditFinding {
    return {
        id: `seo.${rule}.${pageSlug(page.path)}`,
        category: 'seo',
        severity: 'info',
        pageUrl: page.url,
        ...copy,
    }
}

function siteWide(rule: string, copy: Copy): AuditFinding {
    return { id: `seo.${rule}`, category: 'seo', severity: 'info', ...copy }
}

function h1CountFinding(page: LivePage): AuditFinding[] {
    const h1s = page.body.headings.filter((heading) => heading.level === 1)
    if (h1s.length === 1) return []
    return [
        perPage(page, 'h1-count', {
            title: h1s.length === 0 ? 'Page has no <h1>' : 'Page has more than one <h1>',
            detail:
                h1s.length === 0
                    ? `${page.url} has no <h1>.`
                    : `${page.url} has ${h1s.length} <h1> elements: ${h1s.map((h) => h.text).join(', ')}.`,
            suggestion: 'Give the page exactly one <h1>, naming its own subject.',
        }),
    ]
}

function viewportMissingFinding(page: LivePage): AuditFinding[] {
    if ((page.head.viewport ?? '').trim() !== '') return []
    return [
        perPage(page, 'viewport-missing', {
            title: 'Page declares no viewport',
            detail: `${page.url} has no <meta name="viewport">.`,
            suggestion:
                'Add <meta name="viewport" content="width=device-width, initial-scale=1"> to the head, so the page scales on a phone.',
        }),
    ]
}

function ogMissingFinding(page: LivePage): AuditFinding[] {
    if (Object.keys(page.head.openGraph).length > 0) return []
    return [
        perPage(page, 'og-missing', {
            title: 'Page carries no Open Graph tags',
            detail: `${page.url} has no og:* meta tags, so a shared link shows no preview.`,
            suggestion: 'Add og:title, og:description, and og:image to the head.',
        }),
    ]
}

function robotsTxtMissingFinding(context: SeoContext): AuditFinding[] {
    if (context.robotsTxtFound) return []
    return [
        siteWide('robots-txt-missing', {
            title: 'No robots.txt',
            detail: 'The site answered no robots.txt with a 200.',
            suggestion:
                'Publish a robots.txt, even a permissive one, so a crawler finds a clear answer rather than none.',
        }),
    ]
}

function sitemapMissingFinding(context: SeoContext): AuditFinding[] {
    if (context.sitemapFound) return []
    return [
        siteWide('sitemap-missing', {
            title: 'No sitemap found',
            detail: 'The site answered no wp-sitemap.xml with a 200.',
            suggestion:
                'Publish a sitemap, or install a plugin that does, so search engines find every page.',
        }),
    ]
}

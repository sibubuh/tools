// The assets one page's markup references, read without executing it. Cheerio is re-run here
// rather than reusing `parseLivePage`: that reader strips `script, style, noscript, template`
// before the body is walked, which throws away exactly the elements a delivery check needs to
// read (`<script src>`, inline style blocks, and anything a `<noscript>` fallback carries).

import { type CheerioAPI, load } from 'cheerio'
import type { AssetKind, AssetReference, MarkupFacts } from './types'

/**
 * How many of each asset kind a check requests: render-blocking (stylesheets, scripts) or
 * earliest in document order (images) first.
 * @since 0.2.0
 */
export const ASSET_BUDGET = { stylesheets: 6, scripts: 6, images: 12 } as const

/**
 * The size at which an inline `<head>` script counts as blocking. Below it a block is one of the
 * many small ones WordPress emits, and counting those would report every site.
 * @since 0.2.0
 */
export const HEAVY_INLINE_SCRIPT_BYTES = 2048

const MODERN_IMAGE_TYPE = /^image\/(webp|avif)$/i

/**
 * Reads one page's markup for the subresources it references, without requesting any of them.
 * @since 0.2.0
 */
export function markupFacts(html: string, pageUrl: string): MarkupFacts {
    const base = new URL(pageUrl)
    const $ = load(html)
    const seen = new Set<string>()
    const references: AssetReference[] = []
    let referencedCount = 0
    let headStylesheets = 0
    let blockingHeadScripts = 0
    let heavyInlineHeadScripts = 0
    let imagesTotal = 0
    let imagesLazy = 0
    let imagesWithDimensions = 0
    let imagesWithDataSrc = 0

    const firstTime = (url: string): boolean => {
        if (seen.has(url)) return false
        seen.add(url)
        return true
    }
    const inHead = ($el: ReturnType<CheerioAPI>): boolean => $el.parents('head').length > 0

    $('link[rel~="stylesheet"][href]').each((_, el) => {
        const $el = $(el)
        const url = resolveHttp($el.attr('href'), base)
        if (url === null || !firstTime(url)) return
        const head = inHead($el)
        const applies = mediaApplies($el.attr('media'))
        const blocking = head && applies
        if (head && applies) headStylesheets++
        references.push({
            url,
            kind: 'stylesheet',
            inHead: head,
            blocking,
            lazy: false,
            hasDimensions: false,
            modernSibling: false,
        })
        referencedCount++
    })

    $('script[src]').each((_, el) => {
        const $el = $(el)
        if ($el.attr('nomodule') !== undefined) return
        const url = resolveHttp($el.attr('src'), base)
        if (url === null || !firstTime(url)) return
        const head = inHead($el)
        const isModule = $el.attr('type') === 'module'
        const deferred = $el.attr('async') !== undefined || $el.attr('defer') !== undefined
        const blocking = head && !isModule && !deferred
        if (blocking) blockingHeadScripts++
        references.push({
            url,
            kind: 'script',
            inHead: head,
            blocking,
            lazy: false,
            hasDimensions: false,
            modernSibling: false,
        })
        referencedCount++
    })

    // An inline head script blocks parsing like an external one, and it is never requested, so it
    // is counted here rather than carried as a reference. Small blocks are skipped: WordPress emits
    // many tiny ones and counting those would report every site.
    $('head script:not([src])').each((_, el) => {
        if (($(el).html() ?? '').length >= HEAVY_INLINE_SCRIPT_BYTES) heavyInlineHeadScripts++
    })

    $('img').each((_, el) => {
        const $el = $(el)
        imagesTotal++
        const hasDataSrc =
            $el.attr('data-src') !== undefined || $el.attr('data-srcset') !== undefined
        const hasDimensions = $el.attr('width') !== undefined && $el.attr('height') !== undefined
        const lazy = ($el.attr('loading') ?? '').toLowerCase() === 'lazy' || hasDataSrc
        if (lazy) imagesLazy++
        if (hasDimensions) imagesWithDimensions++
        if (hasDataSrc) imagesWithDataSrc++

        const src = $el.attr('src')
        const srcset = $el.attr('srcset')
        const raw = src && src.trim() !== '' ? src : srcset ? firstCandidate(srcset) : undefined
        if (raw === undefined) return
        const url = resolveHttp(raw, base)
        if (url === null || !firstTime(url)) return
        const picture = $el.closest('picture')
        const modernSibling =
            picture.length > 0 &&
            picture
                .find('source[type]')
                .toArray()
                .some((source) => MODERN_IMAGE_TYPE.test($(source).attr('type') ?? ''))
        references.push({
            url,
            kind: 'image',
            inHead: inHead($el),
            blocking: false,
            lazy,
            hasDimensions,
            modernSibling,
        })
        if (!lazy) referencedCount++
    })

    // Each `<source>` in a `<picture>` is its own candidate resource (the browser picks one; we
    // cannot tell which without rendering, so every declared candidate is measured).
    $('source[srcset]').each((_, el) => {
        const $el = $(el)
        const raw = firstCandidate($el.attr('srcset') ?? '')
        if (raw === '') return
        const url = resolveHttp(raw, base)
        if (url === null || !firstTime(url)) return
        const hasDataSrc =
            $el.attr('data-srcset') !== undefined || $el.attr('data-src') !== undefined
        const lazy = hasDataSrc
        const hasDimensions = $el.attr('width') !== undefined && $el.attr('height') !== undefined
        references.push({
            url,
            kind: 'image',
            inHead: inHead($el),
            blocking: false,
            lazy,
            hasDimensions,
            modernSibling: false,
        })
        if (!lazy) referencedCount++
    })

    $('iframe[src]').each((_, el) => {
        const url = resolveHttp($(el).attr('src'), base)
        if (url !== null && firstTime(url)) referencedCount++
    })
    $('link[rel="preload"][href]').each((_, el) => {
        const url = resolveHttp($(el).attr('href'), base)
        if (url !== null && firstTime(url)) referencedCount++
    })

    return {
        references,
        referencedCount,
        headStylesheets,
        blockingHeadScripts,
        heavyInlineHeadScripts,
        images: {
            total: imagesTotal,
            lazy: imagesLazy,
            withDimensions: imagesWithDimensions,
            withDataSrc: imagesWithDataSrc,
        },
    }
}

/**
 * The references a check requests, within the fixed budget: render-blocking assets first, then
 * document order, stable within each group.
 * @since 0.2.0
 */
export function assetBudget(facts: MarkupFacts): AssetReference[] {
    const byKind = (kind: AssetKind) => facts.references.filter((r) => r.kind === kind)
    return [
        ...budgeted(byKind('stylesheet'), ASSET_BUDGET.stylesheets),
        ...budgeted(byKind('script'), ASSET_BUDGET.scripts),
        ...byKind('image').slice(0, ASSET_BUDGET.images),
    ]
}

function budgeted(list: AssetReference[], limit: number): AssetReference[] {
    const blocking = list.filter((r) => r.blocking)
    const rest = list.filter((r) => !r.blocking)
    return [...blocking, ...rest].slice(0, limit)
}

// A head stylesheet with a `media` that is not `all`, `screen`, or absent (typically `print`, or a
// media query) does not apply to the current render, so it never blocks it.
function mediaApplies(media: string | undefined): boolean {
    if (media === undefined) return true
    const value = media.trim().toLowerCase()
    return value === '' || value === 'all' || value === 'screen'
}

// shortcut: only the first candidate of a srcset is measured, because choosing a candidate needs
// a viewport; upgrade when the tool renders.
function firstCandidate(srcset: string): string {
    const candidate = srcset.split(',')[0] ?? ''
    return candidate.trim().split(/\s+/)[0] ?? ''
}

function resolveHttp(raw: string | undefined, base: URL): string | null {
    if (raw === undefined || raw.trim() === '') return null
    try {
        const url = new URL(raw, base)
        return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
    } catch {
        return null
    }
}

// The delivery rules: each reads plain numbers or small records, never the fetch layer, and never
// emits `critical` — one measurement from one location is not proof of a site-wide problem.

import type { Redirect } from '../types'
import type { AssetKind, PageMeasurement, PerfFinding } from './types'

/**
 * Every number a rule compares against, so the rules, their tests, and the docs page that explains
 * them read the same figures.
 * @since 0.2.0
 */
export const THRESHOLDS = {
    documentTimeSilentMs: 800,
    documentTimeInfoMs: 2000,
    compressionMinBytes: 2048,
    compressionTotalWarningBytes: 100_000,
    cacheMaxAgeSeconds: 86_400,
    pageWeightSilentBytes: 1_000_000,
    pageWeightWarningBytes: 2_500_000,
    heavyImageInfoBytes: 200_000,
    heavyImageWarningBytes: 500_000,
    legacyImageMinBytes: 100_000,
    renderBlockingWarningCount: 3,
    headStylesheetsSilent: 5,
    requestCountSilent: 40,
    requestCountWarning: 80,
    lazyLoadingMinCount: 5,
    imageDimensionsMinMissing: 3,
} as const

/**
 * A text asset the compression rule weighs: the document itself, or a stylesheet or script.
 * @since 0.2.0
 */
export type CompressionCandidate = {
    url: string
    transferBytes: number | null
    encoding: string | null
    isDocument: boolean
}

/**
 * An asset the cache-headers rule weighs.
 * @since 0.2.0
 */
export type CacheCandidate = { url: string; cacheControl: string | null; versionedUrl: boolean }

/**
 * An image the heavy-image rule weighs.
 * @since 0.2.0
 */
export type ImageWeight = { url: string; transferBytes: number }

/**
 * An image the legacy-image-format rule weighs.
 * @since 0.2.0
 */
export type ImageFormat = {
    url: string
    transferBytes: number | null
    contentType: string | null
    modernSibling: boolean
}

/**
 * An asset the broken-asset rule weighs.
 * @since 0.2.0
 */
export type BrokenAssetCandidate = { url: string; status: number | null; failure: string | null }

/**
 * Whether a URL carries a cache-busting marker this tool can recognise: a `?ver=` query, or an
 * eight-or-more character hex path segment. Exported so the measurement layer can set
 * `AssetMeasurement.versionedUrl` with the same rule the cache-headers finding reads.
 *
 * shortcut: a URL counts as versioned when it carries ?ver= or an eight-character hex path
 * segment, which misses other cache-busting schemes; upgrade when a site is reported where it
 * misfires.
 * @since 0.2.0
 */
export function isVersionedUrl(url: string): boolean {
    let target: URL
    try {
        target = new URL(url)
    } catch {
        return false
    }
    if (target.searchParams.has('ver')) return true
    return target.pathname.split('/').some((segment) => /^[0-9a-f]{8,}$/i.test(segment))
}

/**
 * The document's own load time, as the lowest of two warm samples. `hops` names the redirect
 * count so a slow chain is not mistaken for a slow origin.
 * @since 0.2.0
 */
export function documentTimeFinding(
    documentMs: number,
    hops: number,
    finalUrl: string,
): PerfFinding | null {
    if (documentMs <= THRESHOLDS.documentTimeSilentMs) return null
    const severity = documentMs > THRESHOLDS.documentTimeInfoMs ? 'warning' : 'info'
    return {
        id: 'perf.document-time',
        aspect: 'server',
        severity,
        pageUrl: finalUrl,
        title: `The document takes ${documentMs} ms to arrive`,
        detail: `${finalUrl} took ${documentMs} ms for the faster of two warm requests${hops > 0 ? `, after ${hops} redirect(s)` : ''}.`,
        suggestion:
            severity === 'warning'
                ? 'Look at the server or PHP response time directly (a slow plugin, no object cache, an undersized host); a document over 2000 ms loses readers before anything renders.'
                : `Add a page or object cache if the site runs without one; ${documentMs} ms is acceptable but has room to improve.`,
    }
}

/**
 * The redirect chain in front of the document. One hop is silent when it is only an http→https
 * upgrade or a `www.` normalisation; two or more hops is a warning regardless of what each one is.
 * @since 0.2.0
 */
export function redirectChainFinding(redirects: Redirect[], finalUrl: string): PerfFinding | null {
    if (redirects.length === 0) return null
    if (redirects.length === 1) {
        const hop = redirects[0]
        if (hop !== undefined && isExemptHop(hop)) return null
        return {
            id: 'perf.redirect-chain',
            aspect: 'server',
            severity: 'info',
            pageUrl: finalUrl,
            title: 'The page is reached through one redirect',
            detail: `${redirects[0]?.url} redirected to ${redirects[0]?.location} before reaching ${finalUrl}.`,
            suggestion: `Point links and bookmarks straight at ${finalUrl} so a reader skips the redirect.`,
        }
    }
    return {
        id: 'perf.redirect-chain',
        aspect: 'server',
        severity: 'warning',
        pageUrl: finalUrl,
        title: `The page is reached through ${redirects.length} redirects`,
        detail: `${redirects.map((hop) => hop.url).join(' → ')} → ${finalUrl}.`,
        suggestion: `Point links and bookmarks straight at ${finalUrl}, and collapse the chain to at most one hop.`,
    }
}

function isExemptHop(hop: Redirect): boolean {
    let from: URL
    let to: URL
    try {
        from = new URL(hop.url)
        to = new URL(hop.location)
    } catch {
        return false
    }
    const bare = (host: string) => host.replace(/^www\./, '')
    if (bare(from.host) !== bare(to.host)) return false
    const schemeUpgrade = from.protocol === 'http:' && to.protocol === 'https:'
    const wwwChange = from.host !== to.host
    return schemeUpgrade || wwwChange
}

/**
 * Text (the document, a stylesheet, a script) sent with no `content-encoding`, at or over the
 * minimum size a compressor is worth running on. One finding for the whole page, since the fix is
 * one server setting.
 * @since 0.2.0
 */
export function compressionFinding(candidates: CompressionCandidate[]): PerfFinding | null {
    const skipped = candidates.filter((c) => c.transferBytes === null).length
    const uncompressed = candidates.filter(
        (c): c is CompressionCandidate & { transferBytes: number } =>
            c.transferBytes !== null &&
            c.encoding === null &&
            c.transferBytes >= THRESHOLDS.compressionMinBytes,
    )
    if (uncompressed.length === 0) return null
    const total = uncompressed.reduce((sum, c) => sum + c.transferBytes, 0)
    const documentUncompressed = uncompressed.some((c) => c.isDocument)
    const severity =
        documentUncompressed || total >= THRESHOLDS.compressionTotalWarningBytes
            ? 'warning'
            : 'info'
    const { listed, extra } = sample(uncompressed.map((c) => c.url))
    const prefix = skipped > 0 ? 'at least ' : ''
    return {
        id: 'perf.compression',
        aspect: 'delivery',
        severity,
        title: `${uncompressed.length} response(s) are sent with no compression`,
        detail: `${prefix}${formatBytes(total)} sent with no content-encoding: ${listed}${extra}.${skipped > 0 ? ` ${skipped} asset(s) could not be measured and are excluded from this total.` : ''}`,
        suggestion: `Turn on gzip or brotli compression for text responses at the web server or CDN; ${formatBytes(total)} of text is currently sent uncompressed.`,
    }
}

/**
 * Assets whose cache policy would make a browser or CDN refetch them within a day. Bucketed by
 * severity (one finding per bucket, not per asset), because the fix is one server setting.
 * @since 0.2.0
 */
export function cacheHeaderFindings(assets: CacheCandidate[]): PerfFinding[] {
    const uncached = assets.filter((a) => !passesCache(a.cacheControl))
    const warningBucket = uncached.filter((a) => !isNoStore(a.cacheControl) && a.versionedUrl)
    const infoBucket = uncached.filter((a) => isNoStore(a.cacheControl) || !a.versionedUrl)
    const out: PerfFinding[] = []
    if (warningBucket.length > 0) out.push(cacheBucketFinding(warningBucket, 'warning'))
    if (infoBucket.length > 0) out.push(cacheBucketFinding(infoBucket, 'info'))
    return out
}

function cacheBucketFinding(assets: CacheCandidate[], severity: 'warning' | 'info'): PerfFinding {
    const { listed, extra } = sample(assets.map((a) => a.url))
    return {
        id: `perf.cache-headers.${severity}`,
        aspect: 'delivery',
        severity,
        title:
            severity === 'warning'
                ? `${assets.length} versioned asset(s) are not cached for a day`
                : `${assets.length} asset(s) are not cached for a day`,
        detail: `${assets.length} asset(s) send a cache policy under ${THRESHOLDS.cacheMaxAgeSeconds} seconds, or none: ${listed}${extra}.`,
        suggestion:
            severity === 'warning'
                ? 'Send Cache-Control: public, max-age=31536000, immutable for versioned assets; the URL already changes when the content does.'
                : 'Send Cache-Control: public, max-age=604800 (or longer) for static assets that carry no cache-busting version.',
    }
}

function passesCache(cacheControl: string | null): boolean {
    const maxAge = maxAgeOf(cacheControl)
    return maxAge !== null && maxAge >= THRESHOLDS.cacheMaxAgeSeconds
}

function isNoStore(cacheControl: string | null): boolean {
    return cacheControl !== null && /no-store/i.test(cacheControl)
}

function maxAgeOf(cacheControl: string | null): number | null {
    const match = cacheControl?.match(/max-age=(\d+)/i)
    return match?.[1] === undefined ? null : Number(match[1])
}

/**
 * The page's total measured weight (the document plus every measured asset). Always worded "at
 * least": the budget measures at most 24 assets, so the total is a lower bound by construction.
 * @since 0.2.0
 */
export function pageWeightFinding(totalBytes: number, skippedCount: number): PerfFinding | null {
    if (totalBytes <= THRESHOLDS.pageWeightSilentBytes) return null
    const severity = totalBytes > THRESHOLDS.pageWeightWarningBytes ? 'warning' : 'info'
    return {
        id: 'perf.page-weight',
        aspect: 'weight',
        severity,
        title: 'The measured page is heavy to download',
        detail: `At least ${formatBytes(totalBytes)} is sent for the document and its measured assets${skippedCount > 0 ? ` (${skippedCount} asset(s) could not be measured and are excluded)` : ''}.`,
        suggestion: `Bring the page under ${formatBytes(THRESHOLDS.pageWeightSilentBytes)}: compress and resize the largest images first, then remove any stylesheet or script the page does not use.`,
    }
}

/**
 * The heaviest images on the page, capped at the five largest plus a count of the rest, because
 * each one needs its own fix (a resize or a re-encode).
 * @since 0.2.0
 */
export function heavyImageFindings(images: ImageWeight[]): PerfFinding[] {
    const qualifying = images
        .filter((i) => i.transferBytes >= THRESHOLDS.heavyImageInfoBytes)
        .sort((a, b) => b.transferBytes - a.transferBytes)
    const top = qualifying.slice(0, 5)
    const rest = qualifying.length - top.length
    return top.map((image) => {
        const severity =
            image.transferBytes > THRESHOLDS.heavyImageWarningBytes ? 'warning' : 'info'
        return {
            id: `perf.heavy-image.${slugOf(image.url)}`,
            aspect: 'images',
            severity,
            pageUrl: image.url,
            title: `A heavy image: ${formatBytes(image.transferBytes)}`,
            detail: `${image.url} transfers ${formatBytes(image.transferBytes)}.${rest > 0 ? ` ${rest} more image(s) on the page are also over ${formatBytes(THRESHOLDS.heavyImageInfoBytes)}.` : ''}`,
            suggestion: `Resize or re-encode ${image.url} (WebP or AVIF, or smaller dimensions) to bring it under ${formatBytes(THRESHOLDS.heavyImageInfoBytes)}.`,
        }
    })
}

/**
 * JPEG, PNG, or GIF images at or over the minimum size with no modern `<picture>` alternative.
 * Never more than `info`: the format is often a deliberate choice (a logo, a screenshot).
 * @since 0.2.0
 */
export function legacyImageFormatFinding(images: ImageFormat[]): PerfFinding | null {
    const legacy = images.filter(
        (i): i is ImageFormat & { transferBytes: number } =>
            !i.modernSibling &&
            i.contentType !== null &&
            /^image\/(jpeg|png|gif)$/i.test(i.contentType) &&
            i.transferBytes !== null &&
            i.transferBytes >= THRESHOLDS.legacyImageMinBytes,
    )
    if (legacy.length === 0) return null
    const total = legacy.reduce((sum, i) => sum + i.transferBytes, 0)
    const { listed, extra } = sample(legacy.map((i) => i.url))
    return {
        id: 'perf.legacy-image-format',
        aspect: 'images',
        severity: 'info',
        title: `${legacy.length} image(s) have no modern-format alternative`,
        detail: `${formatBytes(total)} across ${legacy.length} JPEG, PNG, or GIF image(s) with no webp or avif <picture> source: ${listed}${extra}.`,
        suggestion: `Offer a webp or avif <source> alongside each one; ${formatBytes(total)} would typically shrink by half or more.`,
    }
}

/**
 * Head scripts that block rendering: an external `<script src>` with no `async`, `defer`, or
 * `module`, plus heavy inline head script blocks. One blocking script is often deliberate and
 * correct (a consent manager, an anti-flicker snippet), so one or two reads `info`, never a
 * warning.
 * @since 0.2.0
 */
export function renderBlockingScriptFinding(
    blockingHeadScripts: number,
    heavyInlineBlocks: number,
): PerfFinding | null {
    const count = blockingHeadScripts + heavyInlineBlocks
    if (count === 0) return null
    const severity = count >= THRESHOLDS.renderBlockingWarningCount ? 'warning' : 'info'
    return {
        id: 'perf.render-blocking-script',
        aspect: 'delivery',
        severity,
        title: `${count} script(s) block rendering in <head>`,
        detail: `${blockingHeadScripts} external <script src> tag(s) in <head> have no async, defer, or module, and ${heavyInlineBlocks} inline head script block(s) are large.`,
        suggestion:
            'Move these scripts to the end of <body>, or add defer (async only when order does not matter).',
    }
}

/**
 * How many `<link rel=stylesheet>` tags apply in `<head>`. Reports the count, never "render-
 * blocking CSS": a head stylesheet is render-blocking by design, not a defect by itself.
 * @since 0.2.0
 */
export function headStylesheetsFinding(headStylesheets: number): PerfFinding | null {
    if (headStylesheets <= THRESHOLDS.headStylesheetsSilent) return null
    return {
        id: 'perf.head-stylesheets',
        aspect: 'delivery',
        severity: 'info',
        title: `${headStylesheets} stylesheets apply in <head>`,
        detail: `${headStylesheets} <link rel=stylesheet> tags apply in <head>, more than the ${THRESHOLDS.headStylesheetsSilent} this check treats as routine.`,
        suggestion:
            'Combine the stylesheets this theme and its plugins load into fewer files, or inline the smallest ones.',
    }
}

/**
 * How many subresources load up front (lazy images excluded).
 * @since 0.2.0
 */
export function requestCountFinding(referencedCount: number): PerfFinding | null {
    if (referencedCount <= THRESHOLDS.requestCountSilent) return null
    const severity = referencedCount > THRESHOLDS.requestCountWarning ? 'warning' : 'info'
    return {
        id: 'perf.request-count',
        aspect: 'weight',
        severity,
        title: `The page references ${referencedCount} up-front requests`,
        detail: `${referencedCount} stylesheets, scripts, non-lazy images, iframes, and preloads load before the page is idle.`,
        suggestion:
            'Combine or remove stylesheets and scripts, and mark offscreen images loading="lazy", to bring this count down.',
    }
}

/**
 * An asset that answered with an error status. 401/403 is `info`: this tool sends no `Referer` and
 * a declared bot user agent, so hotlink protection or a WAF can refuse it on a site that serves
 * browsers perfectly. 405/501 and a `failure` are gaps, not findings: the asset was never properly
 * answered either way.
 * @since 0.2.0
 */
export function brokenAssetFindings(assets: BrokenAssetCandidate[]): PerfFinding[] {
    return assets.flatMap((asset) => {
        if (asset.failure !== null || asset.status === null) return []
        const { status } = asset
        if (status === 405 || status === 501) return []
        const severity: PerfFinding['severity'] | null =
            status === 401 || status === 403
                ? 'info'
                : status === 404 || status === 410 || status >= 500
                  ? 'warning'
                  : null
        if (severity === null) return []
        return [
            {
                id: `perf.broken-asset.${slugOf(asset.url)}`,
                aspect: 'delivery' as const,
                severity,
                pageUrl: asset.url,
                title: `An asset answers ${status}`,
                detail: `${asset.url} answered ${status} when this check requested it.`,
                suggestion:
                    severity === 'warning'
                        ? `Fix or remove the reference to ${asset.url}; it answers ${status} today.`
                        : `Confirm ${asset.url} loads for a real visitor; a bot request alone received ${status}, which can be hotlink or bot protection rather than a missing asset.`,
            },
        ]
    })
}

/**
 * Images after the first three with no lazy-loading signal, as a stand-in for images below the
 * fold that should not block the initial render. Reports but never scores: a page author's choice
 * of which images are "above the fold" is not something a rule can judge without rendering.
 *
 * shortcut: the first three images are exempt from the lazy-loading rule as a stand-in for the
 * fold, which is not rendered; upgrade when the tool renders.
 * @since 0.2.0
 */
export function lazyLoadingFinding(images: { lazy: boolean }[]): PerfFinding | null {
    const afterFirstThree = images.slice(3)
    const notLazy = afterFirstThree.filter((i) => !i.lazy).length
    if (notLazy < THRESHOLDS.lazyLoadingMinCount) return null
    return {
        id: 'perf.lazy-loading',
        aspect: null,
        severity: 'info',
        title: `${notLazy} images past the first three have no lazy loading`,
        detail: `${notLazy} of ${afterFirstThree.length} images after the first three set neither loading="lazy" nor a data-src lazy-load attribute.`,
        suggestion:
            'Add loading="lazy" to images below the first screen; leave the first few images eager.',
    }
}

/**
 * `<img>` tags with neither `width` nor `height`. Reports but never scores: a rule that cannot
 * tell a choice from a defect earns no share of the score.
 * @since 0.2.0
 */
export function imageDimensionsFinding(total: number, withDimensions: number): PerfFinding | null {
    const missing = total - withDimensions
    if (missing < THRESHOLDS.imageDimensionsMinMissing) return null
    return {
        id: 'perf.image-dimensions',
        aspect: null,
        severity: 'info',
        title: `${missing} images have no width and height`,
        detail: `${missing} of ${total} <img> tags set neither width nor height, so the browser cannot reserve their space while they load.`,
        suggestion:
            "Add width and height (or aspect-ratio in CSS) to every <img> tag, matching the image's real proportions, to stop layout shift while images load.",
    }
}

/**
 * Every rule, run over one measured page. Findings are sorted worst-first (warning before info;
 * this tool never emits critical), then by id, so two runs over the same measurement agree.
 * @since 0.2.0
 */
export function perfFindings(m: PageMeasurement): PerfFinding[] {
    const findings: PerfFinding[] = []
    const byKind = (kind: AssetKind) => m.assets.filter((a) => a.kind === kind)
    const textCandidates: CompressionCandidate[] = [
        {
            url: m.document.finalUrl,
            transferBytes: m.document.transferBytes,
            encoding: m.document.encoding,
            isDocument: true,
        },
        ...[...byKind('stylesheet'), ...byKind('script')].map((a) => ({
            url: a.url,
            transferBytes: a.transferBytes,
            encoding: a.encoding,
            isDocument: false,
        })),
    ]

    const doc = documentTimeFinding(
        m.document.documentMs,
        m.document.redirects.length,
        m.document.finalUrl,
    )
    if (doc) findings.push(doc)
    const redirect = redirectChainFinding(m.document.redirects, m.document.finalUrl)
    if (redirect) findings.push(redirect)
    const compression = compressionFinding(textCandidates)
    if (compression) findings.push(compression)
    findings.push(
        ...cacheHeaderFindings(
            m.assets.map((a) => ({
                url: a.url,
                cacheControl: a.cacheControl,
                versionedUrl: a.versionedUrl,
            })),
        ),
    )
    const measuredBytes = [m.document.transferBytes, ...m.assets.map((a) => a.transferBytes)]
    const totalBytes = measuredBytes.reduce((sum: number, b) => sum + (b ?? 0), 0)
    const skippedBytes = measuredBytes.filter((b) => b === null).length
    const weight = pageWeightFinding(totalBytes, skippedBytes)
    if (weight) findings.push(weight)
    findings.push(
        ...heavyImageFindings(
            byKind('image')
                .filter((a) => a.transferBytes !== null)
                .map((a) => ({ url: a.url, transferBytes: a.transferBytes as number })),
        ),
    )
    const legacy = legacyImageFormatFinding(
        byKind('image').map((a) => ({
            url: a.url,
            transferBytes: a.transferBytes,
            contentType: a.contentType,
            modernSibling: a.reference.modernSibling,
        })),
    )
    if (legacy) findings.push(legacy)
    const renderBlocking = renderBlockingScriptFinding(
        m.markup?.blockingHeadScripts ?? 0,
        m.markup?.heavyInlineHeadScripts ?? 0,
    )
    if (renderBlocking) findings.push(renderBlocking)
    const headStylesheets = headStylesheetsFinding(m.markup?.headStylesheets ?? 0)
    if (headStylesheets) findings.push(headStylesheets)
    const requestCount = requestCountFinding(m.markup?.referencedCount ?? 0)
    if (requestCount) findings.push(requestCount)
    findings.push(
        ...brokenAssetFindings(
            m.assets.map((a) => ({ url: a.url, status: a.status, failure: a.failure })),
        ),
    )
    const images = m.markup?.references.filter((r) => r.kind === 'image') ?? []
    const lazy = lazyLoadingFinding(images.map((i) => ({ lazy: i.lazy })))
    if (lazy) findings.push(lazy)
    const dimensions = imageDimensionsFinding(
        m.markup?.images.total ?? 0,
        m.markup?.images.withDimensions ?? 0,
    )
    if (dimensions) findings.push(dimensions)

    const rank = (f: PerfFinding) => (f.severity === 'warning' ? 0 : f.severity === 'info' ? 1 : -1)
    return findings.sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

function sample(urls: string[]): { listed: string; extra: string } {
    const listed = urls.slice(0, 5).join(', ')
    const rest = urls.length - 5
    return { listed, extra: rest > 0 ? `, and ${rest} more` : '' }
}

/**
 * Bytes as a short human string: "512 B", "12 KB", or "1.4 MB". Exported so the report page shows
 * the same figure the findings already quote.
 * @since 0.2.0
 */
export function formatBytes(bytes: number): string {
    if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`
    if (bytes >= 1_000) return `${Math.round(bytes / 1000)} KB`
    return `${bytes} B`
}

function slugOf(url: string): string {
    let path = url
    try {
        path = new URL(url).pathname
    } catch {
        // Keep the raw string; the replace below still produces a usable slug.
    }
    return (
        path
            .replace(/[^a-z0-9]+/gi, '-')
            .replace(/^-|-$/g, '')
            .toLowerCase() || 'asset'
    )
}

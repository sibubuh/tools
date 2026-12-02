// The domain types the speed check speaks. Types only: this file touches no I/O and carries no
// runtime code. `Redirect` and `FailureReason` are the fetch layer's own types, reused rather than
// redeclared.

import type { FailureReason, Redirect } from '../types'

/**
 * The kind of subresource a page references.
 * @since 0.2.0
 */
export type AssetKind = 'stylesheet' | 'script' | 'image'

/**
 * The four aspects a delivery score is broken down into.
 * @since 0.2.0
 */
export type PerfAspect = 'server' | 'weight' | 'delivery' | 'images'

/**
 * The letter grade a delivery score carries.
 * @since 0.2.0
 */
export type PerfGrade = 'A' | 'B' | 'C' | 'D' | 'F'

/**
 * One subresource a page's markup references, with the markup facts a rule needs to judge it.
 * @since 0.2.0
 */
export type AssetReference = {
    url: string
    kind: AssetKind
    inHead: boolean
    // A head stylesheet that applies, or a head script with no async/defer/module.
    blocking: boolean
    // `loading="lazy"`, or a lazy-loading data attribute.
    lazy: boolean
    // Both `width` and `height` are present.
    hasDimensions: boolean
    // Inside a `<picture>` offering a webp or avif `<source type>`.
    modernSibling: boolean
}

/**
 * What a page's markup says about its subresources, before any of them is requested.
 * @since 0.2.0
 */
export type MarkupFacts = {
    references: AssetReference[]
    // Unique http(s) subresources that load up front; a lazy image is excluded.
    referencedCount: number
    // Applying `<link rel=stylesheet>` in `<head>`.
    headStylesheets: number
    blockingHeadScripts: number
    // Inline `<head>` script blocks large enough to delay parsing; the small ones WordPress emits
    // in quantity are not counted.
    heavyInlineHeadScripts: number
    images: { total: number; lazy: number; withDimensions: number; withDataSrc: number }
}

/**
 * One asset requested and measured. `ms` is recorded for diagnostics and is never an input to a
 * rule or a subscore: up to 24 requests contend for 6 fetcher slots, so its wall time is mostly our
 * own queue, not the asset's.
 * @since 0.2.0
 */
export type AssetMeasurement = {
    url: string
    kind: AssetKind
    method: 'GET' | 'HEAD'
    status: number | null
    failure: FailureReason | null
    contentType: string | null
    // The wire size; null when it could not be established.
    transferBytes: number | null
    // GET only.
    decodedBytes: number | null
    encoding: string | null
    cacheControl: string | null
    versionedUrl: boolean
    oversize: boolean
    ms: number
    reference: AssetReference
}

/**
 * The checked page's own document: its timing, its redirects, and its headers.
 * @since 0.2.0
 */
export type DocumentMeasurement = {
    requestedUrl: string
    finalUrl: string
    status: number
    redirects: Redirect[]
    headers: Record<string, string>
    contentType: string | null
    transferBytes: number | null
    decodedBytes: number | null
    encoding: string | null
    coldMs: number
    warmMs: number[]
    documentMs: number
    oversize: boolean
}

/**
 * A URL the check could not measure in full, and why.
 * @since 0.2.0
 */
export type PerfGap = { url: string; message: string }

/**
 * One page, measured: its document, its markup (null when the HTML could not be read), the assets
 * requested within the budget, and the gaps the check met along the way.
 * @since 0.2.0
 */
export type PageMeasurement = {
    requestedUrl: string
    measuredAt: string
    document: DocumentMeasurement
    markup: MarkupFacts | null
    assets: AssetMeasurement[]
    budget: { limit: number; requested: number; skipped: number }
    gaps: PerfGap[]
}

/**
 * One problem a measured page has, with its evidence and its fix. No rule in this tool ever emits
 * `critical`: one measurement from one location is not proof. `aspect` is null for a rule that
 * reports but does not score.
 * @since 0.2.0
 */
export type PerfFinding = {
    id: string
    aspect: PerfAspect | null
    severity: 'critical' | 'warning' | 'info'
    pageUrl?: string
    title: string
    detail: string
    suggestion: string
}

/**
 * One aspect's subscore. `score` is null when the aspect could not be measured, and is then
 * excluded from the total's denominator rather than counted as 0 or 100.
 * @since 0.2.0
 */
export type AspectScore = { aspect: PerfAspect; score: number | null; weight: number; why: string }

/**
 * The delivery score: a total and a grade over the aspects that could be measured, or both null
 * when fewer than two aspects were. `coverage` names, in sentences, what was and was not scored.
 * @since 0.2.0
 */
export type PerfScore = {
    total: number | null
    grade: PerfGrade | null
    aspects: AspectScore[]
    coverage: string[]
}

/**
 * One page's full report: what was measured, what it means, and the score it earns.
 * @since 0.2.0
 */
export type PerfReport = {
    measurement: PageMeasurement
    findings: PerfFinding[]
    score: PerfScore
}

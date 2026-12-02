// The delivery score: four aspects, each a 0-100 subscore or null when it could not be measured,
// combined into one total and a grade. Deterministic: no clock, no randomness, the same
// measurement scores the same twice.

import { THRESHOLDS, brokenAssetFindings } from './rules'
import type { AspectScore, PageMeasurement, PerfGrade, PerfScore } from './types'

/**
 * How much each aspect contributes to the total, before an unmeasured aspect is excluded and the
 * rest re-normalised.
 * @since 0.2.0
 */
export const ASPECT_WEIGHTS = { server: 30, weight: 25, delivery: 25, images: 20 } as const

/**
 * 100 at or on the `good` side of `good`, 0 at or on the `bad` side of `bad`, a straight line
 * between, clamped to 0-100. `good` may be greater than `bad` (an inverted ramp, where a higher
 * value is the better one, such as a request count's floor); the division that builds the ramp
 * carries the sign either way, so no special case is needed for direction. `good === bad` has no
 * line to draw between one point and itself, so it is a single step: at or below the point scores
 * 100, above it scores 0.
 * @since 0.2.0
 */
export function ramp(value: number, good: number, bad: number): number {
    if (good === bad) return value <= good ? 100 : 0
    const t = (value - good) / (bad - good)
    return 100 - Math.min(1, Math.max(0, t)) * 100
}

function hopScore(hops: number): number {
    if (hops <= 0) return 100
    if (hops === 1) return 75
    if (hops === 2) return 40
    return 0
}

/**
 * The server aspect: the document's own response time, weighted far more than its redirect count.
 * @since 0.2.0
 */
export function serverScore(documentMs: number, hops: number): number {
    return 0.8 * ramp(documentMs, 500, 3500) + 0.2 * hopScore(hops)
}

/**
 * The weight aspect: the measured total transfer size, and how many requests load up front.
 * @since 0.2.0
 */
export function weightScore(totalTransferBytes: number, referencedCount: number): number {
    return 0.7 * ramp(totalTransferBytes, 800_000, 4_000_000) + 0.3 * ramp(referencedCount, 30, 100)
}

/**
 * The delivery aspect: compression, caching, render-blocking head scripts, and broken assets. A
 * component with nothing to measure is dropped and the rest re-normalised over their own weights;
 * null when none of the four could be measured at all.
 * @since 0.2.0
 */
export function deliveryScore(m: PageMeasurement): number | null {
    const components: { value: number | null; weight: number }[] = [
        { value: compressionComponent(m), weight: 0.4 },
        { value: cachingComponent(m), weight: 0.3 },
        { value: renderBlockingComponent(m), weight: 0.2 },
        { value: integrityComponent(m), weight: 0.1 },
    ]
    const present = components.filter(
        (c): c is { value: number; weight: number } => c.value !== null,
    )
    if (present.length === 0) return null
    const totalWeight = present.reduce((sum, c) => sum + c.weight, 0)
    return present.reduce((sum, c) => sum + c.value * (c.weight / totalWeight), 0)
}

function compressionComponent(m: PageMeasurement): number | null {
    const candidates = [
        { encoding: m.document.encoding, transferBytes: m.document.transferBytes },
        ...m.assets
            .filter((a) => a.kind === 'stylesheet' || a.kind === 'script')
            .map((a) => ({ encoding: a.encoding, transferBytes: a.transferBytes })),
    ]
    const known = candidates.filter(
        (c): c is { encoding: string | null; transferBytes: number } => c.transferBytes !== null,
    )
    if (known.length === 0) return null
    const uncompressed = known.filter(
        (c) => c.encoding === null && c.transferBytes >= THRESHOLDS.compressionMinBytes,
    )
    const total = uncompressed.reduce((sum, c) => sum + c.transferBytes, 0)
    return ramp(total, 0, THRESHOLDS.compressionTotalWarningBytes)
}

function cachingComponent(m: PageMeasurement): number | null {
    if (m.assets.length === 0) return null
    // Mirrors the cache-headers rule's own pass condition, so the score and the finding agree.
    const uncached = m.assets.filter((a) => {
        const match = a.cacheControl?.match(/max-age=(\d+)/i)
        const maxAge = match?.[1] === undefined ? null : Number(match[1])
        return !(maxAge !== null && maxAge >= THRESHOLDS.cacheMaxAgeSeconds)
    }).length
    // A share, not a count: a count would score a page well for referencing few assets, which the
    // weight aspect already measures, and would punish a well-cached page for being large.
    return (100 * (m.assets.length - uncached)) / m.assets.length
}

function renderBlockingComponent(m: PageMeasurement): number | null {
    if (m.markup === null) return null
    const count = m.markup.blockingHeadScripts + Math.max(0, m.markup.headStylesheets - 2)
    return ramp(count, 0, 6)
}

function integrityComponent(m: PageMeasurement): number | null {
    if (m.assets.length === 0) return null
    const broken = brokenAssetFindings(
        m.assets.map((a) => ({ url: a.url, status: a.status, failure: a.failure })),
    ).length
    // A share, for the same reason caching is one: one dead asset among twenty is a smaller fault
    // than one among three, and this component carries the smallest weight of the four.
    return (100 * (m.assets.length - broken)) / m.assets.length
}

/**
 * The images aspect: total image weight, and how much of it is a legacy format with no modern
 * alternative. Null when the page has no images (a fact) or when every image's size is unknown (a
 * gap); `perfScore`'s coverage line tells the two apart.
 * @since 0.2.0
 */
export function imagesScore(m: PageMeasurement): number | null {
    if ((m.markup?.images.total ?? 0) === 0) return null
    const known = m.assets.filter(
        (a): a is typeof a & { transferBytes: number } =>
            a.kind === 'image' && a.transferBytes !== null,
    )
    if (known.length === 0) return null
    const totalImageBytes = known.reduce((sum, a) => sum + a.transferBytes, 0)
    const legacyBytesOver100KB = known
        .filter(
            (a) =>
                !a.reference.modernSibling &&
                a.contentType !== null &&
                /^image\/(jpeg|png|gif)$/i.test(a.contentType) &&
                a.transferBytes >= THRESHOLDS.legacyImageMinBytes,
        )
        .reduce((sum, a) => sum + a.transferBytes, 0)
    return (
        0.75 * ramp(totalImageBytes, 400_000, 3_000_000) +
        0.25 * ramp(legacyBytesOver100KB, 0, 1_500_000)
    )
}

/**
 * The letter band a rounded total falls into: A 90-100, B 80-89, C 70-79, D 60-69, F 0-59.
 * @since 0.2.0
 */
export function gradeOf(total: number): PerfGrade {
    if (total >= 90) return 'A'
    if (total >= 80) return 'B'
    if (total >= 70) return 'C'
    if (total >= 60) return 'D'
    return 'F'
}

// Weight is usually measurable even from a nearly empty page (a 0-byte, 0-request page is a valid,
// if unlikely, 100), so it is excluded only when there is truly no byte count anywhere to weigh.
function hasAnyByteCount(m: PageMeasurement): boolean {
    return m.document.transferBytes !== null || m.assets.some((a) => a.transferBytes !== null)
}

/**
 * The delivery score: a total and a grade over the aspects that could be measured, deterministic
 * and clock-free. An aspect that could not be measured is excluded from the total's denominator,
 * never counted as 0 or 100; fewer than two measured aspects leaves both `total` and `grade` null.
 * @since 0.2.0
 */
export function perfScore(m: PageMeasurement): PerfScore {
    const server = serverScore(m.document.documentMs, m.document.redirects.length)
    const weightMeasured = hasAnyByteCount(m)
    const weight = weightMeasured
        ? weightScore(
              [m.document.transferBytes, ...m.assets.map((a) => a.transferBytes)].reduce(
                  (sum: number, b) => sum + (b ?? 0),
                  0,
              ),
              m.markup?.referencedCount ?? 0,
          )
        : null
    const delivery = deliveryScore(m)
    const images = imagesScore(m)

    const aspects: AspectScore[] = [
        {
            aspect: 'server',
            score: server,
            weight: ASPECT_WEIGHTS.server,
            why: `Scored from the document's response time (${m.document.documentMs} ms) and its ${m.document.redirects.length} redirect(s).`,
        },
        {
            aspect: 'weight',
            score: weight,
            weight: ASPECT_WEIGHTS.weight,
            why: weightMeasured
                ? `Scored from the measured transfer size and ${m.markup?.referencedCount ?? 0} up-front request(s).`
                : 'Could not measure the page weight: no response carried a byte count.',
        },
        {
            aspect: 'delivery',
            score: delivery,
            weight: ASPECT_WEIGHTS.delivery,
            why:
                delivery === null
                    ? 'Could not measure delivery: the markup could not be read and no asset was requested.'
                    : 'Scored from compression, caching, render-blocking head scripts, and broken assets.',
        },
        {
            aspect: 'images',
            score: images,
            weight: ASPECT_WEIGHTS.images,
            why: imagesWhy(m, images),
        },
    ]

    const coverage = aspects.map((a) => a.why)
    const measured = aspects.filter((a): a is AspectScore & { score: number } => a.score !== null)
    if (measured.length < 2) {
        return { total: null, grade: null, aspects, coverage }
    }
    const totalWeight = measured.reduce((sum, a) => sum + a.weight, 0)
    const weightedSum = measured.reduce((sum, a) => sum + a.score * a.weight, 0)
    const total = Math.round(weightedSum / totalWeight)
    return { total, grade: gradeOf(total), aspects, coverage }
}

function imagesWhy(m: PageMeasurement, images: number | null): string {
    const total = m.markup?.images.total ?? 0
    if (total === 0) return 'No images on this page.'
    if (images === null) {
        const measured = m.assets.filter((a) => a.kind === 'image' && a.transferBytes !== null)
        return `Images could not be measured: ${total - measured.length} of ${total} refused a HEAD request.`
    }
    return `Scored from ${m.assets.filter((a) => a.kind === 'image').length} of ${total} image(s) on the page.`
}

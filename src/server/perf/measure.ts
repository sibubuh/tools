// Measures one page within the request budget: the document's own timing first (three serial
// GETs, nothing else in flight), then its budgeted assets in one batch through the same fetcher
// instance. Never throws: a failure here is a message, the way a page read elsewhere reports one.

import { ASSET_BUDGET, assetBudget, markupFacts } from '../../lib/perf/assets'
// Reused rather than duplicated, so the measurement and the cache-headers finding can never
// disagree about which URL counts as versioned.
import { isVersionedUrl } from '../../lib/perf/rules'
import type {
    AssetMeasurement,
    AssetReference,
    DocumentMeasurement,
    PageMeasurement,
    PerfGap,
} from '../../lib/perf/types'
import type { FetchOutcome, FetchRequest, Fetcher } from '../../lib/types'
import { decodeHtml } from '../sources/html'

/**
 * The outcome of one page measurement: the full page measurement, or a message naming why the
 * document itself could not be read at all. `rawDocument` carries the first document request's own
 * bytes and content type, null when the document was oversize, so a later category can parse the
 * same page (the SEO category does) without a second document request of its own.
 * @since 0.2.0
 */
export type MeasureOutcome =
    | {
          ok: true
          measurement: PageMeasurement
          rawDocument: { bytes: Uint8Array; contentType: string | null } | null
      }
    | { ok: false; message: string }

const BUDGET_LIMIT = ASSET_BUDGET.stylesheets + ASSET_BUDGET.scripts + ASSET_BUDGET.images

type Timed = { outcome: FetchOutcome; ms: number }
type Failure = Extract<FetchOutcome, { kind: 'failure' }>
type Answer = Extract<FetchOutcome, { kind: 'response' }>

/**
 * Measures one page: the document's response time and headers, then the assets its markup
 * references, within the fixed request budget (`ASSET_BUDGET`). Never throws.
 * @since 0.2.0
 */
export async function measurePage(
    fetcher: Fetcher,
    url: string,
    options?: { now?: () => number },
): Promise<MeasureOutcome> {
    const now = options?.now ?? (() => performance.now())

    // The document pass is strictly serial, with nothing else in flight. The validity of
    // `documentMs` depends on it: `MAX_CONCURRENCY` is per-fetcher and the semaphore wait sits
    // inside the timed region (http.ts's `slot(...)` wraps `followChain`), so an asset queued
    // during this pass would measure our own queue, not the document.
    const cold = await time(fetcher, { method: 'GET', url }, now)
    const coldFailure = hardFailureOf(cold.outcome)
    if (coldFailure) return { ok: false, message: `${coldFailure.reason}: ${coldFailure.detail}` }

    const warm1 = await time(fetcher, { method: 'GET', url }, now)
    const warm1Failure = hardFailureOf(warm1.outcome)
    if (warm1Failure)
        return { ok: false, message: `${warm1Failure.reason}: ${warm1Failure.detail}` }

    const warm2 = await time(fetcher, { method: 'GET', url }, now)
    const warm2Failure = hardFailureOf(warm2.outcome)
    if (warm2Failure)
        return { ok: false, message: `${warm2Failure.reason}: ${warm2Failure.detail}` }

    // min rather than mean: http.ts retries once on a network error and FetchOutcome carries no
    // attempt count, so a blip silently doubles a sample and the lower of two discards it.
    const warmMs = [warm1.ms, warm2.ms]
    const documentMs = Math.min(...warmMs)
    const oversize = cold.outcome.kind === 'failure'
    const document = documentFacts(url, cold.outcome, cold.ms, warmMs, documentMs, oversize)

    if (oversize) {
        return {
            ok: true,
            measurement: {
                requestedUrl: url,
                measuredAt: new Date().toISOString(),
                document,
                markup: null,
                assets: [],
                budget: { limit: BUDGET_LIMIT, requested: 0, skipped: 0 },
                gaps: [
                    {
                        url: document.finalUrl,
                        message:
                            'the HTML was over 2 MiB and could not be read, so no asset could be found in it',
                    },
                ],
            },
            rawDocument: null,
        }
    }

    const documentBytes = (cold.outcome as Answer).bytes
    const html = decodeHtml(documentBytes, document.contentType, document.finalUrl).text
    const markup = markupFacts(html, document.finalUrl)
    const budgeted = assetBudget(markup)
    const measured = await Promise.all(
        budgeted.map((reference) => measureAsset(fetcher, reference, now)),
    )

    return {
        ok: true,
        measurement: {
            requestedUrl: url,
            measuredAt: new Date().toISOString(),
            document,
            markup,
            assets: measured.map((m) => m.measurement),
            budget: {
                limit: BUDGET_LIMIT,
                requested: budgeted.length,
                skipped: markup.references.length - budgeted.length,
            },
            gaps: measured.flatMap((m) => (m.gap ? [m.gap] : [])),
        },
        rawDocument: { bytes: documentBytes, contentType: document.contentType },
    }
}

// The failure that stops the whole measurement, or null when the outcome is usable: a response, or
// a `too-large` failure, which the caller reads as an oversize document rather than a dead one.
function hardFailureOf(outcome: FetchOutcome): Failure | null {
    if (outcome.kind !== 'failure' || outcome.reason === 'too-large') return null
    return outcome
}

// Calls `now()` immediately before and immediately after the request, so a test can assert it was
// read exactly twice per request.
async function time(fetcher: Fetcher, request: FetchRequest, now: () => number): Promise<Timed> {
    const start = now()
    const outcome = await fetcher.send(request)
    return { outcome, ms: now() - start }
}

function documentFacts(
    requestedUrl: string,
    outcome: FetchOutcome,
    coldMs: number,
    warmMs: number[],
    documentMs: number,
    oversize: boolean,
): DocumentMeasurement {
    if (oversize) {
        const failure = outcome as Failure
        return {
            requestedUrl,
            finalUrl: failure.url,
            // attemptOnce discards the response's status and headers once the body crosses the
            // cap, so there is nothing truthful to report for them here; 0 stands for "unknown",
            // not a real status line.
            status: 0,
            redirects: failure.redirects,
            headers: {},
            contentType: null,
            transferBytes: null,
            decodedBytes: null,
            encoding: null,
            coldMs,
            warmMs,
            documentMs,
            oversize: true,
        }
    }
    const answer = outcome as Answer
    const offSite = isOffSiteStub(answer)
    const encoding = answer.headers['content-encoding'] ?? null
    const decodedBytes = offSite ? null : answer.bytes.byteLength
    return {
        requestedUrl,
        finalUrl: answer.url,
        status: answer.status,
        redirects: answer.redirects,
        headers: answer.headers,
        contentType: offSite ? null : answer.contentType,
        transferBytes: transferBytesOf(answer.headers, encoding, decodedBytes),
        decodedBytes,
        encoding,
        coldMs,
        warmMs,
        documentMs,
        oversize: false,
    }
}

async function measureAsset(
    fetcher: Fetcher,
    reference: AssetReference,
    now: () => number,
): Promise<{ measurement: AssetMeasurement; gap: PerfGap | null }> {
    // Images are measured with HEAD and never retried with GET: twelve images at up to 2 MiB each
    // is 24 MB, a load test rather than a survey.
    const method: 'GET' | 'HEAD' = reference.kind === 'image' ? 'HEAD' : 'GET'
    const { outcome, ms } = await time(fetcher, { method, url: reference.url }, now)
    const versionedUrl = isVersionedUrl(reference.url)

    if (outcome.kind === 'failure') {
        return {
            measurement: {
                url: reference.url,
                kind: reference.kind,
                method,
                status: null,
                failure: outcome.reason,
                contentType: null,
                transferBytes: null,
                decodedBytes: null,
                encoding: null,
                cacheControl: null,
                versionedUrl,
                oversize: outcome.reason === 'too-large',
                ms,
                reference,
            },
            gap: { url: reference.url, message: `${outcome.reason}: ${outcome.detail}` },
        }
    }

    const offSite = isOffSiteStub(outcome)
    const encoding = outcome.headers['content-encoding'] ?? null
    const decodedBytes = offSite ? null : method === 'GET' ? outcome.bytes.byteLength : null
    const transferBytes = transferBytesOf(outcome.headers, encoding, decodedBytes)
    const measurement: AssetMeasurement = {
        url: reference.url,
        kind: reference.kind,
        method,
        status: outcome.status,
        failure: null,
        contentType: offSite ? null : outcome.contentType,
        transferBytes,
        decodedBytes,
        encoding,
        cacheControl: outcome.headers['cache-control'] ?? null,
        versionedUrl,
        oversize: false,
        ms,
        reference,
    }
    const gap = offSite
        ? {
              url: reference.url,
              message: `redirected off the scanned site (ended at ${outcome.status})`,
          }
        : outcome.status === 405 || outcome.status === 501
          ? {
                url: reference.url,
                message: `answered ${outcome.status} to a ${method} request, so its size could not be measured`,
            }
          : transferBytes === null
            ? {
                  url: reference.url,
                  message: 'sent no content-length, so its size could not be measured',
              }
            : null
    return { measurement, gap }
}

// A hop that left the scanned site: a 3xx status with empty bytes and a null content type
// (http.ts's own stop-here stub for a redirect it did not follow). Caught on the status, or it
// silently reads as a zero-byte asset.
function isOffSiteStub(answer: Answer): boolean {
    return (
        answer.status >= 300 &&
        answer.status < 400 &&
        answer.contentType === null &&
        answer.bytes.byteLength === 0
    )
}

function transferBytesOf(
    headers: Record<string, string>,
    encoding: string | null,
    decodedBytes: number | null,
): number | null {
    const raw = headers['content-length']
    const contentLength = raw !== undefined && Number.isFinite(Number(raw)) ? Number(raw) : null
    // content-length is the wire size, not the decoded size (verified empirically: a 50,000-byte
    // gzip body reported content-length: 83 with bytes.byteLength 50000), so it wins whenever it
    // is present. When it is absent and the body is compressed, the decoded size is not a safe
    // stand-in, so the asset is excluded from every sum rather than counted as its decoded size.
    return contentLength ?? (encoding === null ? decodedBytes : null)
}

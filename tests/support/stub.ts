// A Fetcher that answers from a table of canned responses, keyed by the full request URL. It
// records every request, so a test can assert what was never asked for. No network.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type {
    FailureReason,
    FetchOutcome,
    FetchRequest,
    Fetcher,
    Redirect,
} from '../../src/lib/types'

export type Canned = {
    status?: number
    body?: Uint8Array | string
    contentType?: string | null
    headers?: Record<string, string>
    // A redirect chain the answer followed, and the URL the chain ended on (default: the request).
    redirects?: Redirect[]
    finalUrl?: string
    // A per-URL failure, for a test that needs one route to fail and the rest to answer normally.
    failure?: FailureReason
}

export type StubFetcher = Fetcher & { requests: string[]; sent: FetchRequest[] }

const FIXTURES = fileURLToPath(new URL('../fixtures/', import.meta.url))

/**
 * A fixture file's bytes, read from tests/fixtures/.
 * @since 0.1.0
 */
export function fixture(path: string): Uint8Array {
    return new Uint8Array(readFileSync(`${FIXTURES}${path}`))
}

/**
 * A fetcher with the given routes. A URL with no route answers 404.
 * @since 0.1.0
 */
export function stubFetcher(routes: Record<string, Canned>): StubFetcher {
    const requests: string[] = []
    const sent: FetchRequest[] = []
    return {
        requests,
        sent,
        async send(request): Promise<FetchOutcome> {
            const { url } = request
            requests.push(url)
            sent.push(request)
            const route = routes[url]
            if (route?.failure !== undefined) {
                return {
                    kind: 'failure',
                    url,
                    reason: route.failure,
                    detail: 'stubbed',
                    redirects: [],
                }
            }
            const body = route?.body ?? ''
            return {
                kind: 'response',
                url: route?.finalUrl ?? url,
                status: route ? (route.status ?? 200) : 404,
                // `??` would read an explicit `contentType: null` as "not given" and fall back to
                // the default; `Object.hasOwn` lets a route state a real null, for the off-site
                // redirect stub a scanned site's own answer can produce.
                contentType: route
                    ? Object.hasOwn(route, 'contentType')
                        ? (route.contentType ?? null)
                        : 'text/html; charset=utf-8'
                    : null,
                headers: route?.headers ?? {},
                bytes: typeof body === 'string' ? new TextEncoder().encode(body) : body,
                redirects: route?.redirects ?? [],
            }
        },
    }
}

/**
 * A fetcher whose every request fails with the given reason.
 * @since 0.1.0
 */
export function failingFetcher(reason: 'timeout' | 'network'): StubFetcher {
    const requests: string[] = []
    const sent: FetchRequest[] = []
    return {
        requests,
        sent,
        async send(request): Promise<FetchOutcome> {
            requests.push(request.url)
            sent.push(request)
            return { kind: 'failure', url: request.url, reason, detail: 'stubbed', redirects: [] }
        },
    }
}

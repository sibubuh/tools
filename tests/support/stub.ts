// A Fetcher that answers from a table of canned responses, keyed by the full request URL. It
// records every request, so a test can assert what was never asked for. No network.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Fetcher, FetchOutcome, Redirect } from '../../src/lib/types'

export type Canned = {
    status?: number
    body?: Uint8Array | string
    contentType?: string | null
    headers?: Record<string, string>
    // A redirect chain the answer followed, and the URL the chain ended on (default: the request).
    redirects?: Redirect[]
    finalUrl?: string
}

export type StubFetcher = Fetcher & { requests: string[] }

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
    return {
        requests,
        async send({ url }): Promise<FetchOutcome> {
            requests.push(url)
            const route = routes[url]
            const body = route?.body ?? ''
            return {
                kind: 'response',
                url: route?.finalUrl ?? url,
                status: route ? (route.status ?? 200) : 404,
                contentType: route ? (route.contentType ?? 'text/html; charset=utf-8') : null,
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
    return {
        requests,
        async send({ url }): Promise<FetchOutcome> {
            requests.push(url)
            return { kind: 'failure', url, reason, detail: 'stubbed', redirects: [] }
        },
    }
}

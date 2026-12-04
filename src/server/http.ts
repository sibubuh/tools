// The only module that requests a scanned site. Every rule of the network boundary is enforced
// here as a refusal in code, not a convention; tests/http.test.ts covers each one.

import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import type { FailureReason, FetchOutcome, FetchRequest, Fetcher, Redirect } from '../lib/types'

// Declared identity: names the tool and a URL a site owner can follow.
export const USER_AGENT = 'sibubuh-tools (+https://github.com/sibubuh/tools)'

export const REQUEST_TIMEOUT_MS = 10_000
export const MAX_CONCURRENCY = 6
export const MAX_REDIRECTS = 5
// 2 MiB: a WordPress page's HTML is commonly 100-500 KB, and the largest sitemap WordPress core
// emits is a few hundred KB. Read as a stream with a running count, because a server can lie
// about content-length.
export const MAX_BODY_BYTES = 2 * 1024 * 1024

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

type Attempt =
    | {
          kind: 'response'
          status: number
          contentType: string | null
          headers: Record<string, string>
          bytes: Uint8Array
      }
    | {
          kind: 'redirect'
          status: number
          location: string | null
          headers: Record<string, string>
      }
    | { kind: 'failure'; reason: FailureReason; detail: string }

/**
 * Creates the one fetcher a scan holds. Its concurrency slots are shared across both sites.
 * `SIBUBUH_ALLOW_PRIVATE_HOSTS=1` lifts the address refusal for the initial target only; a
 * redirect to a private address is refused either way: the flag describes where the owner points the
 * tool, not where a scanned site can send it. `timeoutMs` exists
 * so a test can assert a timeout in milliseconds; a scan takes the default.
 * @since 0.1.0
 */
export function createFetcher(options: { timeoutMs?: number } = {}): Fetcher {
    const allowPrivateInitial = process.env.SIBUBUH_ALLOW_PRIVATE_HOSTS === '1'
    const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS
    const slot = semaphore(MAX_CONCURRENCY)
    return {
        async send(request: FetchRequest): Promise<FetchOutcome> {
            if (request.method !== 'GET' && request.method !== 'HEAD') {
                throw new Error(`refused method ${request.method}: only GET and HEAD are sent`)
            }
            const method = request.method
            return slot(() =>
                followChain(
                    method,
                    request.url,
                    request.accept,
                    allowPrivateInitial,
                    timeoutMs,
                    request.followOffSiteRedirects ?? false,
                ),
            )
        },
    }
}

/**
 * True for an address the fetch layer refuses by default: loopback, private, link-local, and
 * "this network". An address it cannot parse is refused, so a parser gap fails closed.
 * @since 0.1.0
 */
export function isForbiddenAddress(address: string): boolean {
    if (isIP(address) === 4) return isForbiddenV4(address.split('.').map(Number))
    if (isIP(address) !== 6) return true
    const h = hextets(address)
    if (!h) return true
    const g = (i: number) => h[i] ?? 0
    const embedded = [0, 1, 2, 3, 4].every((i) => g(i) === 0) && (g(5) === 0xffff || g(5) === 0)
    if (embedded) return isForbiddenV4([g(6) >> 8, g(6) & 0xff, g(7) >> 8, g(7) & 0xff])
    if (h.every((n) => n === 0)) return true // ::, unspecified
    if (h.slice(0, 7).every((n) => n === 0) && g(7) === 1) return true // ::1, loopback
    if ((g(0) & 0xfe00) === 0xfc00) return true // fc00::/7, unique local
    return (g(0) & 0xffc0) === 0xfe80 // fe80::/10, link-local
}

function isForbiddenV4(octets: number[]): boolean {
    if (octets.length !== 4) return true
    const [a = -1, b = -1] = octets
    if (a === 0 || a === 10 || a === 127) return true // this network, private, loopback
    if (a === 169 && b === 254) return true // link-local, including cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true
    return a === 192 && b === 168
}

// Expands an IPv6 literal into eight 16-bit groups, or null when it does not parse.
function hextets(literal: string): number[] | null {
    let address = literal
    if (literal.includes('.')) {
        // A dotted IPv4 tail (::ffff:1.2.3.4) becomes two groups; parseInt would stop at the first dot.
        const cut = literal.lastIndexOf(':')
        const [a = 0, b = 0, c = 0, d = 0] = literal
            .slice(cut + 1)
            .split('.')
            .map(Number)
        address = `${literal.slice(0, cut + 1)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`
    }
    const halves = address.split('::')
    if (halves.length > 2) return null
    const head = halves[0] ? halves[0].split(':') : []
    const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : []
    const fill = halves.length === 2 ? 8 - head.length - tail.length : 0
    if (fill < 0) return null
    const groups = [...head, ...new Array<string>(fill).fill('0'), ...tail].map((g) =>
        Number.parseInt(g, 16),
    )
    return groups.length === 8 && groups.every(Number.isInteger) ? groups : null
}

// One chain: the first request, then each redirect hop, stopped by the caps and the origin rule.
async function followChain(
    method: string,
    startUrl: string,
    accept: string | undefined,
    allowPrivateInitial: boolean,
    timeoutMs: number,
    followOffSite: boolean,
): Promise<FetchOutcome> {
    let start: URL
    try {
        start = new URL(startUrl)
    } catch {
        return {
            kind: 'failure',
            url: startUrl,
            reason: 'invalid-url',
            detail: 'not an absolute URL',
            redirects: [],
        }
    }

    const redirects: Redirect[] = []
    let current = start
    for (;;) {
        const allowPrivate = redirects.length === 0 && allowPrivateInitial
        const attempt = await attemptWithRetry(method, current, accept, allowPrivate, timeoutMs)

        if (attempt.kind === 'failure') {
            return {
                kind: 'failure',
                url: current.href,
                reason: attempt.reason,
                detail: attempt.detail,
                redirects,
            }
        }
        if (attempt.kind === 'response') {
            return {
                kind: 'response',
                url: current.href,
                status: attempt.status,
                contentType: attempt.contentType,
                headers: attempt.headers,
                bytes: attempt.bytes,
                redirects,
            }
        }

        let next: URL
        try {
            if (attempt.location === null) throw new TypeError('no location')
            next = new URL(attempt.location, current)
        } catch {
            return {
                kind: 'failure',
                url: current.href,
                reason: 'bad-redirect',
                detail: 'redirect has no usable Location',
                redirects,
            }
        }
        redirects.push({ url: current.href, status: attempt.status, location: next.href })

        if (redirects.length > MAX_REDIRECTS) {
            return {
                kind: 'failure',
                url: current.href,
                reason: 'redirect-limit',
                detail: `more than ${MAX_REDIRECTS} redirects`,
                redirects,
            }
        }
        // A hop off the scanned site is recorded and not followed, unless the request opted in
        // (`followOffSiteRedirects`).
        if (!sameSite(start, next)) {
            if (!followOffSite) {
                return {
                    kind: 'response',
                    url: current.href,
                    status: attempt.status,
                    contentType: null,
                    headers: attempt.headers,
                    bytes: new Uint8Array(),
                    redirects,
                }
            }
            // Opting in to an off-site hop still refuses a downgrade to plaintext: the name being
            // looked up must never cross the network in the clear just because the target chose to
            // redirect it there. `checkTarget` still runs on this hop next loop, same as any other.
            if (current.protocol === 'https:' && next.protocol === 'http:') {
                return {
                    kind: 'failure',
                    url: current.href,
                    reason: 'refused',
                    detail: 'an off-site redirect from https to http is refused',
                    redirects,
                }
            }
        }
        current = next
    }
}

// The scanned site: the same port; the same host, or one `www.` apart (the normal WordPress
// setup); and the same scheme or an upgrade from http to https. A downgrade to http, or any other
// host, leaves the site. Registrable-domain matching is not done: it needs a public suffix list, a
// dependency and a data file to keep current, for a case nobody has reported.
export function sameSite(a: URL, b: URL): boolean {
    if (a.port !== b.port) return false
    const sameHost =
        a.hostname === b.hostname ||
        a.hostname === `www.${b.hostname}` ||
        b.hostname === `www.${a.hostname}`
    if (!sameHost) return false
    return a.protocol === b.protocol || (a.protocol === 'http:' && b.protocol === 'https:')
}

// One retry, and only on a network error. A timeout is not retried: it already cost the timeout.
async function attemptWithRetry(
    method: string,
    url: URL,
    accept: string | undefined,
    allowPrivate: boolean,
    timeoutMs: number,
): Promise<Attempt> {
    const first = await attemptOnce(method, url, accept, allowPrivate, timeoutMs)
    if (first.kind === 'failure' && first.reason === 'network') {
        return attemptOnce(method, url, accept, allowPrivate, timeoutMs)
    }
    return first
}

async function attemptOnce(
    method: string,
    url: URL,
    accept: string | undefined,
    allowPrivate: boolean,
    timeoutMs: number,
): Promise<Attempt> {
    const signal = AbortSignal.timeout(timeoutMs)
    try {
        const refusal = await checkTarget(url, allowPrivate, signal)
        if (refusal !== null) return { kind: 'failure', reason: 'refused', detail: refusal }

        const response = await fetch(url, {
            method,
            redirect: 'manual',
            // Node's fetch sends `gzip, deflate` by default and omits `br`; set it explicitly so a
            // brotli-only origin is read as compressed, not silently passed through as if it had no
            // compression configured at all.
            headers: {
                'user-agent': USER_AGENT,
                'accept-encoding': 'gzip, deflate, br',
                ...(accept === undefined ? {} : { accept }),
            },
            signal,
        })
        const headers = Object.fromEntries(response.headers)
        if (REDIRECT_STATUSES.has(response.status)) {
            await response.body?.cancel()
            return {
                kind: 'redirect',
                status: response.status,
                location: response.headers.get('location'),
                headers,
            }
        }

        const bytes = method === 'GET' ? await readCapped(response.body) : new Uint8Array()
        if (bytes === null) {
            return {
                kind: 'failure',
                reason: 'too-large',
                detail: `body over ${MAX_BODY_BYTES} bytes`,
            }
        }
        return {
            kind: 'response',
            status: response.status,
            contentType: response.headers.get('content-type'),
            headers,
            bytes,
        }
    } catch (error) {
        if (signal.aborted)
            return {
                kind: 'failure',
                reason: 'timeout',
                detail: `no answer in ${timeoutMs} ms`,
            }
        return {
            kind: 'failure',
            reason: 'network',
            detail: error instanceof Error ? error.message : String(error),
        }
    }
}

// Returns the reason a target is refused, or null when it may be requested.
async function checkTarget(
    url: URL,
    allowPrivate: boolean,
    signal: AbortSignal,
): Promise<string | null> {
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return `scheme ${url.protocol} is refused; only http and https`
    }
    if (url.username !== '' || url.password !== '') {
        return 'credentials in the URL are refused'
    }
    if (allowPrivate) return null

    const host = url.hostname.replace(/^\[(.*)\]$/, '$1')
    if (host === 'localhost' || host.endsWith('.localhost')) {
        return `${host} is a loopback name`
    }
    // The address check runs on what the name resolves to, not only on a literal: a public name
    // can point at a private address.
    // shortcut: fetch resolves the name again after this check, so a DNS answer that changes in
    // between (rebinding) is not caught; upgrade by pinning the connection to the checked address once
    // the tool is a public deployment with a form strangers can submit.
    const addresses = isIP(host)
        ? [host]
        : (await resolveWithin(host, signal)).map((a) => a.address)
    const blocked = addresses.find(isForbiddenAddress)
    return blocked === undefined
        ? null
        : `${host} resolves to ${blocked}, a private or loopback address`
}

// Resolves a name within the request's timeout: the resolver takes no abort signal of its own.
function resolveWithin(host: string, signal: AbortSignal) {
    return new Promise<{ address: string }[]>((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
        lookup(host, { all: true, verbatim: true }).then(resolve, reject)
    })
}

// Reads the body as a stream with a running count and cancels past the cap. Returns null when over.
async function readCapped(body: ReadableStream<Uint8Array> | null): Promise<Uint8Array | null> {
    if (body === null) return new Uint8Array()
    const reader = body.getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        total += value.byteLength
        if (total > MAX_BODY_BYTES) {
            await reader.cancel()
            return null
        }
        chunks.push(value)
    }
    const out = new Uint8Array(total)
    let offset = 0
    for (const chunk of chunks) {
        out.set(chunk, offset)
        offset += chunk.byteLength
    }
    return out
}

// Admits at most `limit` tasks at once. A finished task hands its slot to the next waiter.
function semaphore(limit: number) {
    let active = 0
    const waiting: Array<() => void> = []
    return async function run<T>(task: () => Promise<T>): Promise<T> {
        if (active < limit) active++
        else await new Promise<void>((resolve) => waiting.push(resolve))
        try {
            return await task()
        } finally {
            const next = waiting.shift()
            if (next) next()
            else active--
        }
    }
}

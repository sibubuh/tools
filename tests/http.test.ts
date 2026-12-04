import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// DNS and the global fetch are stubbed: no test reaches the network. Literal IPs in the
// documentation range (192.0.2.0/24) need no lookup; a name is resolved by the mock below.
const lookup = vi.hoisted(() => vi.fn())
vi.mock('node:dns/promises', () => ({ lookup }))

import {
    createFetcher,
    isForbiddenAddress,
    MAX_BODY_BYTES,
    MAX_CONCURRENCY,
    MAX_REDIRECTS,
} from '../src/server/http'

const fetchMock = vi.fn<typeof fetch>()

const page = (body = 'ok', status = 200) =>
    new Response(body, { status, headers: { 'content-type': 'text/html' } })
const redirect = (location: string, status = 302) =>
    new Response(null, { status, headers: { location } })

beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    fetchMock.mockReset()
    lookup.mockReset()
})

describe('method refusal', () => {
    it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
        'throws on %s before any request',
        async (method) => {
            const fetcher = createFetcher()
            await expect(fetcher.send({ method, url: 'http://192.0.2.10/form' })).rejects.toThrow(
                /only GET and HEAD/,
            )
            expect(fetchMock).not.toHaveBeenCalled()
            expect(lookup).not.toHaveBeenCalled()
        },
    )

    it('sends HEAD and returns no body', async () => {
        fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }))
        const outcome = await createFetcher().send({ method: 'HEAD', url: 'http://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'response', status: 200 })
        expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ method: 'HEAD', redirect: 'manual' })
    })

    it('declares the user agent on every request', async () => {
        fetchMock.mockResolvedValueOnce(page())
        await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        // Only the user agent is pinned here: a header the rules add later (an `accept`, say)
        // must not fail this test, which exists to pin the identity string, not the whole set.
        expect(fetchMock.mock.calls[0]?.[1]?.headers).toMatchObject({
            'user-agent': 'sibubuh-tools (+https://github.com/sibubuh/tools)',
        })
    })
})

describe('concurrency', () => {
    it('never runs more than the cap with 20 URLs queued', async () => {
        let inflight = 0
        let peak = 0
        fetchMock.mockImplementation(async () => {
            inflight++
            peak = Math.max(peak, inflight)
            await new Promise((resolve) => setTimeout(resolve, 5))
            inflight--
            return page()
        })
        const fetcher = createFetcher()
        const outcomes = await Promise.all(
            Array.from({ length: 20 }, (_, i) =>
                fetcher.send({ method: 'GET', url: `http://192.0.2.${10 + i}/` }),
            ),
        )
        expect(peak).toBeGreaterThan(1)
        expect(peak).toBeLessThanOrEqual(MAX_CONCURRENCY)
        expect(outcomes.every((o) => o.kind === 'response')).toBe(true)
        expect(fetchMock).toHaveBeenCalledTimes(20)
    })
})

describe('body cap', () => {
    it('stops reading once the running count passes the cap', async () => {
        const chunk = new Uint8Array(1024 * 1024)
        let pulled = 0
        const body = new ReadableStream<Uint8Array>({
            pull(controller) {
                pulled++
                if (pulled > 10) return controller.close()
                controller.enqueue(chunk)
            },
        })
        fetchMock.mockResolvedValueOnce(new Response(body, { status: 200 }))
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'too-large' })
        // 10 MiB offered; a generous bound proves the cap holds — the reader reads enough chunks to
        // cross it, but gives up well short of the whole body — without pinning the exact number of
        // chunks the reader happens to pull ahead of what it has counted.
        expect(pulled).toBeGreaterThanOrEqual(Math.ceil(MAX_BODY_BYTES / chunk.byteLength))
        expect(pulled).toBeLessThan(10)
    })

    it('does not trust a content-length that understates the body', async () => {
        const big = new Uint8Array(MAX_BODY_BYTES + 1)
        fetchMock.mockResolvedValueOnce(
            new Response(big, { status: 200, headers: { 'content-length': '10' } }),
        )
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'too-large' })
    })
})

describe('redirect hops', () => {
    it('records three hops and returns the final response', async () => {
        fetchMock
            .mockResolvedValueOnce(redirect('/b'))
            .mockResolvedValueOnce(redirect('/c'))
            .mockResolvedValueOnce(redirect('/d', 301))
            .mockResolvedValueOnce(page())
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/a' })
        expect(outcome).toMatchObject({ kind: 'response', status: 200, url: 'http://192.0.2.10/d' })
        expect(outcome.redirects.map((r) => r.location)).toEqual([
            'http://192.0.2.10/b',
            'http://192.0.2.10/c',
            'http://192.0.2.10/d',
        ])
    })

    it('follows the fifth hop and refuses the sixth', async () => {
        for (let i = 1; i <= MAX_REDIRECTS; i++) fetchMock.mockResolvedValueOnce(redirect(`/h${i}`))
        fetchMock.mockResolvedValueOnce(page())
        const followed = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(followed).toMatchObject({ kind: 'response', status: 200 })

        fetchMock.mockReset()
        for (let i = 1; i <= MAX_REDIRECTS + 1; i++)
            fetchMock.mockResolvedValueOnce(redirect(`/h${i}`))
        const refused = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(refused).toMatchObject({ kind: 'failure', reason: 'redirect-limit' })
        expect(refused.redirects).toHaveLength(MAX_REDIRECTS + 1)
        expect(fetchMock).toHaveBeenCalledTimes(MAX_REDIRECTS + 1)
    })

    it('records and does not follow a hop off the scanned site', async () => {
        fetchMock.mockResolvedValueOnce(redirect('http://192.0.2.11/'))
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'response', status: 302, bytes: new Uint8Array() })
        expect(outcome.redirects).toEqual([
            { url: 'http://192.0.2.10/', status: 302, location: 'http://192.0.2.11/' },
        ])
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('records and does not follow a redirect to another port', async () => {
        fetchMock.mockResolvedValueOnce(redirect('http://192.0.2.10:8080/'))
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'response', status: 302, bytes: new Uint8Array() })
        expect(outcome.redirects).toEqual([
            { url: 'http://192.0.2.10/', status: 302, location: 'http://192.0.2.10:8080/' },
        ])
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('records and does not follow a downgrade from https to http', async () => {
        fetchMock.mockResolvedValueOnce(redirect('http://192.0.2.10/', 301))
        const outcome = await createFetcher().send({ method: 'GET', url: 'https://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'response', status: 301, bytes: new Uint8Array() })
        expect(outcome.redirects).toEqual([
            { url: 'https://192.0.2.10/', status: 301, location: 'http://192.0.2.10/' },
        ])
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('follows an http to https upgrade on the same host', async () => {
        fetchMock
            .mockResolvedValueOnce(redirect('https://192.0.2.10/'))
            .mockResolvedValueOnce(page())
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'response', status: 200, url: 'https://192.0.2.10/' })
    })

    describe('www is the same site', () => {
        beforeEach(() => {
            lookup.mockResolvedValue([{ address: '203.0.113.10', family: 4 }])
        })

        it('follows a bare host redirecting to www', async () => {
            fetchMock
                .mockResolvedValueOnce(redirect('https://www.hogwarts.test/'))
                .mockResolvedValueOnce(page())
            const outcome = await createFetcher().send({
                method: 'GET',
                url: 'https://hogwarts.test/',
            })
            expect(outcome).toMatchObject({
                kind: 'response',
                status: 200,
                url: 'https://www.hogwarts.test/',
            })
            expect(fetchMock).toHaveBeenCalledTimes(2)
        })

        it('follows a www host redirecting to the bare host', async () => {
            fetchMock
                .mockResolvedValueOnce(redirect('https://hogwarts.test/'))
                .mockResolvedValueOnce(page())
            const outcome = await createFetcher().send({
                method: 'GET',
                url: 'https://www.hogwarts.test/',
            })
            expect(outcome).toMatchObject({
                kind: 'response',
                status: 200,
                url: 'https://hogwarts.test/',
            })
            expect(fetchMock).toHaveBeenCalledTimes(2)
        })

        it('records and does not follow a sibling subdomain', async () => {
            fetchMock.mockResolvedValueOnce(redirect('https://cdn.hogwarts.test/'))
            const outcome = await createFetcher().send({
                method: 'GET',
                url: 'https://hogwarts.test/',
            })
            expect(outcome).toMatchObject({
                kind: 'response',
                status: 302,
                bytes: new Uint8Array(),
            })
            expect(outcome.redirects).toEqual([
                {
                    url: 'https://hogwarts.test/',
                    status: 302,
                    location: 'https://cdn.hogwarts.test/',
                },
            ])
            expect(fetchMock).toHaveBeenCalledTimes(1)
        })
    })

    describe('followOffSiteRedirects', () => {
        it('does not follow an off-site redirect by default, with the flag absent', async () => {
            fetchMock.mockResolvedValueOnce(redirect('https://192.0.2.20/'))
            const outcome = await createFetcher().send({
                method: 'GET',
                url: 'https://192.0.2.10/',
            })
            expect(outcome).toMatchObject({
                kind: 'response',
                status: 302,
                bytes: new Uint8Array(),
            })
            expect(fetchMock).toHaveBeenCalledTimes(1)
        })

        it('follows an off-site redirect when the flag is set', async () => {
            fetchMock
                .mockResolvedValueOnce(redirect('https://192.0.2.20/'))
                .mockResolvedValueOnce(page())
            const outcome = await createFetcher().send({
                method: 'GET',
                url: 'https://192.0.2.10/',
                followOffSiteRedirects: true,
            })
            expect(outcome).toMatchObject({
                kind: 'response',
                status: 200,
                url: 'https://192.0.2.20/',
            })
            expect(fetchMock).toHaveBeenCalledTimes(2)
        })

        it('still refuses a downgrade from https to http, even with the flag set', async () => {
            fetchMock.mockResolvedValueOnce(redirect('http://192.0.2.10/'))
            const outcome = await createFetcher().send({
                method: 'GET',
                url: 'https://192.0.2.10/',
                followOffSiteRedirects: true,
            })
            expect(outcome).toMatchObject({ kind: 'failure', reason: 'refused' })
            expect(fetchMock).toHaveBeenCalledTimes(1)
        })

        it('still refuses a redirect to a private address, even with the flag set', async () => {
            fetchMock.mockResolvedValueOnce(redirect('https://127.0.0.1/'))
            const outcome = await createFetcher().send({
                method: 'GET',
                url: 'https://192.0.2.10/',
                followOffSiteRedirects: true,
            })
            expect(outcome).toMatchObject({ kind: 'failure', reason: 'refused' })
            expect(fetchMock).toHaveBeenCalledTimes(1)
        })
    })
})

describe('scheme and credentials', () => {
    it.each([
        'file:///etc/passwd',
        'data:text/plain,hello',
        'ftp://192.0.2.10/',
        'https://user:pass@192.0.2.10/',
    ])('refuses %s without a request', async (url) => {
        const outcome = await createFetcher().send({ method: 'GET', url })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'refused' })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('reports a string that is not a URL as invalid, not thrown', async () => {
        const outcome = await createFetcher().send({ method: 'GET', url: 'not a url' })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'invalid-url' })
        expect(fetchMock).not.toHaveBeenCalled()
    })
})

describe('private and loopback addresses', () => {
    it.each([
        'http://127.0.0.1/',
        'http://192.168.1.1/',
        'http://169.254.169.254/latest/meta-data/',
    ])('refuses %s without the flag', async (url) => {
        const outcome = await createFetcher().send({ method: 'GET', url })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'refused' })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('refuses localhost by name without the flag', async () => {
        const outcome = await createFetcher().send({
            method: 'GET',
            url: 'http://localhost:8080/',
        })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'refused' })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('allows the initial target 127.0.0.1 with the flag', async () => {
        vi.stubEnv('SIBUBUH_ALLOW_PRIVATE_HOSTS', '1')
        fetchMock.mockResolvedValueOnce(page())
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://127.0.0.1/' })
        expect(outcome).toMatchObject({ kind: 'response', status: 200 })
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('refuses a public name that resolves to a private address without the flag', async () => {
        lookup.mockResolvedValueOnce([{ address: '10.0.0.5', family: 4 }])
        const outcome = await createFetcher().send({
            method: 'GET',
            url: 'https://hogwarts.test/',
        })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'refused' })
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('records and does not follow a redirect to another origin, even with the flag set', async () => {
        vi.stubEnv('SIBUBUH_ALLOW_PRIVATE_HOSTS', '1')
        fetchMock.mockResolvedValueOnce(redirect('http://127.0.0.1/'))
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'response', status: 302 })
        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(String(fetchMock.mock.calls[0]?.[0])).toBe('http://192.0.2.10/')
    })

    it('refuses a same-site redirect to a loopback address, even with the flag set', async () => {
        vi.stubEnv('SIBUBUH_ALLOW_PRIVATE_HOSTS', '1')
        fetchMock.mockResolvedValueOnce(redirect('http://127.0.0.1/next'))
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://127.0.0.1/' })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'refused' })
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('refuses a same-site redirect whose name resolves to loopback, with the flag set', async () => {
        vi.stubEnv('SIBUBUH_ALLOW_PRIVATE_HOSTS', '1')
        lookup.mockResolvedValueOnce([{ address: '127.0.0.1', family: 4 }])
        fetchMock.mockResolvedValueOnce(redirect('http://hogwarts.test/private'))
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://hogwarts.test/' })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'refused' })
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it.each([
        '127.0.0.1',
        '10.1.2.3',
        '172.16.0.1',
        '172.31.255.255',
        '192.168.1.1',
        '169.254.169.254',
        '0.0.0.0',
        '::',
        '::1',
        'fc00::1',
        'fd12:3456::1',
        'fe80::1',
        '::ffff:127.0.0.1',
    ])('classifies %s as forbidden', (address) => {
        expect(isForbiddenAddress(address)).toBe(true)
    })

    it.each(['8.8.8.8', '192.0.2.10', '172.32.0.1', '2001:4860:4860::8888', '::ffff:8.8.8.8'])(
        'classifies %s as allowed',
        (address) => {
            expect(isForbiddenAddress(address)).toBe(false)
        },
    )
})

describe('failures are data', () => {
    it('tells a timeout apart from a 404', async () => {
        fetchMock.mockResolvedValueOnce(page('missing', 404))
        const notFound = await createFetcher().send({
            method: 'GET',
            url: 'http://192.0.2.10/gone',
        })
        expect(notFound).toMatchObject({ kind: 'response', status: 404 })

        fetchMock.mockImplementationOnce(
            (_url, init) =>
                new Promise((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
                }),
        )
        const timedOut = await createFetcher({ timeoutMs: 50 }).send({
            method: 'GET',
            url: 'http://192.0.2.10/slow',
        })
        expect(timedOut).toMatchObject({ kind: 'failure', reason: 'timeout' })
    })

    it('retries a network error once, then succeeds', async () => {
        fetchMock.mockRejectedValueOnce(new TypeError('fetch failed')).mockResolvedValueOnce(page())
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'response', status: 200 })
        expect(fetchMock).toHaveBeenCalledTimes(2)
    })

    it('returns a network error as data after the retry fails', async () => {
        fetchMock.mockRejectedValue(new TypeError('fetch failed'))
        const outcome = await createFetcher().send({ method: 'GET', url: 'http://192.0.2.10/' })
        expect(outcome).toMatchObject({ kind: 'failure', reason: 'network' })
        expect(fetchMock).toHaveBeenCalledTimes(2)
    })
})

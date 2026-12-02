// The scan's server functions, called directly. The TanStack runtime needs a live request context,
// which a unit test does not have, so `createServerFn` is replaced with a stub that runs the same
// steps the runtime runs: the zod validator on the input, then the handler. The real RPC path is
// checked by the live run. The fetcher is stubbed too, so no request leaves the machine.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Fetcher } from '../src/lib/types'
import { stubFetcher, type Canned, type StubFetcher } from './support/stub'

const holder = vi.hoisted(() => ({ fetcher: null as Fetcher | null }))

vi.mock('../src/server/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../src/server/http')>()),
    createFetcher: () => {
        if (holder.fetcher === null) throw new Error('the test set no fetcher')
        return holder.fetcher
    },
}))

vi.mock('@tanstack/react-start', () => ({
    createServerFn: () => {
        let parser: { parse(value: unknown): unknown } = { parse: (value) => value }
        const builder = {
            validator(schema: { parse(value: unknown): unknown }) {
                parser = schema
                return builder
            },
            handler(fn: (context: { data: unknown }) => unknown) {
                return async (options: { data: unknown }) =>
                    fn({ data: parser.parse(options.data) })
            },
        }
        return builder
    },
}))

import { getPairDiff, getScan, runScan } from '../src/server/scan'

const HOGWARTS = 'https://hogwarts.test'
const OWL = `${HOGWARTS}/owl/`
const PAGE = `<!doctype html><html lang="en"><head><title>Owls</title>
<meta name="description" content="${'x'.repeat(130)}">
<link rel="canonical" href="${OWL}"></head>
<body><h1>Owls</h1><p>Owls were late for the term and the post arrived by owl.</p></body></html>`

// One page, listed by the sitemap, served at the same address whichever side asks.
function hogwartsSite(): Record<string, Canned> {
    return {
        [`${HOGWARTS}/sitemap.xml`]: {
            body: `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${OWL}</loc></url></urlset>`,
            contentType: 'application/xml',
        },
        [OWL]: { body: PAGE },
    }
}

const authorized = {
    siteA: { kind: 'url' as const, origin: HOGWARTS },
    siteB: { kind: 'url' as const, origin: HOGWARTS },
    match: 'strict' as const,
    source: 'auto' as const,
    maxPages: 5,
    authorized: true as const,
}

describe('runScan, the authorization and the input', () => {
    let fetcher: StubFetcher
    beforeEach(() => {
        fetcher = stubFetcher(hogwartsSite())
        holder.fetcher = fetcher
    })

    it('refuses a request without the authorization, before any request is made', async () => {
        const { authorized: _, ...unsigned } = authorized
        // @ts-expect-error the input is deliberately invalid: the flag is missing
        await expect(runScan({ data: unsigned })).rejects.toThrow(/authorized/)
        // @ts-expect-error the input is deliberately invalid: the flag is false
        await expect(runScan({ data: { ...authorized, authorized: false } })).rejects.toThrow(
            /authorized/,
        )
        expect(fetcher.requests).toEqual([])
    })

    it('refuses a scheme other than http or https', async () => {
        const siteA = { kind: 'url' as const, origin: 'ftp://hogwarts.test' }
        await expect(runScan({ data: { ...authorized, siteA } })).rejects.toThrow()
        expect(fetcher.requests).toEqual([])
    })

    it('refuses a page cap above the form maximum of 200', async () => {
        await expect(runScan({ data: { ...authorized, maxPages: 500 } })).rejects.toThrow()
    })
})

describe('runScan and getScan, a self-scan', () => {
    beforeEach(() => {
        holder.fetcher = stubFetcher(hogwartsSite())
    })

    it('matches a site against itself at similarity 1, and holds the result by id', async () => {
        const { id } = await runScan({ data: authorized })
        expect(id).toMatch(/^[0-9a-f-]{8}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{12}$/)

        const scan = await getScan({ data: { id } })
        expect(scan?.pairs).toEqual([{ a: OWL, b: OWL, similarity: 1 }])
        expect(scan?.sites.a.pageCount).toBe(1)
        expect(scan?.sites.b.pageCount).toBe(1)
        expect(scan?.findings.some((f) => f.id.startsWith('content.differs'))).toBe(false)
    })

    it('labels each site own security findings a or b, and never shares an id', async () => {
        const { id } = await runScan({ data: authorized })
        const scan = await getScan({ data: { id } })
        const security = scan?.findings.filter((f) => f.category === 'security') ?? []
        expect(security.some((f) => f.site === 'a' && f.id.endsWith('.a'))).toBe(true)
        expect(security.some((f) => f.site === 'b' && f.id.endsWith('.b'))).toBe(true)
        const ids = (scan?.findings ?? []).map((f) => f.id)
        expect(new Set(ids).size).toBe(ids.length)
    })

    it('returns the word diff of a pair by its index', async () => {
        const { id } = await runScan({ data: authorized })
        const diff = await getPairDiff({ data: { id, index: 0 } })
        expect(diff?.pair).toEqual({ a: OWL, b: OWL, similarity: 1 })
        expect(diff?.segments.every((s) => s.kind === 'same')).toBe(true)
        expect(await getPairDiff({ data: { id, index: 9 } })).toBeNull()
    })

    it('returns null for an unknown scan id, and refuses a malformed one', async () => {
        const unknown = '00000000-0000-4000-8000-000000000000'
        expect(await getScan({ data: { id: unknown } })).toBeNull()
        await expect(getScan({ data: { id: 'not-an-id' } })).rejects.toThrow()
    })
})

describe('runScan, one site failing', () => {
    it('still returns the other site findings, with the failure on its own side', async () => {
        holder.fetcher = stubFetcher(hogwartsSite())
        const { id } = await runScan({
            data: { ...authorized, siteB: { kind: 'url', origin: 'https://gringotts.test' } },
        })
        const scan = await getScan({ data: { id } })
        expect(scan?.sites.a.pageCount).toBe(1)
        expect(scan?.sites.b.pageCount).toBe(0)
        expect(scan?.sites.b.errors.length).toBeGreaterThan(0)
        expect(scan?.findings.some((f) => f.id === 'content.empty.b')).toBe(true)
        expect(scan?.findings.some((f) => f.category === 'security' && f.site === 'a')).toBe(true)
    })
})

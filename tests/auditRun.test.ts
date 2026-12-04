// The site audit's server functions, called directly. As tests/scan.test.ts does, `createServerFn`
// is replaced with a stub that runs the zod validator then the handler, since the TanStack runtime
// needs a live request context a unit test does not have. The fetcher and the DNS resolver are
// both stubbed, so no request and no query leaves the machine.

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Fetcher } from '../src/lib/types'
import { stubFetcher, type StubFetcher } from './support/stub'

const holder = vi.hoisted(() => ({ fetcher: null as Fetcher | null }))

// Every field answers with a gap, the same shape a name with no DNS records at all would produce;
// the audit's own DNS findings are covered by tests/auditDns.test.ts, not here.
const dnsResolver = vi.hoisted(() => ({
    resolve4: vi.fn().mockRejectedValue(new Error('stubbed: no resolver in this test')),
    resolve6: vi.fn().mockRejectedValue(new Error('stubbed: no resolver in this test')),
    resolveCname: vi.fn().mockRejectedValue(new Error('stubbed: no resolver in this test')),
    resolveMx: vi.fn().mockRejectedValue(new Error('stubbed: no resolver in this test')),
    resolveNs: vi.fn().mockRejectedValue(new Error('stubbed: no resolver in this test')),
    resolveTxt: vi.fn().mockRejectedValue(new Error('stubbed: no resolver in this test')),
    resolveSoa: vi.fn().mockRejectedValue(new Error('stubbed: no resolver in this test')),
}))
vi.mock('node:dns/promises', () => ({
    // A plain function, not an arrow: `new Resolver(...)` needs a constructor.
    Resolver: vi.fn(function Resolver() {
        return dnsResolver
    }),
}))

// node:tls is stubbed too, so the TLS-failure test below opens no real socket.
const tlsConnect = vi.hoisted(() => vi.fn())
vi.mock('node:tls', () => ({ connect: tlsConnect }))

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

import { getAudit, getAuditReport, runAudit } from '../src/server/audit/run'

const HOGWARTS = 'https://hogwarts.test/great-hall'
const PAGE = `<!doctype html><html lang="en"><head><title>Great Hall</title></head>
<body><h1>Great Hall</h1><p>Four long tables ran the length of it.</p></body></html>`

const authorized = { url: HOGWARTS, authorized: true as const }

describe('runAudit, the authorization and the input', () => {
    let fetcher: StubFetcher
    beforeEach(() => {
        fetcher = stubFetcher({ [HOGWARTS]: { body: PAGE } })
        holder.fetcher = fetcher
    })

    it('refuses a request without the authorization, before any request is made', async () => {
        const { authorized: _, ...unsigned } = authorized
        // @ts-expect-error the input is deliberately invalid: the flag is missing
        await expect(runAudit({ data: unsigned })).rejects.toThrow(/authorized/)
        // @ts-expect-error the input is deliberately invalid: the flag is false
        await expect(runAudit({ data: { ...authorized, authorized: false } })).rejects.toThrow(
            /authorized/,
        )
        expect(fetcher.sent).toEqual([])
    })

    it('refuses a scheme other than http or https', async () => {
        await expect(
            runAudit({ data: { ...authorized, url: 'ftp://hogwarts.test' } }),
        ).rejects.toThrow()
        expect(fetcher.sent).toEqual([])
    })

    it('refuses a bare host with no scheme', async () => {
        await expect(runAudit({ data: { ...authorized, url: 'hogwarts.test' } })).rejects.toThrow()
        expect(fetcher.sent).toEqual([])
    })
})

describe('runAudit and getAudit, a measured page', () => {
    beforeEach(() => {
        holder.fetcher = stubFetcher({ [HOGWARTS]: { body: PAGE } })
    })

    it('holds a report by id, readable through getAudit', async () => {
        const { id } = await runAudit({ data: authorized })
        expect(id).toMatch(/^[0-9a-f-]{8}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{12}$/)

        const view = await getAudit({ data: { id } })
        expect(view?.ok).toBe(true)
        if (view?.ok !== true) return
        expect(view.url).toBe(HOGWARTS)
        expect(view.report.performance?.measurement.requestedUrl).toBe(HOGWARTS)
        expect(view.report.score).toBeDefined()
    })

    it('excludes the DNS category when the resolver reads nothing, rather than scoring it 100', async () => {
        const { id } = await runAudit({ data: authorized })
        const view = await getAudit({ data: { id } })
        expect(view?.ok).toBe(true)
        if (view?.ok !== true) return
        expect(view.report.dns).toBeNull()
        expect(view.report.score.categories.some((category) => category.category === 'dns')).toBe(
            false,
        )
    })

    it('excludes only the SSL category when the TLS handshake throws synchronously, the rest of the report intact', async () => {
        dnsResolver.resolve4.mockResolvedValueOnce(['203.0.113.10'])
        tlsConnect.mockImplementationOnce(() => {
            throw new Error('The options.rejectUnauthorized option is not implemented')
        })

        const { id } = await runAudit({ data: authorized })
        const view = await getAudit({ data: { id } })

        expect(view?.ok).toBe(true)
        if (view?.ok !== true) return
        expect(view.report.ssl).toBeNull()
        expect(view.report.score.categories.some((category) => category.category === 'ssl')).toBe(
            false,
        )
        expect(view.report.performance).not.toBeNull()
        expect(
            view.report.score.categories.some((category) => category.category === 'performance'),
        ).toBe(true)
    })

    it('downloads the report as Markdown or JSON, grouped by category', async () => {
        const { id } = await runAudit({ data: authorized })

        const md = await getAuditReport({ data: { id, format: 'md' } })
        expect(md?.type).toBe('text/markdown')
        expect(md?.body).toContain('# Site audit')
        expect(md?.body).toContain('## Performance')

        const json = await getAuditReport({ data: { id, format: 'json' } })
        expect(json?.type).toBe('application/json')
        expect(JSON.parse(json?.body ?? '')).toHaveProperty('categories')
    })
})

describe('runAudit, the request budget to the audited host', () => {
    it('sends the three document GETs before any other request reaches the site', async () => {
        const fetcher = stubFetcher({ [HOGWARTS]: { body: PAGE } })
        holder.fetcher = fetcher

        await runAudit({ data: authorized })

        expect(fetcher.sent.slice(0, 3)).toEqual([
            { method: 'GET', url: HOGWARTS },
            { method: 'GET', url: HOGWARTS },
            { method: 'GET', url: HOGWARTS },
        ])
        expect(fetcher.sent.length).toBeGreaterThan(3)
    })

    it("never sends the audited host more than 40 requests, even at the asset budget's own cap", async () => {
        const stylesheets = Array.from(
            { length: 6 },
            (_, i) => `<link rel="stylesheet" href="https://hogwarts.test/css/${i}.css">`,
        ).join('')
        const scripts = Array.from(
            { length: 6 },
            (_, i) => `<script src="https://hogwarts.test/js/${i}.js"></script>`,
        ).join('')
        const images = Array.from(
            { length: 12 },
            (_, i) => `<img src="https://hogwarts.test/img/${i}.jpg">`,
        ).join('')
        const heavyPage = `<!doctype html><html lang="en"><head><title>Great Hall</title>${stylesheets}${scripts}</head><body><h1>Great Hall</h1><p>Four long tables ran the length of it.</p>${images}</body></html>`
        const fetcher = stubFetcher({ [HOGWARTS]: { body: heavyPage } })
        holder.fetcher = fetcher

        await runAudit({ data: authorized })

        const toTheAuditedHost = fetcher.sent.filter(
            (request) => new URL(request.url).hostname === 'hogwarts.test',
        )
        expect(toTheAuditedHost.length).toBeLessThanOrEqual(40)
        // 3 document + 24 budgeted assets + 11 security probes + 2 robots/sitemap, with this page's
        // markup maxing out every asset slot the budget allows.
        expect(toTheAuditedHost.length).toBe(40)
    })
})

describe('runAudit, a document that could not be read', () => {
    it('holds the failure message, with no score, rather than inventing one', async () => {
        holder.fetcher = stubFetcher({ [HOGWARTS]: { failure: 'timeout' } })
        const { id } = await runAudit({ data: authorized })

        const view = await getAudit({ data: { id } })
        expect(view?.ok).toBe(false)
        if (view?.ok !== false) return
        expect(view.message).toContain('timeout')
        expect(await getAuditReport({ data: { id, format: 'md' } })).toBeNull()
    })
})

describe('getAudit, an unknown or malformed id', () => {
    it('returns null for an unknown id, and refuses a malformed one', async () => {
        const unknown = '00000000-0000-4000-8000-000000000000'
        expect(await getAudit({ data: { id: unknown } })).toBeNull()
        await expect(getAudit({ data: { id: 'not-an-id' } })).rejects.toThrow()
    })
})

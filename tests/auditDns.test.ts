import { afterEach, describe, expect, it, vi } from 'vitest'

// The resolver is stubbed: no test reaches the network.
const resolver = vi.hoisted(() => ({
    resolve4: vi.fn(),
    resolve6: vi.fn(),
    resolveCname: vi.fn(),
    resolveMx: vi.fn(),
    resolveNs: vi.fn(),
    resolveTxt: vi.fn(),
    resolveSoa: vi.fn(),
}))
vi.mock('node:dns/promises', () => ({
    // A plain function, not an arrow: `new Resolver(...)` needs a constructor, and only a plain
    // function returning an object can stand in for one.
    Resolver: vi.fn(function Resolver() {
        return resolver
    }),
}))

import { lookupRecords } from '../src/server/dns'

afterEach(() => {
    for (const mock of Object.values(resolver)) mock.mockReset()
})

describe('lookupRecords', () => {
    it('reads every record type for a public name', async () => {
        resolver.resolve4.mockResolvedValueOnce(['203.0.113.10'])
        resolver.resolve6.mockResolvedValueOnce(['2001:db8::10'])
        resolver.resolveCname.mockRejectedValueOnce(new Error('queryCname ENODATA hogwarts.test'))
        resolver.resolveMx.mockResolvedValueOnce([{ priority: 10, exchange: 'mail.hogwarts.test' }])
        resolver.resolveNs.mockResolvedValueOnce(['ns1.hogwarts.test', 'ns2.hogwarts.test'])
        resolver.resolveTxt.mockResolvedValueOnce([['v=spf1 include:_spf.hogwarts.test ~all']])
        resolver.resolveSoa.mockResolvedValueOnce({
            nsname: 'ns1.hogwarts.test',
            hostmaster: 'hostmaster.hogwarts.test',
            serial: 2026120301,
            refresh: 3600,
            retry: 600,
            expire: 1209600,
            minttl: 300,
        })

        const records = await lookupRecords('hogwarts.test')

        expect(records.a).toEqual({ ok: true, records: ['203.0.113.10'] })
        expect(records.aaaa).toEqual({ ok: true, records: ['2001:db8::10'] })
        expect(records.cname.ok).toBe(false)
        expect(records.mx).toEqual({
            ok: true,
            records: [{ priority: 10, exchange: 'mail.hogwarts.test' }],
        })
        expect(records.ns).toEqual({
            ok: true,
            records: ['ns1.hogwarts.test', 'ns2.hogwarts.test'],
        })
        expect(records.txt).toEqual({
            ok: true,
            records: ['v=spf1 include:_spf.hogwarts.test ~all'],
        })
        expect(records.soa.ok).toBe(true)
    })

    it('turns a resolver timeout into a gap, never an empty array', async () => {
        resolver.resolve4.mockRejectedValueOnce(
            Object.assign(new Error('queryA ETIMEOUT'), { code: 'ETIMEOUT' }),
        )
        resolver.resolve6.mockResolvedValueOnce([])
        resolver.resolveCname.mockResolvedValueOnce([])
        resolver.resolveMx.mockResolvedValueOnce([])
        resolver.resolveNs.mockResolvedValueOnce(['ns1.gringotts.test'])
        resolver.resolveTxt.mockResolvedValueOnce([])
        resolver.resolveSoa.mockRejectedValueOnce(new Error('queryA ETIMEOUT'))

        const records = await lookupRecords('gringotts.test')

        expect(records.a).not.toEqual({ ok: true, records: [] })
        expect(records.a).toMatchObject({ ok: false })
        expect(records.a.ok).toBe(false)
        if (!records.a.ok) expect(records.a.gap).toMatch(/ETIMEOUT/)
    })

    it('refuses localhost before any query', async () => {
        const records = await lookupRecords('localhost')

        expect(records.a.ok).toBe(false)
        expect(records.soa.ok).toBe(false)
        for (const mock of Object.values(resolver)) expect(mock).not.toHaveBeenCalled()
    })

    it('refuses a *.localhost name before any query', async () => {
        const records = await lookupRecords('gringotts.localhost')

        expect(records.a.ok).toBe(false)
        for (const mock of Object.values(resolver)) expect(mock).not.toHaveBeenCalled()
    })

    it('refuses an IP literal before any query', async () => {
        const records = await lookupRecords('192.0.2.10')

        expect(records.a.ok).toBe(false)
        for (const mock of Object.values(resolver)) expect(mock).not.toHaveBeenCalled()
    })
})

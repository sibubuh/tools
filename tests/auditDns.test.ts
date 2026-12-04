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

import { auditReportOf } from '../src/lib/audit'
import { dnsFindingsOf } from '../src/lib/audit/dns'
import type { DnsRecords } from '../src/server/dns'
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

        expect(records).not.toBeNull()
        if (records === null) return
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

    it('turns a resolver timeout into a gap, never an empty array, on a lookup that reads at least one field', async () => {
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

        expect(records).not.toBeNull()
        if (records === null) return
        expect(records.a).not.toEqual({ ok: true, records: [] })
        expect(records.a).toMatchObject({ ok: false })
        expect(records.a.ok).toBe(false)
        if (!records.a.ok) expect(records.a.gap).toMatch(/ETIMEOUT/)
    })

    it('returns null when every one of the seven fields comes back a gap', async () => {
        for (const mock of Object.values(resolver)) {
            mock.mockRejectedValueOnce(new Error('queryA ENOTFOUND knockturn.test'))
        }

        expect(await lookupRecords('knockturn.test')).toBeNull()
    })

    it('refuses localhost before any query', async () => {
        expect(await lookupRecords('localhost')).toBeNull()
        for (const mock of Object.values(resolver)) expect(mock).not.toHaveBeenCalled()
    })

    it('refuses a *.localhost name before any query', async () => {
        expect(await lookupRecords('gringotts.localhost')).toBeNull()
        for (const mock of Object.values(resolver)) expect(mock).not.toHaveBeenCalled()
    })

    it('refuses an IP literal before any query', async () => {
        expect(await lookupRecords('192.0.2.10')).toBeNull()
        for (const mock of Object.values(resolver)) expect(mock).not.toHaveBeenCalled()
    })

    it('returns null, never a rejected promise, when the resolver cannot even be constructed', async () => {
        const { Resolver } = await import('node:dns/promises')
        // A plain function, not an arrow: `new Resolver(...)` needs a real constructor to throw
        // through, the same trap the module-level mock above avoids.
        vi.mocked(Resolver).mockImplementationOnce(function Resolver() {
            throw new Error('The options.timeout option is not implemented')
        })

        await expect(lookupRecords('hogwarts.test')).resolves.toBeNull()
    })
})

// Every field holds a real-shaped answer for gringotts.test: nothing in it should raise a finding
// on its own, so each test below changes exactly the one field its rule reads.
const CLEAN_RECORDS: DnsRecords = {
    a: { ok: true, records: ['203.0.113.10'] },
    aaaa: { ok: true, records: ['2001:db8::10'] },
    cname: { ok: true, records: [] },
    mx: { ok: true, records: [{ priority: 10, exchange: 'mail.gringotts.test' }] },
    ns: { ok: true, records: ['ns1.gringotts.test', 'ns2.gringotts.test'] },
    txt: { ok: true, records: ['v=spf1 include:_spf.gringotts.test ~all'] },
    soa: {
        ok: true,
        records: [
            {
                nsname: 'ns1.gringotts.test',
                hostmaster: 'hostmaster.gringotts.test',
                serial: 2026120301,
                refresh: 3600,
                retry: 600,
                expire: 1209600,
                minttl: 300,
            },
        ],
    },
}

describe('dnsFindingsOf', () => {
    it('reports a clean set of records with no findings, including the TXT/SPF record it never judges', () => {
        expect(dnsFindingsOf(CLEAN_RECORDS)).toEqual([])
    })

    it('scores a private A record as critical', () => {
        const findings = dnsFindingsOf({
            ...CLEAN_RECORDS,
            a: { ok: true, records: ['127.0.0.1'] },
        })

        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'dns.a-private-address', severity: 'critical' }),
        )
    })

    it('scores a missing MX record as info', () => {
        const findings = dnsFindingsOf({ ...CLEAN_RECORDS, mx: { ok: true, records: [] } })

        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'dns.mx-missing', severity: 'info' }),
        )
    })

    it('never scores an MX resolver gap as a missing MX', () => {
        const findings = dnsFindingsOf({
            ...CLEAN_RECORDS,
            mx: { ok: false, gap: 'queryMx ETIMEOUT gringotts.test' },
        })

        expect(findings.some((finding) => finding.id === 'dns.mx-missing')).toBe(false)
    })

    it('scores a single NS record as warning', () => {
        const findings = dnsFindingsOf({
            ...CLEAN_RECORDS,
            ns: { ok: true, records: ['ns1.gringotts.test'] },
        })

        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'dns.ns-single', severity: 'warning' }),
        )
    })
})

describe('auditReportOf, a DNS lookup that read nothing', () => {
    it('excludes the DNS category entirely rather than scoring it a pass', () => {
        const report = auditReportOf(
            'https://gringotts.test/',
            '2026-12-03T00:00:00Z',
            null,
            null,
            null,
            null,
            null,
            null,
        )

        expect(report.dns).toBeNull()
        expect(report.score.categories.some((category) => category.category === 'dns')).toBe(false)
        expect(report.findings.some((finding) => finding.category === 'dns')).toBe(false)
    })
})

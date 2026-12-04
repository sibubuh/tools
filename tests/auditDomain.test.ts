import { describe, expect, it } from 'vitest'
import { auditReportOf } from '../src/lib/audit'
import { domainFindingsOf } from '../src/lib/audit/domain'
import { lookupRegistration, type RdapRegistration } from '../src/server/rdap'
import { stubFetcher } from './support/stub'

const CLEAN_REGISTRATION_BODY = JSON.stringify({
    objectClassName: 'domain',
    handle: 'GRINGOTTS-TEST',
    ldhName: 'GRINGOTTS.TEST',
    status: ['active'],
    events: [
        { eventAction: 'registration', eventDate: '2010-01-15T00:00:00Z' },
        { eventAction: 'expiration', eventDate: '2027-06-01T00:00:00Z' },
    ],
})

describe('lookupRegistration', () => {
    it('strips a leading www. and answers from the first request', async () => {
        const fetcher = stubFetcher({
            'https://rdap.org/domain/gringotts.test': { body: CLEAN_REGISTRATION_BODY },
        })

        const result = await lookupRegistration(fetcher, 'www.gringotts.test')

        expect(result).toMatchObject({ ok: true, registration: { statuses: ['active'] } })
        expect(fetcher.requests).toEqual(['https://rdap.org/domain/gringotts.test'])
    })

    it('walks one more label on a 404, and stops at two requests total', async () => {
        const fetcher = stubFetcher({
            'https://rdap.org/domain/vault.gringotts.test': { status: 404 },
            'https://rdap.org/domain/gringotts.test': { body: CLEAN_REGISTRATION_BODY },
        })

        const result = await lookupRegistration(fetcher, 'vault.gringotts.test')

        expect(result.ok).toBe(true)
        expect(fetcher.requests).toEqual([
            'https://rdap.org/domain/vault.gringotts.test',
            'https://rdap.org/domain/gringotts.test',
        ])
    })

    it('yields a gap when both requests answer 404, never a third request', async () => {
        const fetcher = stubFetcher({
            'https://rdap.org/domain/vault.gringotts.test': { status: 404 },
            'https://rdap.org/domain/gringotts.test': { status: 404 },
        })

        const result = await lookupRegistration(fetcher, 'vault.gringotts.test')

        expect(result).toMatchObject({ ok: false })
        expect(fetcher.requests).toHaveLength(2)
    })

    it('turns a malformed JSON body into a gap, not a throw', async () => {
        const fetcher = stubFetcher({
            'https://rdap.org/domain/gringotts.test': { body: 'this is not json' },
        })

        const result = await lookupRegistration(fetcher, 'gringotts.test')

        expect(result).toMatchObject({ ok: false })
    })

    it('sends the RDAP accept header on every request', async () => {
        const fetcher = stubFetcher({
            'https://rdap.org/domain/vault.gringotts.test': { status: 404 },
            'https://rdap.org/domain/gringotts.test': { body: CLEAN_REGISTRATION_BODY },
        })

        await lookupRegistration(fetcher, 'vault.gringotts.test')

        for (const request of fetcher.sent) expect(request.accept).toBe('application/rdap+json')
    })

    it('sends every request to rdap.org, never to the audited host', async () => {
        const fetcher = stubFetcher({
            'https://rdap.org/domain/vault.gringotts.test': { status: 404 },
            'https://rdap.org/domain/gringotts.test': { body: CLEAN_REGISTRATION_BODY },
        })

        await lookupRegistration(fetcher, 'vault.gringotts.test')

        for (const request of fetcher.sent) {
            expect(request.url.startsWith('https://rdap.org/domain/')).toBe(true)
        }
    })

    it("opts in to following rdap.org's bootstrap redirect on every request", async () => {
        const fetcher = stubFetcher({
            'https://rdap.org/domain/vault.gringotts.test': { status: 404 },
            'https://rdap.org/domain/gringotts.test': { body: CLEAN_REGISTRATION_BODY },
        })

        await lookupRegistration(fetcher, 'vault.gringotts.test')

        for (const request of fetcher.sent) {
            expect(request.followOffSiteRedirects).toBe(true)
        }
    })
})

function registrationOf(overrides: Partial<RdapRegistration> = {}): RdapRegistration {
    return {
        statuses: ['active'],
        expirationDate: new Date('2027-06-01T00:00:00Z'),
        ...overrides,
    }
}

describe('domainFindingsOf', () => {
    const NOW = new Date('2026-12-03T00:00:00Z')

    it('reports a clean registration with no findings', () => {
        expect(domainFindingsOf(registrationOf(), NOW)).toEqual([])
    })

    it('scores an expired domain as critical', () => {
        const findings = domainFindingsOf(
            registrationOf({ expirationDate: new Date('2026-12-01T00:00:00Z') }),
            NOW,
        )
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'domain.expired', severity: 'critical' }),
        )
    })

    it('scores under 30 days to expiry as warning', () => {
        const findings = domainFindingsOf(
            registrationOf({ expirationDate: new Date('2026-12-20T00:00:00Z') }),
            NOW,
        )
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'domain.expiring-soon', severity: 'warning' }),
        )
    })

    it('scores under 60 days to expiry as info', () => {
        const findings = domainFindingsOf(
            registrationOf({ expirationDate: new Date('2027-01-20T00:00:00Z') }),
            NOW,
        )
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'domain.expiring-soon', severity: 'info' }),
        )
    })

    it('scores a clientHold status as warning', () => {
        const findings = domainFindingsOf(registrationOf({ statuses: ['client hold'] }), NOW)
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'domain.registration-held', severity: 'warning' }),
        )
    })

    it('scores a pendingDelete status as warning, written in either case', () => {
        const findings = domainFindingsOf(registrationOf({ statuses: ['pendingDelete'] }), NOW)
        expect(findings).toContainEqual(
            expect.objectContaining({ id: 'domain.registration-held', severity: 'warning' }),
        )
    })
})

describe('auditReportOf, no RDAP answer', () => {
    it('excludes the Domain category entirely rather than scoring it a pass or an F', () => {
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

        expect(report.domain).toBeNull()
        expect(report.score.categories.some((category) => category.category === 'domain')).toBe(
            false,
        )
        expect(report.findings.some((finding) => finding.category === 'domain')).toBe(false)
    })
})

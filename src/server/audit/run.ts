// The site audit's server functions: run an audit, read a held audit, read its report. Each
// validates its input with zod as its first step, as scan.ts does: a server function is a public
// endpoint whatever the form does. The authorization is refused in the schema, so a request without
// it never reaches the network.

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { auditReportOf } from '../../lib/audit'
import { toAuditJson, toAuditMarkdown } from '../../lib/audit/report'
import { securityFindingsOf } from '../../lib/audit/security'
import { seoFindingsOf } from '../../lib/audit/seo'
import type { AuditFinding, AuditReport } from '../../lib/audit/types'
import { reportOf } from '../../lib/perf'
import type { Fetcher, LivePage, PageRef } from '../../lib/types'
import { type DnsRecords, lookupRecords } from '../dns'
import { createFetcher } from '../http'
import { type MeasureOutcome, measurePage } from '../perf/measure'
import { type RdapRegistration, lookupRegistration } from '../rdap'
import { checkSecurity } from '../security'
import { parseLivePage } from '../sources/html'
import { type HeldAudit, heldAudit, holdAudit } from '../store'
import { type CertificateFacts, certificateFactsOf, inspectCertificate } from '../tls'

const auditInput = z.object({
    url: z.url({ protocol: /^https?$/ }),
    authorized: z.literal(true, {
        error: 'The audit is refused until the owner confirms they are authorized to audit this site.',
    }),
})

/**
 * What the report page reads for one held audit: the page it audited and, on success, its full
 * report. A discriminated union, so a page that could not be read carries no score at all.
 * @since 0.2.0
 */
export type AuditView =
    | { id: string; url: string; createdAt: string; ok: true; report: AuditReport }
    | { id: string; url: string; createdAt: string; ok: false; message: string }

/**
 * Audits one page and holds the result. Returns the id; the report page reads it with `getAudit`.
 * Never throws: a document that could not be read at all is held as a failed audit, not a score of
 * zero.
 * @since 0.2.0
 */
export const runAudit = createServerFn({ method: 'POST' })
    .validator(auditInput)
    .handler(async ({ data }) => ({ id: holdAudit(await audit(data.url)) }))

/**
 * A held audit by id, as the report page reads it. Null when it is unknown or has expired.
 * @since 0.2.0
 */
export const getAudit = createServerFn({ method: 'GET' })
    .validator(z.object({ id: z.uuid() }))
    .handler(async ({ data }): Promise<AuditView | null> => {
        const held = heldAudit(data.id)
        return held === null ? null : viewOf(held)
    })

/**
 * A held audit's report as a downloadable file: Markdown or JSON, every category the audit
 * measured grouped under its own heading, and a category it did not reach stated as not checked
 * rather than left out. Null when the audit is unknown, has expired, or never produced a report at
 * all (the document could not be read).
 * @since 0.2.0
 */
export const getAuditReport = createServerFn({ method: 'GET' })
    .validator(z.object({ id: z.uuid(), format: z.enum(['md', 'json']) }))
    .handler(async ({ data }): Promise<{ filename: string; type: string; body: string } | null> => {
        const held = heldAudit(data.id)
        if (held === null || !held.ok) return null
        const name = data.id.slice(0, 8)
        return data.format === 'json'
            ? {
                  filename: `sibubuh-audit-${name}.json`,
                  type: 'application/json',
                  body: toAuditJson(held.report),
              }
            : {
                  filename: `sibubuh-audit-${name}.md`,
                  type: 'text/markdown',
                  body: toAuditMarkdown(held.report),
              }
    })

/**
 * Audits one page and returns the result, held by the caller. One fresh fetcher per audit: an audit
 * is one site, and the measurement, the security probes, and the SEO reads together stay well
 * inside the network boundary, with no other scan or audit to share slots with. The DNS records are
 * read first and alone: they go to the resolver, never to the audited site, so they cost nothing
 * against the HTTP budget and can run before any request reaches the site at all. Exported so a
 * second delivery surface runs the same audit the server function does, rather than a copy of it.
 * @since 0.2.0
 */
export async function audit(
    url: string,
): Promise<
    { url: string; ok: true; report: AuditReport } | { url: string; ok: false; message: string }
> {
    const hostname = new URL(url).hostname
    const dns = await lookupRecords(hostname)
    const fetcher = createFetcher()
    const outcome = await measurePage(fetcher, url)
    if (!outcome.ok) return { url, ok: false, message: outcome.message }
    const performance = reportOf(outcome.measurement)
    const origin = new URL(url).origin
    const [security, seo, certificateFacts, registration] = await Promise.all([
        checkSecurity(fetcher, origin, null),
        seoFindingsOrNull(fetcher, url, outcome),
        tlsFactsOrNull(url, hostname, dns),
        lookupRegistration(fetcher, hostname),
    ])
    // A home page the checks never read is not a clean pass: it is absent, the way an unmeasured
    // performance aspect is absent rather than scored zero or full marks.
    const securityFindings = security.read ? securityFindingsOf(security.findings) : null
    // No RDAP answer is the same kind of gap: absent, never a pass and never an F.
    const domainFacts: RdapRegistration | null = registration.ok ? registration.registration : null
    return {
        url,
        ok: true,
        report: auditReportOf(
            url,
            outcome.measurement.measuredAt,
            performance,
            securityFindings,
            seo,
            dns,
            certificateFacts,
            domainFacts,
        ),
    }
}

// An `http` target has no handshake to make, and never gets one: this adds zero HTTP requests and
// zero TLS connections to the budget for that case, leaving the SSL category absent rather than
// scored. An `https` target rides its one handshake in the same `Promise.all` as the security and
// SEO reads, to the address the DNS stage already resolved above — never a second resolution. No
// resolved address (a DNS stage that read nothing at all, a resolver gap on both A and AAAA, or a
// name with no A or AAAA record) is the same kind of gap: a category the audit could not check,
// never a pass and never an F. A dead DNS stage is never retried with a second resolution here.
async function tlsFactsOrNull(
    url: string,
    hostname: string,
    dns: DnsRecords | null,
): Promise<CertificateFacts | null> {
    if (new URL(url).protocol !== 'https:' || dns === null) return null
    const address = dns.a.ok ? dns.a.records[0] : undefined
    const resolved = address ?? (dns.aaaa.ok ? dns.aaaa.records[0] : undefined)
    if (resolved === undefined) return null
    return certificateFactsOf(hostname, await inspectCertificate(hostname, resolved))
}

// Reads the page a second time only in form, not in cost: the document's bytes are already in hand
// from the performance measurement's first request (`rawDocument`), so parsing them for SEO sends
// no request of its own. Only robots.txt and the sitemap are new, one GET each, inside the audit's
// own budget. A document that is not HTML, or that fails to parse, leaves the SEO category absent
// rather than scored from nothing.
async function seoFindingsOrNull(
    fetcher: Fetcher,
    url: string,
    outcome: Extract<MeasureOutcome, { ok: true }>,
): Promise<AuditFinding[] | null> {
    const contentType = outcome.rawDocument?.contentType ?? null
    if (outcome.rawDocument === null || !/text\/html|application\/xhtml/i.test(contentType ?? '')) {
        return null
    }
    const page = parsedPage(outcome.rawDocument.bytes, contentType, url)
    if (page === null) return null

    const origin = new URL(url).origin
    const [robots, sitemap] = await Promise.all([
        fetcher.send({ method: 'GET', url: `${origin}/robots.txt` }),
        fetcher.send({ method: 'GET', url: `${origin}/wp-sitemap.xml` }),
    ])
    return seoFindingsOf(page, {
        robotsTxtFound: robots.kind === 'response' && robots.status === 200,
        sitemapFound: sitemap.kind === 'response' && sitemap.status === 200,
    })
}

function parsedPage(bytes: Uint8Array, contentType: string | null, url: string): LivePage | null {
    const ref: PageRef = { url, path: new URL(url).pathname, title: '', modifiedAt: null }
    try {
        return parseLivePage(bytes, contentType, ref).page
    } catch {
        return null
    }
}

function viewOf(held: HeldAudit): AuditView {
    const createdAt = new Date(held.createdAt).toISOString()
    return held.ok
        ? { id: held.id, url: held.url, createdAt, ok: true, report: held.report }
        : { id: held.id, url: held.url, createdAt, ok: false, message: held.message }
}

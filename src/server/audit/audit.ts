// The audit itself, kept out of `run.ts` on purpose. A module that defines a server function is
// imported by the form that calls it, so the browser loads a copy of it with the handler bodies
// replaced by RPC stubs; what that copy still exports, it must still import. An audit reaches the
// resolver and the TLS layer, and Node's own modules behind them are stubs in a browser that throw
// the moment they are touched — enough to kill hydration on every page. Here the only live
// reference is from inside the handlers, so nothing of this file survives into the client.

import { auditReportOf } from '../../lib/audit'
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
import { type CertificateFacts, certificateFactsOf, inspectCertificate } from '../tls'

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

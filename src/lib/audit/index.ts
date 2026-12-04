// Assembles one site's audit report from what each category's own module measured. Pure: no I/O,
// no clock — `checkedAt` and every measured report are passed in by the caller.

import type { DnsRecords } from '../../server/dns'
import type { RdapRegistration } from '../../server/rdap'
import type { CertificateFacts } from '../../server/tls'
import type { PerfFinding, PerfReport } from '../perf/types'
import { domainFindingsOf } from './domain'
import { dnsFindingsOf } from './dns'
import { CATEGORY_WEIGHTS, auditScore, scoreFromFindings } from './score'
import { tlsFindingsOf } from './tls'
import type { AuditFinding, AuditReport, CategoryScore } from './types'

const DEDUCTION_WHY =
    'Scored from its findings: 25 per critical, 10 per warning, 3 per info, floored at 0.'

/**
 * One site's full audit, assembled from each category's own report. `performance` is null when the
 * page could not be measured at all, which leaves the audit with no performance category rather
 * than a score of zero. `seoFindings` and `securityFindings` are null the same way: `seoFindings`
 * when the document could not be parsed for its head and body, `securityFindings` when the home
 * page was never read; `dns` carries the resolved records, scored from the DNS category's own
 * rules; `certificateFacts` is null when the target was not `https`, or the handshake itself did
 * not happen, which leaves the audit with no SSL category rather than a score of zero;
 * `registration` is null the same way when the RDAP lookup found no answer at all, which leaves the
 * audit with no Domain category rather than a pass or an F.
 * @since 0.2.0
 */
export function auditReportOf(
    url: string,
    checkedAt: string,
    performance: PerfReport | null,
    securityFindings: AuditFinding[] | null,
    seoFindings: AuditFinding[] | null,
    dns: DnsRecords | null,
    certificateFacts: CertificateFacts | null,
    registration: RdapRegistration | null,
): AuditReport {
    const categories: CategoryScore[] = []
    const findings: AuditFinding[] = []

    if (performance !== null) {
        categories.push({
            category: 'performance',
            score: performance.score.total,
            weight: CATEGORY_WEIGHTS.performance,
            why: performance.score.coverage.join(' '),
        })
        findings.push(...performance.findings.map(performanceFindingOf))
    }

    if (securityFindings !== null) {
        categories.push({
            category: 'security',
            score: scoreFromFindings(securityFindings),
            weight: CATEGORY_WEIGHTS.security,
            why: DEDUCTION_WHY,
        })
        findings.push(...securityFindings)
    }

    if (seoFindings !== null) {
        categories.push({
            category: 'seo',
            score: scoreFromFindings(seoFindings),
            weight: CATEGORY_WEIGHTS.seo,
            why: DEDUCTION_WHY,
        })
        findings.push(...seoFindings)
    }

    if (dns !== null) {
        const dnsFindings = dnsFindingsOf(dns)
        categories.push({
            category: 'dns',
            score: scoreFromFindings(dnsFindings),
            weight: CATEGORY_WEIGHTS.dns,
            why: DEDUCTION_WHY,
        })
        findings.push(...dnsFindings)
    }

    if (certificateFacts !== null) {
        const tlsFindings = tlsFindingsOf(certificateFacts, new Date(checkedAt))
        categories.push({
            category: 'ssl',
            score: scoreFromFindings(tlsFindings),
            weight: CATEGORY_WEIGHTS.ssl,
            why: DEDUCTION_WHY,
        })
        findings.push(...tlsFindings)
    }

    if (registration !== null) {
        const domainFindings = domainFindingsOf(registration, new Date(checkedAt))
        categories.push({
            category: 'domain',
            score: scoreFromFindings(domainFindings),
            weight: CATEGORY_WEIGHTS.domain,
            why: DEDUCTION_WHY,
        })
        findings.push(...domainFindings)
    }

    return {
        url,
        checkedAt,
        findings,
        score: auditScore(categories),
        performance,
        dns,
        ssl: certificateFacts,
        domain: registration,
    }
}

function performanceFindingOf(finding: PerfFinding): AuditFinding {
    return {
        id: finding.id,
        category: 'performance',
        severity: finding.severity,
        title: finding.title,
        detail: finding.detail,
        suggestion: finding.suggestion,
        // `exactOptionalPropertyTypes` refuses an explicit `undefined`, so an absent `pageUrl` is
        // never spread in rather than assigned.
        ...(finding.pageUrl === undefined ? {} : { pageUrl: finding.pageUrl }),
    }
}

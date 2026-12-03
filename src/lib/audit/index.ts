// Assembles one site's audit report from what each category's own module measured. Pure: no I/O,
// no clock — `checkedAt` and every measured report are passed in by the caller.

import type { PerfFinding, PerfReport } from '../perf/types'
import { CATEGORY_WEIGHTS, auditScore } from './score'
import type { AuditFinding, AuditReport, CategoryScore } from './types'

/**
 * One site's full audit, assembled from each category's own report. Only `performance` exists so
 * far; `dns`, `ssl`, and `domain` are added by later phases. `performance` is null when the page
 * could not be measured at all, which leaves the audit with no performance category rather than a
 * score of zero.
 * @since 0.2.0
 */
export function auditReportOf(
    url: string,
    checkedAt: string,
    performance: PerfReport | null,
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

    return { url, checkedAt, findings, score: auditScore(categories), performance }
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

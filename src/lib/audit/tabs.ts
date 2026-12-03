// Turns an audit report into the tab row the report page renders: one entry per category actually
// scored, in the fixed order the tool always shows them. Pure — no component is rendered here, and
// `tests/auditTabs.test.ts` exercises this with plain values alone.

import { gradeOf } from './score'
import type { AuditCategory, AuditReport, Grade } from './types'

const ORDER: AuditCategory[] = ['security', 'performance', 'seo', 'dns', 'ssl', 'domain']

const LABEL: Record<AuditCategory, string> = {
    security: 'Security',
    performance: 'Performance',
    seo: 'SEO',
    dns: 'DNS Lookup',
    ssl: 'SSL Scanner',
    domain: 'Domain expiration',
}

/**
 * One category tab, as the report page's tab row reads it.
 * @since 0.2.0
 */
export type AuditTab = {
    category: AuditCategory
    label: string
    score: number | null
    grade: Grade | null
    findings: number
}

/**
 * One tab per category the report actually scored, in the fixed order security, performance, seo,
 * dns, ssl, domain. A category with no `CategoryScore` entry (not yet audited) is skipped.
 * @since 0.2.0
 */
export function auditTabs(report: AuditReport): AuditTab[] {
    return ORDER.flatMap((category) => {
        const categoryScore = report.score.categories.find((c) => c.category === category)
        if (categoryScore === undefined) return []
        return [
            {
                category,
                label: LABEL[category],
                score: categoryScore.score,
                grade: categoryScore.score === null ? null : gradeOf(categoryScore.score),
                findings: report.findings.filter((finding) => finding.category === category).length,
            },
        ]
    })
}

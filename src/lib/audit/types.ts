// The site audit's domain types: the flat finding shape every category emits, the two scoring
// primitives, and the report they build together. Types only: this file touches no I/O and
// carries no runtime code.

import type { DnsRecords } from '../../server/dns'
import type { RdapRegistration } from '../../server/rdap'
import type { CertificateFacts } from '../../server/tls'
import type { PerfReport } from '../perf/types'

/**
 * The six categories the site audit scores and groups its findings by.
 * @since 0.2.0
 */
export type AuditCategory = 'security' | 'performance' | 'seo' | 'dns' | 'ssl' | 'domain'

/**
 * The letter grade a 0-100 score earns, shared by the audit's overall total and computed the same
 * way for every category.
 * @since 0.2.0
 */
export type Grade = 'A' | 'B' | 'C' | 'D' | 'F'

/**
 * One problem the audit found on one page, with its evidence and its fix. Every category emits
 * this shape, so the report is one list and the UI is one component.
 * @since 0.2.0
 */
export type AuditFinding = {
    id: string
    category: AuditCategory
    severity: 'critical' | 'warning' | 'info'
    pageUrl?: string
    title: string
    detail: string
    suggestion: string
}

/**
 * One category's subscore. `score` is null when the category could not be measured, and is then
 * excluded from the total's denominator rather than counted as 0 or 100.
 * @since 0.2.0
 */
export type CategoryScore = {
    category: AuditCategory
    score: number | null
    weight: number
    why: string
}

/**
 * The audit's overall score: a total and a grade over the categories that could be measured, or
 * both null when fewer than two were.
 * @since 0.2.0
 */
export type AuditScore = { total: number | null; grade: Grade | null; categories: CategoryScore[] }

/**
 * One site's full audit: every finding across its categories, the overall score, and each
 * category's own report where one exists. `performance`, `dns`, `ssl`, and `domain` carry their
 * category's raw evidence, for the panels that show it behind the score.
 * @since 0.2.0
 */
export type AuditReport = {
    url: string
    checkedAt: string
    findings: AuditFinding[]
    score: AuditScore
    performance: PerfReport | null
    dns: DnsRecords | null
    ssl: CertificateFacts | null
    domain: RdapRegistration | null
}

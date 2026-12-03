import type { AuditCategory, AuditFinding } from '../lib/audit/types'
import { FindingCard } from './Finding'

const CATEGORY_LABEL: Record<AuditCategory, string> = {
    security: 'Security',
    performance: 'Performance',
    seo: 'SEO',
    dns: 'DNS Lookup',
    ssl: 'SSL Scanner',
    domain: 'Domain expiration',
}

/**
 * One category's findings, worst first, already filtered to the active tab by the caller. No
 * filters and no paging: a one-page, one-category list is short by construction.
 * @since 0.2.0
 */
export function AuditFindingList({ findings }: { findings: AuditFinding[] }) {
    return (
        <section aria-label="Findings" className="flex flex-col gap-4">
            <p className="text-sm text-muted" aria-live="polite">
                {findings.length === 0
                    ? 'Nothing to fix on this page.'
                    : `${findings.length} ${findings.length === 1 ? 'finding' : 'findings'}`}
            </p>
            {findings.map((finding) => (
                <FindingCard
                    key={finding.id}
                    finding={{
                        severity: finding.severity,
                        label: CATEGORY_LABEL[finding.category],
                        pageUrl: finding.pageUrl,
                        title: finding.title,
                        detail: finding.detail,
                        suggestion: finding.suggestion,
                    }}
                />
            ))}
        </section>
    )
}

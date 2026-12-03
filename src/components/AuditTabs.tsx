import { Link } from '@tanstack/react-router'
import { auditTabs } from '../lib/audit/tabs'
import type { AuditCategory, AuditReport } from '../lib/audit/types'

/**
 * The audit's category row: links that write `?tab=<category>` on the report route, styled like
 * the comparison tool's filter links (`FindingList`'s `FilterLink`). Presentation only — `auditTabs`
 * computes which categories to show and in what order.
 * @since 0.2.0
 */
export function AuditTabs({
    auditId,
    report,
    active,
}: {
    auditId: string
    report: AuditReport
    active: AuditCategory
}) {
    return (
        <nav aria-label="Audit categories" className="flex flex-wrap gap-2 text-sm">
            {auditTabs(report).map((tab) => (
                <Link
                    key={tab.category}
                    to="/audit/$auditId"
                    params={{ auditId }}
                    search={(prev) => ({ ...prev, tab: tab.category })}
                    aria-current={tab.category === active ? 'true' : undefined}
                    className="rounded border border-rule px-3 py-1 text-ink aria-[current=true]:bg-ink aria-[current=true]:text-page"
                >
                    {tab.label} ({tab.findings})
                </Link>
            ))}
        </nav>
    )
}

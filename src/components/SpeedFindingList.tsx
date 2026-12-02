import type { PerfFinding } from '../lib/perf/types'
import { FindingCard } from './Finding'

const ASPECT_LABEL: Record<NonNullable<PerfFinding['aspect']>, string> = {
    server: 'Server',
    weight: 'Weight',
    delivery: 'Delivery',
    images: 'Images',
}

/**
 * The speed check's findings, worst first (`perfFindings` already orders them). No filters and no
 * paging: unlike the comparison tool's `FindingList`, this list is short by construction, so its
 * URL filters and 50-item batches would add nothing.
 * @since 0.2.0
 */
export function SpeedFindingList({ findings }: { findings: PerfFinding[] }) {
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
                        label: finding.aspect === null ? undefined : ASPECT_LABEL[finding.aspect],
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

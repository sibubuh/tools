import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { Finding } from '../lib/types'
import { FindingCard, siteLabel } from './Finding'

const CATEGORIES: { value: Finding['category']; label: string }[] = [
    { value: 'content', label: 'Content' },
    { value: 'url', label: 'Links' },
    { value: 'typo', label: 'Typos' },
    { value: 'seo', label: 'SEO' },
    { value: 'security', label: 'Security' },
]

const SEVERITIES: { value: Finding['severity']; label: string }[] = [
    { value: 'critical', label: 'Critical' },
    { value: 'warning', label: 'Warning' },
    { value: 'info', label: 'Info' },
]

// Cards are rendered in batches; "show more" adds one batch. Keeps the page light without a
// virtualization library.
const BATCH = 50

/**
 * The finding list. The category and severity filters are links, so the filter is in the URL. The
 * list shows a batch at a time, with "show more" for the rest.
 * @since 0.1.0
 */
export function FindingList({
    scanId,
    findings,
    category,
    severity,
}: {
    scanId: string
    findings: Finding[]
    category: Finding['category'] | undefined
    severity: Finding['severity'] | undefined
}) {
    const [shown, setShown] = useState(BATCH)
    const visible = findings.filter(
        (finding) =>
            (category === undefined || finding.category === category) &&
            (severity === undefined || finding.severity === severity),
    )
    return (
        <section aria-label="Findings" className="flex flex-col gap-4">
            <nav aria-label="Filter findings" className="flex flex-wrap gap-2 text-sm">
                <FilterLink
                    scanId={scanId}
                    label="All categories"
                    active={category === undefined}
                    patch={{ category: undefined }}
                />
                {CATEGORIES.map((item) => (
                    <FilterLink
                        key={item.value}
                        scanId={scanId}
                        label={item.label}
                        active={category === item.value}
                        patch={{ category: item.value }}
                    />
                ))}
            </nav>
            <nav aria-label="Filter by severity" className="flex flex-wrap gap-2 text-sm">
                <FilterLink
                    scanId={scanId}
                    label="Any severity"
                    active={severity === undefined}
                    patch={{ severity: undefined }}
                />
                {SEVERITIES.map((item) => (
                    <FilterLink
                        key={item.value}
                        scanId={scanId}
                        label={item.label}
                        active={severity === item.value}
                        patch={{ severity: item.value }}
                    />
                ))}
            </nav>
            <p className="text-sm text-muted" aria-live="polite">
                {visible.length} {visible.length === 1 ? 'finding' : 'findings'}
            </p>
            {visible.slice(0, shown).map((finding) => (
                <FindingCard
                    key={finding.id}
                    finding={{
                        severity: finding.severity,
                        label: siteLabel(finding.site),
                        pageUrl: finding.pageUrl,
                        title: finding.title,
                        detail: finding.detail,
                        suggestion: finding.suggestion,
                    }}
                />
            ))}
            {visible.length > shown ? (
                <button
                    type="button"
                    onClick={() => setShown((n) => n + BATCH)}
                    className="self-start rounded border border-rule bg-card px-4 py-2 text-sm text-ink"
                >
                    Show {Math.min(BATCH, visible.length - shown)} more
                </button>
            ) : null}
        </section>
    )
}

function FilterLink({
    scanId,
    label,
    active,
    patch,
}: {
    scanId: string
    label: string
    active: boolean
    patch: {
        category?: Finding['category'] | undefined
        severity?: Finding['severity'] | undefined
    }
}) {
    return (
        <Link
            to="/compare/$scanId"
            params={{ scanId }}
            search={(prev) => ({ ...prev, ...patch })}
            aria-current={active ? 'true' : undefined}
            className="rounded border border-rule px-3 py-1 text-ink aria-[current=true]:bg-ink aria-[current=true]:text-page"
        >
            {label}
        </Link>
    )
}

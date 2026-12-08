import type { PagePair } from '../lib/compare'
import type { Finding } from '../lib/types'

/**
 * The headline of a result: how many findings of each severity, how many page pairs matched, and
 * how alike the matched pages are on average.
 * @since 0.1.0
 */
export function ScoreHeader({ findings, pairs }: { findings: Finding[]; pairs: PagePair[] }) {
    const count = (severity: Finding['severity']) =>
        findings.filter((f) => f.severity === severity).length
    const average =
        pairs.length === 0
            ? null
            : pairs.reduce((sum, pair) => sum + pair.similarity, 0) / pairs.length
    return (
        <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <Stat label="Critical" value={count('critical')} tone="text-critical" />
            <Stat label="Warning" value={count('warning')} tone="text-warning" />
            <Stat label="Info" value={count('info')} tone="text-info" />
            <Stat label="Pages paired" value={pairs.length} tone="text-ink" />
            <Stat
                label="Average similarity"
                value={average === null ? '—' : `${Math.round(average * 100)}%`}
                tone="text-ink"
            />
        </section>
    )
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone: string }) {
    return (
        <div className="rounded-md bg-card p-4">
            <p className="text-label uppercase tracking-wide text-muted">{label}</p>
            {/* font-sans: this is a numeral, not prose — Lora's tabular figures were not tuned for
                the score tiles, so the count stays in Inter. */}
            <p className={`text-title font-sans tabular-nums mt-1 ${tone}`}>{value}</p>
        </div>
    )
}

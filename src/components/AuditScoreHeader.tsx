import type { AuditCategory, AuditScore, Grade } from '../lib/audit/types'

const CATEGORY_LABEL: Record<AuditCategory, string> = {
    security: 'Security',
    performance: 'Performance',
    seo: 'SEO',
    dns: 'DNS Lookup',
    ssl: 'SSL Scanner',
    domain: 'Domain expiration',
}

// Colour alone never carries the meaning here: the letter is what a reader judges by, colour only
// reinforces it. A and B read as good, C as a warning, D and F as critical.
const GRADE_TONE: Record<Grade, string> = {
    A: 'text-good',
    B: 'text-good',
    C: 'text-warning',
    D: 'text-critical',
    F: 'text-critical',
}

/**
 * The site audit's score headline: the overall total and its letter grade, and one row per
 * category naming its own 0-100 score. A category with no score yet shows why, from the
 * category's own `why` line.
 * @since 0.2.0
 */
export function AuditScoreHeader({ score }: { score: AuditScore }) {
    return (
        <section aria-label="Site audit score" className="flex flex-col gap-4">
            <header>
                <p className="text-xs uppercase tracking-wide text-muted">Site audit score</p>
                {score.total === null || score.grade === null ? (
                    <p className="mt-1 text-sm text-muted">
                        No score: fewer than two categories of this page could be measured.
                    </p>
                ) : (
                    <p className="mt-1 flex items-baseline gap-3">
                        <span className="text-4xl font-semibold text-ink">{score.total}</span>
                        <span className={`text-2xl font-semibold ${GRADE_TONE[score.grade]}`}>
                            {score.grade}
                        </span>
                    </p>
                )}
            </header>

            <ul className="flex flex-col gap-3">
                {score.categories.map((category) => (
                    <li key={category.category} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-ink">{CATEGORY_LABEL[category.category]}</span>
                            <span className="text-muted">
                                {category.score === null
                                    ? 'Not scored'
                                    : `${Math.round(category.score)}/100`}
                            </span>
                        </div>
                        {category.score === null ? (
                            <p className="text-xs text-muted">{category.why}</p>
                        ) : (
                            <div className="h-2 rounded bg-sunken">
                                <div
                                    className="h-2 rounded bg-ink"
                                    style={{ width: `${Math.round(category.score)}%` }}
                                />
                            </div>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    )
}

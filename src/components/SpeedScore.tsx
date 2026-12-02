import type { AspectScore, PerfGrade, PerfScore } from '../lib/perf/types'

const ASPECT_LABEL: Record<AspectScore['aspect'], string> = {
    server: 'Server response',
    weight: 'Page weight',
    delivery: 'Delivery',
    images: 'Images',
}

// Colour alone never carries the meaning here: the letter is what a reader judges by, colour only
// reinforces it. A and B read as good, C as a warning, D and F as critical.
const GRADE_TONE: Record<PerfGrade, string> = {
    A: 'text-good',
    B: 'text-good',
    C: 'text-warning',
    D: 'text-critical',
    F: 'text-critical',
}

/**
 * The delivery score's headline: the total and its grade, one bar per aspect, and the coverage
 * lines naming what could and could not be measured. Labelled "Delivery score", not "Performance
 * score": this check never renders the page, so it cannot carry the name a renderer's score would.
 * @since 0.2.0
 */
export function SpeedScore({ score }: { score: PerfScore }) {
    return (
        <section aria-label="Delivery score" className="flex flex-col gap-4">
            <header>
                <p className="text-xs uppercase tracking-wide text-muted">Delivery score</p>
                {score.total === null || score.grade === null ? (
                    <p className="mt-1 text-sm text-muted">
                        No score: fewer than two aspects of this page could be measured.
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
                {score.aspects.map((aspect) => (
                    <li key={aspect.aspect} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-ink">{ASPECT_LABEL[aspect.aspect]}</span>
                            <span className="text-muted">
                                {aspect.score === null
                                    ? 'Not scored'
                                    : `${Math.round(aspect.score)}/100`}
                            </span>
                        </div>
                        {aspect.score === null ? (
                            <p className="text-xs text-muted">{aspect.why}</p>
                        ) : (
                            <div className="h-2 rounded bg-sunken">
                                <div
                                    className="h-2 rounded bg-ink"
                                    style={{ width: `${Math.round(aspect.score)}%` }}
                                />
                            </div>
                        )}
                    </li>
                ))}
            </ul>

            <ul className="flex flex-col gap-1 text-sm text-muted">
                {score.coverage.map((line) => (
                    <li key={line}>{line}</li>
                ))}
            </ul>
        </section>
    )
}

import type { AspectScore, PerfScore } from '../lib/perf/types'

const ASPECT_LABEL: Record<AspectScore['aspect'], string> = {
    server: 'Server response',
    weight: 'Page weight',
    delivery: 'Delivery',
    images: 'Images',
}

/**
 * How the Performance score was reached: one bar per weighted aspect, then the coverage lines.
 *
 * The coverage lines are not decoration. An aspect with no score is excluded from the total rather
 * than counted as zero or full marks, and only these lines say which of the two silences it was:
 * a page with no images at all, or images that refused to be measured.
 * @since 0.2.0
 */
export function AspectBreakdown({ score }: { score: PerfScore }) {
    return (
        <section aria-label="How the performance score was reached" className="flex flex-col gap-4">
            <ul className="flex flex-col gap-3">
                {score.aspects.map((aspect) => (
                    <li key={aspect.aspect} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-sm tabular-nums">
                            <span className="text-ink">
                                {ASPECT_LABEL[aspect.aspect]}{' '}
                                <span className="text-muted">weight {aspect.weight}</span>
                            </span>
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

            <ul className="flex flex-col gap-1 text-xs text-muted">
                {score.coverage.map((line) => (
                    <li key={line}>{line}</li>
                ))}
            </ul>
        </section>
    )
}

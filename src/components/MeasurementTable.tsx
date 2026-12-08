import { formatBytes } from '../lib/perf/rules'
import type { PageMeasurement } from '../lib/perf/types'

/**
 * The raw measurement and the disclosure that keeps the delivery score honest: what was measured,
 * from where, and what this check cannot see at all. Printed on the report page, not only in
 * `docs/`, because a reader who never opens the docs should still see the limits of the number.
 * @since 0.2.0
 */
export function MeasurementTable({ measurement }: { measurement: PageMeasurement }) {
    const { document, budget, gaps } = measurement
    const referenced = budget.requested + budget.skipped

    return (
        <section aria-label="Measurement" className="flex flex-col gap-4">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
                <Fact label="Final address" value={document.finalUrl} mono />
                <Fact label="Status" value={String(document.status)} />
                <Fact label="Redirect hops" value={String(document.redirects.length)} />
                <Fact
                    label="Document time"
                    value={`${document.documentMs} ms (first request: ${document.coldMs} ms)`}
                />
                <Fact
                    label="Document size"
                    value={
                        document.transferBytes === null
                            ? 'unknown'
                            : formatBytes(document.transferBytes)
                    }
                />
                <Fact label="Encoding" value={document.encoding ?? 'none'} />
                <Fact
                    label="Assets measured"
                    value={`${budget.requested} of ${referenced} referenced`}
                />
            </dl>

            {gaps.length > 0 ? (
                <div className="flex flex-col gap-1">
                    <h3 className="text-heading text-ink">
                        {gaps.length} {gaps.length === 1 ? 'gap' : 'gaps'}
                    </h3>
                    <ul className="flex flex-col gap-1 text-sm text-muted">
                        {gaps.map((gap) => (
                            <li key={gap.url}>
                                <span className="font-mono break-all">{gap.url}</span>:{' '}
                                {gap.message}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}

            <div className="flex flex-col gap-1">
                <h3 className="text-heading text-ink">How to read this measurement</h3>
                <ol className="list-decimal flex flex-col gap-1 pl-5 text-sm text-muted">
                    <li>
                        Measured from this tool's server in one location. A visitor somewhere else
                        gets a different number.
                    </li>
                    <li>
                        The time includes DNS, the connection, every redirect, the server's work,
                        and downloading the whole HTML. It is not the server's own processing time.
                    </li>
                    <li>
                        It is the lowest of two warm requests, after one discarded warm-up. The
                        first request took {document.coldMs} ms.
                    </li>
                    <li>A CDN may have served the warm requests from a cache near this server.</li>
                    <li>
                        Page weight counts the document and the assets we could measure. Fonts,
                        video, and anything referenced only from CSS are not counted, so it is a
                        lower bound.
                    </li>
                </ol>
            </div>

            {/* rounded-lg, not rounded-xl: a dense fact box reads wrong at the full card radius. */}
            <div className="rounded-lg border border-rule bg-card p-3 text-sm">
                <p className="font-semibold text-ink">
                    This check reads what a page sends. It does not open the page in a browser.
                </p>
                <ul className="mt-2 list-disc flex flex-col gap-1 pl-5 text-muted">
                    <li>No LCP, CLS, or INP — every Core Web Vital needs a renderer.</li>
                    <li>Nothing a script builds after load.</li>
                    <li>No layout shift or anything visual.</li>
                    <li>No first byte separated from transfer.</li>
                    <li>Nothing a logged-in visitor sees.</li>
                </ul>
            </div>
        </section>
    )
}

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
    return (
        <div>
            <dt className="text-label uppercase tracking-wide text-muted">{label}</dt>
            <dd className={`text-ink tabular-nums ${mono ? 'break-all font-mono' : ''}`}>
                {value}
            </dd>
        </div>
    )
}

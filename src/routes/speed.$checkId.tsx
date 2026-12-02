import { Link, createFileRoute, useLoaderData } from '@tanstack/react-router'
import { MeasurementTable } from '../components/MeasurementTable'
import { ReportDownload } from '../components/ReportDownload'
import { SpeedFindingList } from '../components/SpeedFindingList'
import { SpeedScore } from '../components/SpeedScore'
import { getCheck, getCheckReport } from '../server/perf/check'

export const Route = createFileRoute('/speed/$checkId')({
    loader: async ({ params }) => getCheck({ data: { id: params.checkId } }),
    pendingComponent: () => <p className="p-6 text-sm text-muted">Reading the check…</p>,
    component: CheckPage,
})

function CheckPage() {
    const { checkId } = Route.useParams()
    const check = useLoaderData({ from: '/speed/$checkId' })

    if (check === null) {
        return (
            <main className="mx-auto flex max-w-xl flex-col gap-3 p-6">
                <h1 className="text-xl font-semibold text-ink">
                    This check is unknown or has expired.
                </h1>
                <p className="text-sm text-muted">
                    Results are kept for an hour. Run the check again.
                </p>
                <Link to="/speed" className="underline text-ink">
                    Check another page
                </Link>
            </main>
        )
    }

    // A page we could not read is not a slow page: never a grade, never a score, never an F.
    if (!check.ok) {
        return (
            <main className="mx-auto flex max-w-xl flex-col gap-3 p-6">
                <h1 className="text-xl font-semibold text-ink">The page could not be read</h1>
                <p className="break-all font-mono text-sm text-ink">{check.url}</p>
                <p className="text-sm text-muted">{check.message}</p>
                <Link to="/speed" className="underline text-ink">
                    Check another page
                </Link>
            </main>
        )
    }

    return (
        <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
            <header className="flex flex-col gap-1">
                <Link to="/speed" className="text-sm text-muted underline">
                    New check
                </Link>
                <h1 className="break-all text-2xl font-semibold text-ink">{check.url}</h1>
                <ReportDownload id={checkId} fetchReport={getCheckReport} />
            </header>

            <SpeedScore score={check.report.score} />

            <section aria-labelledby="measurement-heading" className="flex flex-col gap-3">
                <h2 id="measurement-heading" className="text-lg font-semibold text-ink">
                    Measurement
                </h2>
                <MeasurementTable measurement={check.report.measurement} />
            </section>

            <section aria-labelledby="findings-heading" className="flex flex-col gap-3">
                <h2 id="findings-heading" className="text-lg font-semibold text-ink">
                    Findings
                </h2>
                <SpeedFindingList findings={check.report.findings} />
            </section>
        </main>
    )
}

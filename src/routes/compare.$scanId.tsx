import { Link, createFileRoute, useLoaderData } from '@tanstack/react-router'
import { z } from 'zod'
import { FindingList } from '../components/FindingList'
import { PairDiff } from '../components/PairDiff'
import { ReportDownload } from '../components/ReportDownload'
import { PairTable } from '../components/PairTable'
import { ScoreHeader } from '../components/ScoreHeader'
import { SecurityMatrix } from '../components/SecurityMatrix'
import { SiteSummary } from '../components/SiteSummary'
import { getPairDiff, getReport, getScan } from '../server/scan'

// The URL holds the scan id (in the path), and the category, severity, and chosen pair (here).
// A value that does not parse is dropped, not an error.
const searchSchema = z.object({
    category: z.enum(['content', 'url', 'typo', 'seo', 'security']).optional().catch(undefined),
    severity: z.enum(['critical', 'warning', 'info']).optional().catch(undefined),
    pair: z.number().int().min(0).optional().catch(undefined),
})

export const Route = createFileRoute('/compare/$scanId')({
    validateSearch: searchSchema,
    loaderDeps: ({ search }) => ({ pair: search.pair }),
    loader: async ({ params, deps }) => {
        const scan = await getScan({ data: { id: params.scanId } })
        if (scan === null) return { scan: null, diff: null }
        const diff =
            deps.pair === undefined
                ? null
                : await getPairDiff({ data: { id: params.scanId, index: deps.pair } })
        return { scan, diff }
    },
    pendingComponent: () => <p className="p-6 text-sm text-muted">Loading the scan…</p>,
    component: ScanPage,
})

function ScanPage() {
    const { scanId } = Route.useParams()
    const { category, severity, pair } = Route.useSearch()
    const { scan, diff } = useLoaderData({ from: '/compare/$scanId' })

    if (scan === null) {
        return (
            <main className="mx-auto flex max-w-xl flex-col gap-3 p-6">
                <h1 className="text-xl font-semibold text-ink">
                    This scan is unknown or has expired.
                </h1>
                <p className="text-sm text-muted">
                    Results are kept for an hour. Run the scan again.
                </p>
                <Link to="/compare" className="underline text-ink">
                    Start a new scan
                </Link>
            </main>
        )
    }

    return (
        <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
            <header className="flex flex-col gap-1">
                <Link to="/compare" className="text-sm text-muted underline">
                    New scan
                </Link>
                <h1 className="text-2xl font-semibold text-ink">
                    {scan.sites.a.label} and {scan.sites.b.label}
                </h1>
                <p className="text-sm text-muted">
                    Paired by {scan.match === 'strict' ? 'path' : 'title'}; up to {scan.maxPages}{' '}
                    pages per site.
                </p>
                <ReportDownload id={scanId} fetchReport={getReport} />
            </header>

            <ScoreHeader findings={scan.findings} pairs={scan.pairs} />

            <section aria-label="Sites" className="grid gap-4 md:grid-cols-2">
                <SiteSummary title="Site A" tone="text-site-a" site={scan.sites.a} />
                <SiteSummary title="Site B" tone="text-site-b" site={scan.sites.b} />
            </section>

            <section aria-labelledby="pairs-heading" className="flex flex-col gap-3">
                <h2 id="pairs-heading" className="text-lg font-semibold text-ink">
                    Pages
                </h2>
                <PairTable scanId={scanId} pairs={scan.pairs} selected={pair} />
                {diff ? (
                    <div className="flex flex-col gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                            Word diff: removed text is struck through, added text is underlined.
                        </h3>
                        <PairDiff segments={diff.segments} truncated={diff.truncated} />
                    </div>
                ) : null}
            </section>

            <section aria-labelledby="security-heading" className="flex flex-col gap-3">
                <h2 id="security-heading" className="text-lg font-semibold text-ink">
                    Security checks
                </h2>
                <SecurityMatrix
                    findings={scan.findings}
                    read={{ a: scan.sites.a.securityRead, b: scan.sites.b.securityRead }}
                />
            </section>

            <section aria-labelledby="findings-heading" className="flex flex-col gap-3">
                <h2 id="findings-heading" className="text-lg font-semibold text-ink">
                    Findings
                </h2>
                <FindingList
                    scanId={scanId}
                    findings={scan.findings}
                    category={category}
                    severity={severity}
                />
            </section>
        </main>
    )
}

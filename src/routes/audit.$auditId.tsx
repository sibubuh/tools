import { Link, createFileRoute, useLoaderData } from '@tanstack/react-router'
import { z } from 'zod'
import { AspectBreakdown } from '../components/AspectBreakdown'
import { AuditFindingList } from '../components/AuditFindingList'
import { AuditScoreHeader } from '../components/AuditScoreHeader'
import { AuditTabs } from '../components/AuditTabs'
import { CertificatePanel } from '../components/CertificatePanel'
import { DnsRecordTable } from '../components/DnsRecordTable'
import { MeasurementTable } from '../components/MeasurementTable'
import { RegistrationPanel } from '../components/RegistrationPanel'
import { ReportDownload } from '../components/ReportDownload'
import { CATEGORY_LABEL } from '../lib/audit/tabs'
import { getAudit, getAuditReport } from '../server/audit/run'

// The URL holds the audit id (in the path) and the active tab (here). An unknown `?tab=` value
// falls back to Performance rather than erroring, since only its category is audited so far.
const searchSchema = z.object({
    tab: z.enum(['security', 'performance', 'seo', 'dns', 'ssl', 'domain']).catch('performance'),
})

export const Route = createFileRoute('/audit/$auditId')({
    validateSearch: searchSchema,
    loader: async ({ params }) => getAudit({ data: { id: params.auditId } }),
    pendingComponent: () => <p className="p-6 text-sm text-muted">Reading the audit…</p>,
    component: AuditPage,
})

function AuditPage() {
    const { auditId } = Route.useParams()
    const { tab } = Route.useSearch()
    const audit = useLoaderData({ from: '/audit/$auditId' })

    if (audit === null) {
        return (
            <main className="mx-auto flex max-w-xl flex-col gap-3 p-6">
                <h1 className="text-xl font-semibold text-ink">
                    This audit is unknown or has expired.
                </h1>
                <p className="text-sm text-muted">
                    Results are kept for an hour. Run the audit again.
                </p>
                <Link to="/audit" className="underline text-ink">
                    Audit another page
                </Link>
            </main>
        )
    }

    // A page we could not read is not a failing page: never a grade, never a score, never an F.
    if (!audit.ok) {
        return (
            <main className="mx-auto flex max-w-xl flex-col gap-3 p-6">
                <h1 className="text-xl font-semibold text-ink">The page could not be read</h1>
                <p className="break-all font-mono text-sm text-ink">{audit.url}</p>
                <p className="text-sm text-muted">{audit.message}</p>
                <Link to="/audit" className="underline text-ink">
                    Audit another page
                </Link>
            </main>
        )
    }

    const { report } = audit
    const findings = report.findings.filter((finding) => finding.category === tab)
    // A category nobody has audited yet must not borrow the wording of a clean pass. Only a
    // category carrying a score was actually looked at.
    const audited = report.score.categories.some((category) => category.category === tab)

    return (
        <main className="mx-auto flex max-w-5xl flex-col gap-8 p-6">
            <header className="flex flex-col gap-1">
                <Link to="/audit" className="text-sm text-muted underline">
                    New audit
                </Link>
                <h1 className="break-all text-2xl font-semibold text-ink">{report.url}</h1>
                <ReportDownload id={auditId} fetchReport={getAuditReport} />
            </header>

            <AuditScoreHeader score={report.score} />

            <AuditTabs auditId={auditId} report={report} active={tab} />

            {tab === 'performance' && report.performance !== null ? (
                <>
                    <section aria-labelledby="breakdown-heading" className="flex flex-col gap-3">
                        <h2 id="breakdown-heading" className="text-lg font-semibold text-ink">
                            How this score was reached
                        </h2>
                        <AspectBreakdown score={report.performance.score} />
                    </section>

                    <section aria-labelledby="measurement-heading" className="flex flex-col gap-3">
                        <h2 id="measurement-heading" className="text-lg font-semibold text-ink">
                            Measurement
                        </h2>
                        <MeasurementTable measurement={report.performance.measurement} />
                    </section>
                </>
            ) : null}

            {tab === 'dns' && report.dns !== null ? (
                <section aria-labelledby="dns-heading" className="flex flex-col gap-3">
                    <h2 id="dns-heading" className="text-lg font-semibold text-ink">
                        Records
                    </h2>
                    <DnsRecordTable records={report.dns} />
                </section>
            ) : null}

            {tab === 'ssl' && report.ssl !== null ? (
                <section aria-labelledby="ssl-heading" className="flex flex-col gap-3">
                    <h2 id="ssl-heading" className="text-lg font-semibold text-ink">
                        Certificate
                    </h2>
                    <CertificatePanel facts={report.ssl} />
                </section>
            ) : null}

            {tab === 'domain' && report.domain !== null ? (
                <section aria-labelledby="domain-heading" className="flex flex-col gap-3">
                    <h2 id="domain-heading" className="text-lg font-semibold text-ink">
                        Registration
                    </h2>
                    <RegistrationPanel registration={report.domain} />
                </section>
            ) : null}

            <section aria-labelledby="findings-heading" className="flex flex-col gap-3">
                <h2 id="findings-heading" className="text-lg font-semibold text-ink">
                    Findings
                </h2>
                {audited ? (
                    <AuditFindingList findings={findings} />
                ) : (
                    <p className="text-sm text-muted">
                        This page was not checked for {CATEGORY_LABEL[tab]}. Nothing here is a pass.
                    </p>
                )}
            </section>
        </main>
    )
}

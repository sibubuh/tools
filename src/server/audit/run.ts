// The site audit's server functions: run an audit, read a held audit, read its report. Each
// validates its input with zod as its first step, as scan.ts does: a server function is a public
// endpoint whatever the form does. The authorization is refused in the schema, so a request without
// it never reaches the network.

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { auditReportOf } from '../../lib/audit'
import type { AuditReport } from '../../lib/audit/types'
import { reportOf } from '../../lib/perf'
import { toPerfJson, toPerfMarkdown } from '../../lib/perf/report'
import { createFetcher } from '../http'
import { measurePage } from '../perf/measure'
import { type HeldAudit, heldAudit, holdAudit } from '../store'

const auditInput = z.object({
    url: z.url({ protocol: /^https?$/ }),
    authorized: z.literal(true, {
        error: 'The audit is refused until the owner confirms they are authorized to audit this site.',
    }),
})

/**
 * What the report page reads for one held audit: the page it audited and, on success, its full
 * report. A discriminated union, so a page that could not be read carries no score at all.
 * @since 0.2.0
 */
export type AuditView =
    | { id: string; url: string; createdAt: string; ok: true; report: AuditReport }
    | { id: string; url: string; createdAt: string; ok: false; message: string }

/**
 * Audits one page and holds the result. Returns the id; the report page reads it with `getAudit`.
 * Never throws: a document that could not be read at all is held as a failed audit, not a score of
 * zero.
 * @since 0.2.0
 */
export const runAudit = createServerFn({ method: 'POST' })
    .validator(auditInput)
    .handler(async ({ data }) => ({ id: holdAudit(await audit(data.url)) }))

/**
 * A held audit by id, as the report page reads it. Null when it is unknown or has expired.
 * @since 0.2.0
 */
export const getAudit = createServerFn({ method: 'GET' })
    .validator(z.object({ id: z.uuid() }))
    .handler(async ({ data }): Promise<AuditView | null> => {
        const held = heldAudit(data.id)
        return held === null ? null : viewOf(held)
    })

/**
 * A held audit's report as a downloadable file: Markdown or JSON. Null when the audit is unknown,
 * has expired, or never produced a report (the document could not be read at all). The file is the
 * performance category's own report; phase 8 generalises it to all six categories.
 * @since 0.2.0
 */
export const getAuditReport = createServerFn({ method: 'GET' })
    .validator(z.object({ id: z.uuid(), format: z.enum(['md', 'json']) }))
    .handler(async ({ data }): Promise<{ filename: string; type: string; body: string } | null> => {
        const held = heldAudit(data.id)
        if (held === null || !held.ok) return null
        const performance = held.report.performance
        if (performance === null) return null
        const name = data.id.slice(0, 8)
        return data.format === 'json'
            ? {
                  filename: `sibubuh-audit-${name}.json`,
                  type: 'application/json',
                  body: toPerfJson(performance),
              }
            : {
                  filename: `sibubuh-audit-${name}.md`,
                  type: 'text/markdown',
                  body: toPerfMarkdown(performance),
              }
    })

// One fresh fetcher per audit: an audit is one site, and today's budget (the performance
// measurement alone) is well inside the network boundary on its own, with no other scan or audit
// to share slots with.
async function audit(
    url: string,
): Promise<
    { url: string; ok: true; report: AuditReport } | { url: string; ok: false; message: string }
> {
    const outcome = await measurePage(createFetcher(), url)
    if (!outcome.ok) return { url, ok: false, message: outcome.message }
    const performance = reportOf(outcome.measurement)
    return {
        url,
        ok: true,
        report: auditReportOf(url, outcome.measurement.measuredAt, performance),
    }
}

function viewOf(held: HeldAudit): AuditView {
    const createdAt = new Date(held.createdAt).toISOString()
    return held.ok
        ? { id: held.id, url: held.url, createdAt, ok: true, report: held.report }
        : { id: held.id, url: held.url, createdAt, ok: false, message: held.message }
}

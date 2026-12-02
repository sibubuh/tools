// The speed check's server functions: run a check, read a held check, read its report. Each
// validates its input with zod as its first step, as scan.ts does: a server function is a public
// endpoint whatever the form does. The authorization is refused in the schema, so a request without
// it never reaches the network.

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { reportOf } from '../../lib/perf'
import { toPerfJson, toPerfMarkdown } from '../../lib/perf/report'
import type { PerfReport } from '../../lib/perf/types'
import { createFetcher } from '../http'
import { type HeldCheck, heldCheck, holdCheck } from '../store'
import { measurePage } from './measure'

const checkInput = z.object({
    url: z.url({ protocol: /^https?$/ }),
    authorized: z.literal(true, {
        error: 'The check is refused until the owner confirms they are authorized to check this site.',
    }),
})

/**
 * What the report page reads for one held check: the page it measured and, on success, its full
 * report. A discriminated union, so a page that could not be measured carries no score at all.
 * @since 0.2.0
 */
export type CheckView =
    | { id: string; url: string; createdAt: string; ok: true; report: PerfReport }
    | { id: string; url: string; createdAt: string; ok: false; message: string }

/**
 * Measures one page and holds the result. Returns the id; the report page reads it with
 * `getCheck`. Never throws: a document that could not be read at all is held as a failed check, not
 * a score of zero.
 * @since 0.2.0
 */
export const runCheck = createServerFn({ method: 'POST' })
    .validator(checkInput)
    .handler(async ({ data }) => ({ id: holdCheck(await measure(data.url)) }))

/**
 * A held check by id, as the report page reads it. Null when it is unknown or has expired.
 * @since 0.2.0
 */
export const getCheck = createServerFn({ method: 'GET' })
    .validator(z.object({ id: z.uuid() }))
    .handler(async ({ data }): Promise<CheckView | null> => {
        const held = heldCheck(data.id)
        return held === null ? null : viewOf(held)
    })

/**
 * A held check's report as a downloadable file: Markdown or JSON. Null when the check is unknown,
 * has expired, or never produced a report (the document could not be read at all).
 * @since 0.2.0
 */
export const getCheckReport = createServerFn({ method: 'GET' })
    .validator(z.object({ id: z.uuid(), format: z.enum(['md', 'json']) }))
    .handler(async ({ data }): Promise<{ filename: string; type: string; body: string } | null> => {
        const held = heldCheck(data.id)
        if (held === null || !held.ok) return null
        const name = data.id.slice(0, 8)
        return data.format === 'json'
            ? {
                  filename: `sibubuh-speed-${name}.json`,
                  type: 'application/json',
                  body: toPerfJson(held.report),
              }
            : {
                  filename: `sibubuh-speed-${name}.md`,
                  type: 'text/markdown',
                  body: toPerfMarkdown(held.report),
              }
    })

// One fresh fetcher per check: a check is one site, and 27 requests at a concurrency of 6 is well
// inside the network boundary on its own, with no other scan or check to share slots with.
async function measure(
    url: string,
): Promise<
    { url: string; ok: true; report: PerfReport } | { url: string; ok: false; message: string }
> {
    const outcome = await measurePage(createFetcher(), url)
    return outcome.ok
        ? { url, ok: true, report: reportOf(outcome.measurement) }
        : { url, ok: false, message: outcome.message }
}

function viewOf(held: HeldCheck): CheckView {
    const createdAt = new Date(held.createdAt).toISOString()
    return held.ok
        ? { id: held.id, url: held.url, createdAt, ok: true, report: held.report }
        : { id: held.id, url: held.url, createdAt, ok: false, message: held.message }
}

// The speed check's own report, pure. `inline` and `fenced` are reused from `src/lib/report.ts`;
// the document structure here is written fresh, since that module's `toMarkdown` is shaped for two
// compared sites and is not a fit for one measured page.

import { fenced, inline } from '../report'
import type { PerfReport } from './types'

const SEVERITY = { critical: 'Critical', warning: 'Warning', info: 'Info' } as const

/**
 * One page's delivery report as Markdown: the score, the grade, each aspect's subscore and
 * coverage line, every finding with its suggestion, and the timing disclosure that keeps the score
 * honest. Scanned text is escaped outside a block and quoted evidence is fenced, the same rule
 * `src/lib/report.ts` applies to a scan report.
 * @since 0.2.0
 */
export function toPerfMarkdown(report: PerfReport): string {
    const { measurement, findings, score } = report
    const lines: string[] = []

    lines.push(`# Delivery check: ${inline(measurement.requestedUrl)}`, '')
    lines.push(`Measured ${inline(measurement.measuredAt)}.`, '')
    lines.push(
        score.total === null
            ? 'No score: fewer than two aspects of this page could be measured.'
            : `Delivery score: ${score.total}/100 (${score.grade}).`,
        '',
    )

    lines.push('## Aspects', '')
    for (const aspect of score.aspects) {
        const value = aspect.score === null ? 'not measured' : `${Math.round(aspect.score)}/100`
        lines.push(`- ${aspect.aspect}: ${value} (weight ${aspect.weight}). ${inline(aspect.why)}`)
    }
    lines.push('')

    lines.push('## Coverage', '')
    for (const line of score.coverage) lines.push(`- ${inline(line)}`)
    lines.push('')

    lines.push(`## Findings (${findings.length})`, '')
    if (findings.length === 0) {
        lines.push('None.', '')
    } else {
        for (const finding of findings) {
            lines.push(
                `### ${SEVERITY[finding.severity]}: ${inline(finding.title)}`,
                '',
                `Aspect: ${finding.aspect ?? 'none scored'}.${
                    finding.pageUrl === undefined ? '' : ` Page: ${inline(finding.pageUrl)}.`
                }`,
                '',
                'Evidence:',
                '',
                fenced(finding.detail),
                '',
                `Suggestion: ${inline(finding.suggestion)}`,
                '',
            )
        }
    }

    lines.push('## What this measurement means', '')
    lines.push(
        '- Measured from one server in one location; a reader elsewhere may see a different time.',
        '- The document time includes DNS, the connection, every redirect, and the full HTML download, so it is not the server’s own processing time alone.',
        '- It is the lowest of two warm samples, after a discarded warm-up request that is never scored.',
        `- The page went through ${measurement.document.redirects.length} redirect(s) before this check reached it; a chain cannot be priced hop by hop.`,
        '- A CDN may have answered some of these requests from an edge location rather than the origin server.',
    )

    return `${lines.join('\n')}\n`
}

/**
 * One page's delivery report as JSON. Field values are data, so nothing needs escaping.
 * @since 0.2.0
 */
export function toPerfJson(report: PerfReport): string {
    return `${JSON.stringify(report, null, 2)}\n`
}

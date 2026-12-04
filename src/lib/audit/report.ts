// The site audit's own report, grouped by category rather than flattened into one list: the
// overall score, then one section per category, each either measured (its score, weight, and
// findings) or stated as not checked. Pure, reusing `inline` and `fenced` from `src/lib/report.ts`
// for the same escaping a scan report applies to scanned text.

import { fenced, inline } from '../report'
import { CATEGORY_LABEL } from './tabs'
import type { AuditCategory, AuditFinding, AuditReport } from './types'

const SEVERITY = { critical: 'Critical', warning: 'Warning', info: 'Info' } as const
const ALL_CATEGORIES: AuditCategory[] = ['security', 'performance', 'seo', 'dns', 'ssl', 'domain']

/**
 * One category's place in the report: its score, weight, and findings when the audit measured it,
 * or a marker that it was not checked at all. A category never goes missing from this list the way
 * it can from `AuditScore.categories` — an unmeasured one is still here, explicitly unmeasured,
 * so a reader can never mistake its absence for a clean pass.
 * @since 0.2.0
 */
export type CategoryReport =
    | {
          category: AuditCategory
          measured: true
          score: number | null
          weight: number
          why: string
          findings: AuditFinding[]
      }
    | { category: AuditCategory; measured: false }

/**
 * Every one of the six categories, in the fixed tab order, each read off `report.score.categories`
 * and `report.findings` when the audit measured it. `toAuditMarkdown` and `toAuditJson` both build
 * on this, so the two formats can never disagree about which categories were checked.
 * @since 0.2.0
 */
export function categoryReportsOf(report: AuditReport): CategoryReport[] {
    return ALL_CATEGORIES.map((category) => {
        const score = report.score.categories.find((entry) => entry.category === category)
        if (score === undefined) return { category, measured: false }
        return {
            category,
            measured: true,
            score: score.score,
            weight: score.weight,
            why: score.why,
            findings: report.findings.filter((finding) => finding.category === category),
        }
    })
}

/**
 * The audit's report as Markdown: the overall score, then one section per category. A measured
 * category carries its own score and weight, then every finding inside it; an unmeasured one reads
 * "Not checked", never a silent gap and never a score of 0.
 * @since 0.2.0
 */
export function toAuditMarkdown(report: AuditReport): string {
    const lines: string[] = []
    lines.push(`# Site audit: ${inline(report.url)}`, '')
    lines.push(`Checked ${inline(report.checkedAt)}.`, '')
    lines.push(
        report.score.total === null
            ? 'No overall score: fewer than two categories could be measured.'
            : `Overall score: ${report.score.total}/100 (${report.score.grade}).`,
        '',
    )

    for (const category of categoryReportsOf(report)) {
        lines.push(`## ${CATEGORY_LABEL[category.category]}`, '')
        if (!category.measured) {
            lines.push('Not checked. Nothing here is a pass.', '')
            continue
        }
        lines.push(
            `${category.score === null ? 'Not scored' : `${Math.round(category.score)}/100`} (weight ${category.weight}). ${inline(category.why)}`,
            '',
        )
        if (category.findings.length === 0) {
            lines.push('No findings.', '')
            continue
        }
        for (const finding of category.findings) {
            lines.push(`### ${SEVERITY[finding.severity]}: ${inline(finding.title)}`, '')
            if (finding.pageUrl !== undefined) lines.push(`Page: ${inline(finding.pageUrl)}.`, '')
            lines.push(
                'Evidence:',
                '',
                fenced(finding.detail),
                '',
                `Suggestion: ${inline(finding.suggestion)}`,
                '',
            )
        }
    }

    return `${lines.join('\n')}\n`
}

/**
 * The audit's report as JSON: the overall score and grade, and the six categories from
 * `categoryReportsOf`. Field values are data, so nothing needs escaping.
 * @since 0.2.0
 */
export function toAuditJson(report: AuditReport): string {
    return `${JSON.stringify(
        {
            url: report.url,
            checkedAt: report.checkedAt,
            score: report.score.total,
            grade: report.score.grade,
            categories: categoryReportsOf(report),
        },
        null,
        2,
    )}\n`
}

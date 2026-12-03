// The audit's score arithmetic: the deduction scale a rule-check category uses, the letter grade
// every category shares, and the weighted total across categories. Pure, deterministic, and
// clock-free, the way `src/lib/perf/score.ts` scores one measured page.

import type { AuditCategory, AuditFinding, AuditScore, CategoryScore, Grade } from './types'

/**
 * How much each category contributes to the total, before an unmeasured category is excluded and
 * the rest re-normalised.
 * @since 0.2.0
 */
export const CATEGORY_WEIGHTS: Record<AuditCategory, number> = {
    security: 25,
    performance: 25,
    seo: 20,
    ssl: 15,
    dns: 10,
    domain: 5,
}

/**
 * A rule-check category's score from its findings alone: 100 minus 25 per critical finding, 10 per
 * warning, 3 per info, floored at 0. The only place these three numbers appear. Every category but
 * performance scores this way; performance is measured in milliseconds and bytes instead, and
 * keeps its own measurement-based ramp.
 * @since 0.2.0
 */
export function scoreFromFindings(findings: AuditFinding[]): number {
    const deduction = findings.reduce((sum, finding) => {
        const cost = finding.severity === 'critical' ? 25 : finding.severity === 'warning' ? 10 : 3
        return sum + cost
    }, 0)
    return Math.max(0, 100 - deduction)
}

/**
 * The letter band a rounded score falls into: A 90-100, B 80-89, C 70-79, D 60-69, F 0-59.
 * @since 0.2.0
 */
export function gradeOf(score: number): Grade {
    if (score >= 90) return 'A'
    if (score >= 80) return 'B'
    if (score >= 70) return 'C'
    if (score >= 60) return 'D'
    return 'F'
}

/**
 * The audit's overall score: a total and a grade over the categories that could be measured,
 * weighted and rounded once. A category with no score is excluded from the denominator, never
 * counted as 0 or 100. Fewer than two measured categories leaves both `total` and `grade` null,
 * the same floor the delivery check already applied to its own aspects.
 * @since 0.2.0
 */
export function auditScore(categories: CategoryScore[]): AuditScore {
    const measured = categories.filter(
        (category): category is CategoryScore & { score: number } => category.score !== null,
    )
    if (measured.length < 2) {
        return { total: null, grade: null, categories }
    }
    const totalWeight = measured.reduce((sum, category) => sum + category.weight, 0)
    const weightedSum = measured.reduce(
        (sum, category) => sum + category.score * category.weight,
        0,
    )
    const total = Math.round(weightedSum / totalWeight)
    return { total, grade: gradeOf(total), categories }
}

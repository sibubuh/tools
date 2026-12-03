import { describe, expect, it } from 'vitest'
import { auditScore, gradeOf, scoreFromFindings } from '../src/lib/audit/score'
import type { AuditFinding, CategoryScore } from '../src/lib/audit/types'

function findingOf(severity: AuditFinding['severity']): AuditFinding {
    return {
        id: `seo.thin-page.${severity}`,
        category: 'seo',
        severity,
        title: 'Hogwarts School of Witchcraft and Wizardry has almost no text',
        detail: 'The page has 12 words.',
        suggestion: 'Add real content to the page, or remove it from the sitemap.',
    }
}

describe('scoreFromFindings', () => {
    it('is 100 at zero findings', () => {
        expect(scoreFromFindings([])).toBe(100)
    })

    it('deducts 25 for a critical, 10 for a warning, 3 for an info', () => {
        expect(
            scoreFromFindings([findingOf('critical'), findingOf('warning'), findingOf('info')]),
        ).toBe(100 - 25 - 10 - 3)
    })

    it('deducts per finding with many of each severity', () => {
        const findings = [
            ...Array.from({ length: 2 }, () => findingOf('critical')),
            ...Array.from({ length: 3 }, () => findingOf('warning')),
            ...Array.from({ length: 4 }, () => findingOf('info')),
        ]
        expect(scoreFromFindings(findings)).toBe(100 - 2 * 25 - 3 * 10 - 4 * 3)
    })

    it('floors at 0 rather than going negative', () => {
        const findings = Array.from({ length: 10 }, () => findingOf('critical'))
        expect(scoreFromFindings(findings)).toBe(0)
    })
})

describe('gradeOf', () => {
    it('bands every edge', () => {
        expect(gradeOf(59)).toBe('F')
        expect(gradeOf(60)).toBe('D')
        expect(gradeOf(69)).toBe('D')
        expect(gradeOf(70)).toBe('C')
        expect(gradeOf(79)).toBe('C')
        expect(gradeOf(80)).toBe('B')
        expect(gradeOf(89)).toBe('B')
        expect(gradeOf(90)).toBe('A')
        expect(gradeOf(100)).toBe('A')
    })
})

describe('auditScore', () => {
    it('leaves total and grade null with one category measured', () => {
        const categories: CategoryScore[] = [
            { category: 'performance', score: 90, weight: 25, why: 'Scored from the measurement.' },
        ]
        const score = auditScore(categories)
        expect(score.total).toBeNull()
        expect(score.grade).toBeNull()
        expect(score.categories).toBe(categories)
    })

    it('weights two measured categories into one total and grade', () => {
        const categories: CategoryScore[] = [
            { category: 'performance', score: 90, weight: 25, why: 'Scored from the measurement.' },
            { category: 'seo', score: 70, weight: 20, why: 'Scored from the findings.' },
        ]
        const score = auditScore(categories)
        const expectedTotal = Math.round((90 * 25 + 70 * 20) / (25 + 20))
        expect(score.total).toBe(expectedTotal)
        expect(score.grade).toBe(gradeOf(expectedTotal))
    })

    it('excludes an unmeasured category from the denominator rather than scoring it 0 or 100', () => {
        const measuredOnly = auditScore([
            { category: 'performance', score: 80, weight: 25, why: 'Scored from the measurement.' },
            { category: 'seo', score: 80, weight: 20, why: 'Scored from the findings.' },
        ])
        const withGap = auditScore([
            { category: 'performance', score: 80, weight: 25, why: 'Scored from the measurement.' },
            { category: 'seo', score: 80, weight: 20, why: 'Scored from the findings.' },
            { category: 'dns', score: null, weight: 10, why: 'DNS Lookup is not audited yet.' },
        ])
        expect(withGap.total).toBe(measuredOnly.total)
    })
})

// The site audit's grouped report. Scanned text is hostile input, so the Markdown tests read the
// output the way a renderer would: the lines outside a fenced block must be the report's own, the
// way tests/report.test.ts checks the comparison tool's report.

import { describe, expect, it } from 'vitest'
import { categoryReportsOf, toAuditJson, toAuditMarkdown } from '../src/lib/audit/report'
import type { AuditFinding, AuditReport } from '../src/lib/audit/types'

const URL = 'https://hogwarts.test/great-hall'

// The lines a renderer shows as text: everything outside a fenced block.
function outsideFences(markdown: string): string[] {
    const out: string[] = []
    let fence: string | null = null
    for (const line of markdown.split('\n')) {
        const open = /^(`{3,})$/.exec(line)
        if (fence === null && open) fence = open[1] ?? null
        else if (fence !== null && line === fence) fence = null
        else if (fence === null) out.push(line)
    }
    return out
}

function finding(overrides: Partial<AuditFinding> = {}): AuditFinding {
    return {
        id: 'seo.h1-count.hogwarts',
        category: 'seo',
        severity: 'info',
        title: 'The Great Hall has more than one top-level heading',
        detail: 'Two <h1> elements were found.',
        suggestion: 'Keep one <h1> per page.',
        ...overrides,
    }
}

function reportOf(overrides: Partial<AuditReport> = {}): AuditReport {
    return {
        url: URL,
        checkedAt: '2026-12-04T10:00:00+07:00',
        findings: [],
        score: { total: null, grade: null, categories: [] },
        performance: null,
        dns: null,
        ssl: null,
        domain: null,
        ...overrides,
    }
}

describe('categoryReportsOf', () => {
    it('lists all six categories, in the fixed tab order, measured or not', () => {
        const report = reportOf({
            score: {
                total: 88,
                grade: 'B',
                categories: [
                    {
                        category: 'performance',
                        score: 90,
                        weight: 25,
                        why: 'Scored from the measurement.',
                    },
                    { category: 'seo', score: 85, weight: 20, why: 'Scored from the findings.' },
                ],
            },
            findings: [finding()],
        })
        const categories = categoryReportsOf(report)
        expect(categories.map((c) => c.category)).toEqual([
            'security',
            'performance',
            'seo',
            'dns',
            'ssl',
            'domain',
        ])
        expect(categories.find((c) => c.category === 'security')).toEqual({
            category: 'security',
            measured: false,
        })
        const seo = categories.find((c) => c.category === 'seo')
        expect(seo?.measured).toBe(true)
        if (seo?.measured !== true) return
        expect(seo.findings).toEqual([finding()])
    })
})

describe('toAuditMarkdown', () => {
    it('escapes a hostile finding title outside a block, and fences its evidence untouched', () => {
        const report = reportOf({
            score: {
                total: null,
                grade: null,
                categories: [
                    { category: 'seo', score: 97, weight: 20, why: 'Scored from the findings.' },
                ],
            },
            findings: [
                finding({
                    title: '<script>alert(1)</script>',
                    detail: '<script>alert(1)</script> found in the markup',
                }),
            ],
        })
        const md = toAuditMarkdown(report)

        const outside = outsideFences(md)
        expect(outside.some((line) => line.includes('<script>alert(1)</script>'))).toBe(false)
        expect(md).toContain('\\<script\\>alert(1)\\</script\\>')
        const fenced = md.match(/```\n([\s\S]*?)\n```/)?.[1] ?? ''
        expect(fenced).toContain('<script>alert(1)</script> found in the markup')
    })

    it('reads an unmeasured category as "Not checked", never a silent gap', () => {
        const md = toAuditMarkdown(reportOf())
        expect(md).toContain('## Security')
        expect(md).toContain('Not checked. Nothing here is a pass.')
    })

    it('says so when fewer than two categories could be measured', () => {
        const report = reportOf({
            score: {
                total: null,
                grade: null,
                categories: [
                    {
                        category: 'performance',
                        score: 90,
                        weight: 25,
                        why: 'Scored from the measurement.',
                    },
                ],
            },
        })
        expect(toAuditMarkdown(report)).toContain('No overall score: fewer than two categories')
    })

    it('says so when a measured category has no findings', () => {
        const report = reportOf({
            score: {
                total: null,
                grade: null,
                categories: [
                    { category: 'dns', score: 100, weight: 10, why: 'Scored from the findings.' },
                ],
            },
        })
        expect(toAuditMarkdown(report)).toContain('No findings.')
    })
})

describe('toAuditJson', () => {
    it('round-trips the overall score and every category, measured or not', () => {
        const report = reportOf({
            score: {
                total: 72,
                grade: 'C',
                categories: [
                    {
                        category: 'performance',
                        score: 90,
                        weight: 25,
                        why: 'Scored from the measurement.',
                    },
                ],
            },
        })
        const json = toAuditJson(report)
        expect(json.endsWith('\n')).toBe(true)
        const parsed = JSON.parse(json)
        expect(parsed.score).toBe(72)
        expect(parsed.grade).toBe('C')
        expect(parsed.categories).toEqual(categoryReportsOf(report))
    })
})

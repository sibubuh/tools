// `auditTabs` is a pure function over plain values: this suite runs in node, with no jsdom, and no
// component is ever rendered.

import { describe, expect, it } from 'vitest'
import { auditTabs } from '../src/lib/audit/tabs'
import type { AuditFinding, AuditReport, CategoryScore } from '../src/lib/audit/types'

function findingOf(category: AuditFinding['category'], id: string): AuditFinding {
    return {
        id,
        category,
        severity: 'info',
        title: 'Gringotts Wizarding Bank has a finding',
        detail: 'Evidence quoted from the page.',
        suggestion: 'A concrete fix.',
    }
}

function reportOf(categories: CategoryScore[], findings: AuditFinding[] = []): AuditReport {
    return {
        url: 'https://gringotts.test/vault-713',
        checkedAt: '2026-12-03T10:00:00+07:00',
        findings,
        score: { total: null, grade: null, categories },
        performance: null,
        dns: null,
        ssl: null,
        domain: null,
    }
}

describe('auditTabs', () => {
    it('orders tabs security, performance, seo, dns, ssl, domain regardless of input order', () => {
        const report = reportOf([
            { category: 'domain', score: 90, weight: 5, why: 'Scored.' },
            { category: 'security', score: 80, weight: 25, why: 'Scored.' },
            { category: 'ssl', score: 70, weight: 15, why: 'Scored.' },
        ])
        expect(auditTabs(report).map((tab) => tab.category)).toEqual(['security', 'ssl', 'domain'])
    })

    it('skips a category absent from the score', () => {
        const report = reportOf([
            { category: 'performance', score: 85, weight: 25, why: 'Scored.' },
        ])
        const tabs = auditTabs(report)
        expect(tabs).toHaveLength(1)
        expect(tabs[0]?.category).toBe('performance')
    })

    it('counts findings per category', () => {
        const report = reportOf(
            [
                { category: 'security', score: 100, weight: 25, why: 'Scored.' },
                { category: 'seo', score: 90, weight: 20, why: 'Scored.' },
            ],
            [
                findingOf('security', 'security.headers.1'),
                findingOf('security', 'security.headers.2'),
                findingOf('seo', 'seo.h1-count.1'),
            ],
        )
        const tabs = auditTabs(report)
        expect(tabs.find((tab) => tab.category === 'security')?.findings).toBe(2)
        expect(tabs.find((tab) => tab.category === 'seo')?.findings).toBe(1)
    })

    it('carries a grade for a measured category and null for an unmeasured one', () => {
        const report = reportOf([
            { category: 'performance', score: 95, weight: 25, why: 'Scored.' },
            { category: 'dns', score: null, weight: 10, why: 'DNS Lookup is not audited yet.' },
        ])
        const tabs = auditTabs(report)
        expect(tabs.find((tab) => tab.category === 'performance')?.grade).toBe('A')
        expect(tabs.find((tab) => tab.category === 'dns')?.grade).toBeNull()
    })
})

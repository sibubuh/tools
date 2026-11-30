import { describe, expect, it } from 'vitest'
import { chromeLinks, badStatus, deadEnd, duplicatePaths } from '../src/lib/compare/url'
import { live, record } from './support/pages'

const NAV = ['https://hogwarts.test/', 'https://hogwarts.test/owls/']

describe('chromeLinks', () => {
    it('counts a link on at least half the pages, and on three or more, as chrome', () => {
        const pages = [
            record('/a/', 'x', [...NAV]),
            record('/b/', 'x', [...NAV]),
            record('/c/', 'x', [...NAV, 'https://hogwarts.test/c-only/']),
            record('/d/', 'x', ['https://hogwarts.test/d-only/']),
        ]
        expect([...chromeLinks(pages)].sort()).toEqual([...NAV].sort())
    })

    it('finds no chrome on a two-page site, where a repeat proves nothing', () => {
        const pages = [record('/a/', 'x', [...NAV]), record('/b/', 'x', [...NAV])]
        expect(chromeLinks(pages).size).toBe(0)
    })
})

describe('duplicatePaths', () => {
    it('reports two pages that are one path once case and slash are ignored, as one finding', () => {
        const pages = [record('/About', 'x'), record('/about/', 'x'), record('/owls/', 'x')]
        const findings = duplicatePaths(pages, 'a')
        expect(findings).toHaveLength(1)
        expect(findings[0]).toMatchObject({
            category: 'url',
            site: 'a',
            title: 'Pages share one path',
        })
        expect(findings[0]?.detail).toContain('https://hogwarts.test/About')
        expect(findings[0]?.detail).toContain('https://hogwarts.test/about/')
    })

    it('reports nothing when every path is its own', () => {
        expect(duplicatePaths([record('/a/', 'x'), record('/b/', 'x')], 'b')).toEqual([])
    })
})

describe('deadEnd', () => {
    it('flags a page whose only links are site chrome', () => {
        const chrome = new Set(NAV)
        const page = record('/owls/', 'x', [...NAV])
        expect(deadEnd(page, 'a', chrome)).toMatchObject({
            title: 'Page links nowhere else on the site',
            severity: 'info',
            id: 'url.dead-end.a.owls_',
        })
    })

    it('does not flag a page that links onward to a page of its own', () => {
        const chrome = new Set(NAV)
        const page = record('/owls/', 'x', [...NAV, 'https://hogwarts.test/post-office/'])
        expect(deadEnd(page, 'a', chrome)).toBeNull()
    })
})

describe('badStatus', () => {
    it('is a warning for a 404, and critical for a 500', () => {
        expect(badStatus({ ...live('/gone/', 'x'), status: 404 }, 'a')).toMatchObject({
            severity: 'warning',
            title: 'Page answered 404',
        })
        expect(badStatus({ ...live('/down/', 'x'), status: 500 }, 'b')).toMatchObject({
            severity: 'critical',
            site: 'b',
        })
    })

    it('reports nothing for a 200 page', () => {
        expect(badStatus(live('/ok/', 'x'), 'a')).toBeNull()
    })
})

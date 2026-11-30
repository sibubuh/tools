import { describe, expect, it } from 'vitest'
import { matchPages, pathKey } from '../src/lib/compare/match'
import type { PageRef } from '../src/lib/types'

const page = (host: string, path: string, title: string): PageRef => ({
    url: `https://${host}${path}`,
    path,
    title,
    modifiedAt: null,
})

describe('matchPages, strict', () => {
    it('pairs pages whose paths match, whatever the host', () => {
        const a = [page('hogwarts.test', '/about/', 'About')]
        const b = [page('gringotts.test', '/about/', 'Tentang Kami')]
        const result = matchPages(a, b, 'strict')
        expect(result.pairs).toEqual([{ a: a[0], b: b[0] }])
        expect(result.onlyA).toEqual([])
        expect(result.onlyB).toEqual([])
    })

    it('reports a page with no counterpart on either side', () => {
        const a = [
            page('hogwarts.test', '/owls/', 'Owls'),
            page('hogwarts.test', '/brooms/', 'Brooms'),
        ]
        const b = [
            page('gringotts.test', '/owls/', 'Owls'),
            page('gringotts.test', '/vaults/', 'Vaults'),
        ]
        const result = matchPages(a, b, 'strict')
        expect(result.pairs).toHaveLength(1)
        expect(result.onlyA.map((p) => p.path)).toEqual(['/brooms/'])
        expect(result.onlyB.map((p) => p.path)).toEqual(['/vaults/'])
    })

    it('treats a trailing slash and letter case as the same path', () => {
        expect(pathKey('/About/')).toBe(pathKey('/about'))
        expect(pathKey('/a%C3%A9/')).toBe(pathKey('/aé'))
    })

    it('pairs each page once when a path repeats on one side', () => {
        const a = [page('hogwarts.test', '/news/', 'One'), page('hogwarts.test', '/News', 'Two')]
        const b = [page('gringotts.test', '/news/', 'Only')]
        const result = matchPages(a, b, 'strict')
        expect(result.pairs).toHaveLength(1)
        expect(result.onlyA).toHaveLength(1)
        expect(result.onlyB).toEqual([])
    })

    it('handles zero pages on one side', () => {
        const a = [page('hogwarts.test', '/about/', 'About')]
        const result = matchPages(a, [], 'strict')
        expect(result.pairs).toEqual([])
        expect(result.onlyA).toEqual(a)
    })
})

describe('matchPages, fuzzy', () => {
    it('pairs pages whose titles are alike, though the paths differ', () => {
        const a = [page('hogwarts.test', '/owl-post/', 'Owl Post Delays')]
        const b = [page('gringotts.test', '/post-burung-hantu/', 'Owl Post Delays Explained')]
        const result = matchPages(a, b, 'fuzzy')
        expect(result.pairs).toHaveLength(1)
    })

    it('does not pair pages whose titles share too little', () => {
        const a = [page('hogwarts.test', '/owls/', 'Owl Post')]
        const b = [page('gringotts.test', '/vaults/', 'Vault Keys')]
        const result = matchPages(a, b, 'fuzzy')
        expect(result.pairs).toEqual([])
        expect(result.onlyA).toHaveLength(1)
        expect(result.onlyB).toHaveLength(1)
    })

    it('pairs two pages with the same title to two different pages, not one', () => {
        const a = [page('hogwarts.test', '/a/', 'Contact'), page('hogwarts.test', '/b/', 'Contact')]
        const b = [page('gringotts.test', '/x/', 'Contact')]
        const result = matchPages(a, b, 'fuzzy')
        expect(result.pairs).toHaveLength(1)
        expect(result.onlyA).toHaveLength(1)
    })

    it('does not pair a page with an empty title', () => {
        const a = [page('hogwarts.test', '/a/', '')]
        const b = [page('gringotts.test', '/a/', '')]
        expect(matchPages(a, b, 'fuzzy').pairs).toEqual([])
    })

    it('gives the same pairs whatever order the inventory arrived in', () => {
        const a = [
            page('hogwarts.test', '/a/', 'Owl Post'),
            page('hogwarts.test', '/b/', 'Owl Posts'),
        ]
        const b = [page('gringotts.test', '/x/', 'Owl Post Office')]
        const forward = matchPages(a, b, 'fuzzy').pairs.map((p) => p.a.url)
        const backward = matchPages([...a].reverse(), b, 'fuzzy').pairs.map((p) => p.a.url)
        expect(backward).toEqual(forward)
    })
})

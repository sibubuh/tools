// Pairs the pages of two sites. Pure: it sees only the inventories it is handed.
// Strict pairs by path, for staging against production; fuzzy pairs by title, for two different sites.

import type { MatchMode, PageRef } from '../types'

/**
 * The title similarity a fuzzy pair needs. Dice over title bigrams, so a reworded title still pairs.
 * @since 0.1.0
 */
export const FUZZY_THRESHOLD = 0.6

export type MatchResult<T extends PageRef = PageRef> = {
    pairs: { a: T; b: T }[]
    onlyA: T[]
    onlyB: T[]
}

/**
 * Pairs the pages of site A with the pages of site B. Each page pairs at most once.
 * @since 0.1.0
 */
export function matchPages<T extends PageRef>(a: T[], b: T[], mode: MatchMode): MatchResult<T> {
    return mode === 'strict' ? byPath(a, b) : byTitle(a, b)
}

/**
 * The key a strict pair is matched on: the path, percent-decoded, normalised, lower-case, with no
 * trailing slash. `/About/` and `/about` pair; `/a%C3%A9` and `/aé` pair.
 * @since 0.1.0
 */
export function pathKey(path: string): string {
    let decoded: string
    try {
        decoded = decodeURIComponent(path)
    } catch {
        decoded = path
    }
    return decoded.normalize('NFC').toLowerCase().replace(/\/+$/, '') || '/'
}

function byPath<T extends PageRef>(a: T[], b: T[]): MatchResult<T> {
    const open = new Map<string, T[]>()
    for (const page of b) {
        const key = pathKey(page.path)
        open.set(key, [...(open.get(key) ?? []), page])
    }
    const pairs: MatchResult<T>['pairs'] = []
    const onlyA: T[] = []
    for (const page of a) {
        const other = open.get(pathKey(page.path))?.shift()
        if (other) pairs.push({ a: page, b: other })
        else onlyA.push(page)
    }
    const paired = new Set(pairs.map((pair) => pair.b))
    return { pairs, onlyA, onlyB: b.filter((page) => !paired.has(page)) }
}

function byTitle<T extends PageRef>(a: T[], b: T[]): MatchResult<T> {
    const bigramsA = a.map((page) => bigrams(titleKey(page.title)))
    const bigramsB = b.map((page) => bigrams(titleKey(page.title)))
    // Every candidate pair above the threshold, best first. Ties break on the URLs, so the
    // result does not depend on the order the inventory arrived in.
    const candidates: { score: number; i: number; j: number }[] = []
    for (const [i, x] of bigramsA.entries()) {
        for (const [j, y] of bigramsB.entries()) {
            const score = dice(x, y)
            if (score >= FUZZY_THRESHOLD) candidates.push({ score, i, j })
        }
    }
    candidates.sort(
        (p, q) => q.score - p.score || compareUrls(a[p.i], a[q.i]) || compareUrls(b[p.j], b[q.j]),
    )
    const usedA = new Set<number>()
    const usedB = new Set<number>()
    const pairs: MatchResult<T>['pairs'] = []
    for (const { i, j } of candidates) {
        if (usedA.has(i) || usedB.has(j)) continue
        usedA.add(i)
        usedB.add(j)
        const pageA = a[i]
        const pageB = b[j]
        if (pageA && pageB) pairs.push({ a: pageA, b: pageB })
    }
    return {
        pairs,
        onlyA: a.filter((_, i) => !usedA.has(i)),
        onlyB: b.filter((_, j) => !usedB.has(j)),
    }
}

function compareUrls(p: PageRef | undefined, q: PageRef | undefined): number {
    return (p?.url ?? '').localeCompare(q?.url ?? '')
}

function titleKey(title: string): string {
    return title.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim()
}

function bigrams(text: string): Map<string, number> {
    const counts = new Map<string, number>()
    for (let i = 0; i < text.length - 1; i++) {
        const gram = text.slice(i, i + 2)
        counts.set(gram, (counts.get(gram) ?? 0) + 1)
    }
    return counts
}

// Dice coefficient over multisets of bigrams. A title with no bigram (empty, or one character)
// scores zero, so it never pairs by title.
function dice(x: Map<string, number>, y: Map<string, number>): number {
    let sizeX = 0
    let sizeY = 0
    let common = 0
    for (const [gram, count] of x) {
        sizeX += count
        common += Math.min(count, y.get(gram) ?? 0)
    }
    for (const count of y.values()) sizeY += count
    return sizeX + sizeY === 0 ? 0 : (2 * common) / (sizeX + sizeY)
}

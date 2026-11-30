// Content rules: what two matched pages say differently, which pages a site lacks, which pages
// are too thin to be a page. Pure.

import { diffWords } from 'diff'
import type { Finding, PageRecord, PageRef } from '../types'
import { pageSlug } from './names'

/**
 * A matched pair whose text is less alike than this is reported. A self-match is 1.
 * @since 0.1.0
 */
export const SIMILARITY_FLOOR = 0.9

/**
 * A page under this many words is thin: a placeholder, or a page with nothing on it.
 * @since 0.1.0
 */
export const THIN_WORDS = 50

// shortcut: the diff compares the first 20,000 words of each page, to bound the cost of a word
// diff on a 200,000-word page. Raise it when a long page's difference lies beyond the cap.
export const DIFF_WORD_CAP = 20_000

// Quoted evidence is cut at this many characters, so a finding stays one line.
const QUOTE = 80

/**
 * Word-level similarity of two bodies: 1 for identical text, 0 for nothing in common. The share of
 * words not on either side's diff, counted against both pages together.
 * @since 0.1.0
 */
export function similarity(a: string, b: string): number {
    const x = firstWords(a)
    const y = firstWords(b)
    const total = wordCount(x) + wordCount(y)
    if (total === 0) return 1
    let changed = 0
    for (const part of diffWords(x, y)) {
        if (part.added || part.removed) changed += wordCount(part.value)
    }
    return Math.round((1 - changed / total) * 10_000) / 10_000
}

/**
 * One run of a pair's text in the diff view: text on both sides, only on A (removed), or only on B
 * (added). Line breaks are kept, so a paragraph that changed still reads as one.
 * @since 0.1.0
 */
export type DiffSegment = { kind: 'same' | 'added' | 'removed'; text: string }

/**
 * The word diff of a matched pair as segments for the report's diff view. Compares the first
 * `DIFF_WORD_CAP` words, as `similarity` does.
 * @since 0.1.0
 */
export function diffSegments(a: string, b: string): DiffSegment[] {
    return diffWords(capWords(a), capWords(b)).map((part) => ({
        kind: part.added ? 'added' : part.removed ? 'removed' : 'same',
        text: part.value,
    }))
}

/**
 * The finding for a matched pair whose text falls under the floor, or null when it does not. The
 * detail quotes the first difference; the suggestion proposes the wording to copy across.
 * @since 0.1.0
 */
export function differs(a: PageRecord, b: PageRecord, score: number): Finding | null {
    if (score >= SIMILARITY_FLOOR) return null
    const { removed, added } = firstDifference(a.body.text, b.body.text)
    const pct = Math.round(score * 100)
    const suggestion =
        removed && added
            ? `On site B, replace "${added}" with "${removed}", or record the difference as intended.`
            : added
              ? `Remove "${added}" from site B, or add it to site A, or record the difference as intended.`
              : `Add "${removed}" to site B, or record the difference as intended.`
    return {
        id: `content.differs.${pageSlug(a.path)}`,
        category: 'content',
        severity: 'warning',
        site: 'both',
        pageUrl: a.url,
        title: 'Matched pages say different things',
        detail: `Similarity ${pct}%. Only on site A: "${removed || '(nothing)'}". Only on site B: "${added || '(nothing)'}".`,
        suggestion,
    }
}

/**
 * The finding for a page the site `missingOn` does not have, though the other site has it.
 * @since 0.1.0
 */
export function missing(page: PageRef, missingOn: 'a' | 'b', missingOrigin: string): Finding {
    const label = missingOn === 'a' ? 'A' : 'B'
    return {
        id: `content.missing.${missingOn}.${pageSlug(page.path)}`,
        category: 'content',
        severity: 'warning',
        site: missingOn,
        pageUrl: page.url,
        title: `Page is missing on site ${label}`,
        detail: `${page.path} is on the other site (${page.url}) but not on ${missingOrigin}.`,
        suggestion: `Publish ${page.path} on ${missingOrigin}, or record that the page is meant to be absent.`,
    }
}

/**
 * The finding for a page under the thin threshold, or null when the page has enough words.
 * @since 0.1.0
 */
export function thin(page: PageRecord, site: 'a' | 'b'): Finding | null {
    const words = page.body.wordCount
    if (words >= THIN_WORDS) return null
    return {
        id: `content.thin.${site}.${pageSlug(page.path)}`,
        category: 'content',
        severity: 'info',
        site,
        pageUrl: page.url,
        title: 'Page is thin',
        detail: `${page.path} has ${words} word(s); under ${THIN_WORDS}.`,
        suggestion:
            'Add the copy this page needs, or merge it into a page that carries it. A page this short is often a placeholder.',
    }
}

/**
 * The finding for a site that yielded no pages to compare. The other site's pages are then not
 * reported as missing.
 * @since 0.1.0
 */
export function emptySite(site: 'a' | 'b', origin: string): Finding {
    const label = site === 'a' ? 'A' : 'B'
    return {
        id: `content.empty.${site}`,
        category: 'content',
        severity: 'critical',
        site,
        title: `No pages were read on site ${label}`,
        detail: `${origin} yielded no pages, so there is nothing on it to compare.`,
        suggestion: `Read the errors of site ${label}'s scan, then scan it again once its pages are reachable.`,
    }
}

function firstWords(text: string): string {
    return text.split(/\s+/).filter(Boolean).slice(0, DIFF_WORD_CAP).join(' ')
}

/**
 * Whether a text is longer than `DIFF_WORD_CAP` words, so the diff and the similarity read only its start.
 * @since 0.1.0
 */
export function isOverDiffCap(text: string): boolean {
    return [...text.matchAll(/\S+/g)].length > DIFF_WORD_CAP
}

// Cuts at the end of the cap-th word, keeping the whitespace before it.
function capWords(text: string): string {
    const words = [...text.matchAll(/\S+/g)]
    const last = words[DIFF_WORD_CAP - 1]
    if (last === undefined || last.index === undefined) return text
    return text.slice(0, last.index + last[0].length)
}

function wordCount(text: string): number {
    return text.split(/\s+/).filter(Boolean).length
}

function firstDifference(a: string, b: string): { removed: string; added: string } {
    let removed = ''
    let added = ''
    for (const part of diffWords(firstWords(a), firstWords(b))) {
        if (part.removed && !removed) removed = quote(part.value)
        if (part.added && !added) added = quote(part.value)
        if (removed && added) break
    }
    return { removed, added }
}

function quote(text: string): string {
    const clean = text.replace(/\s+/g, ' ').trim()
    return clean.length > QUOTE ? `${clean.slice(0, QUOTE - 1)}…` : clean
}

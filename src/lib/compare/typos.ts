// Typo rules over a page's visible text. Heuristics, no dictionary and no model: each rule is
// written to fire rarely, because a false positive costs more trust than a missed typo
// (`PRODUCT.md`, "a low false-positive rate beats coverage"). Pure.
// Indonesian is the default: `issue-example.md` records the three misfires on Indonesian copy, and
// each rule here is shaped so that copy passes (`tests/typos.test.ts`).

import type { Finding } from '../types'
import { pageSlug } from './names'

type Rule = {
    id: string
    title: string
    // The match, and the phrase to put in its place.
    pattern: RegExp
    suggest: (match: string) => string
    // A match the rule lets through, for a phrase that is correct though it looks like a typo.
    allow?: (match: string) => boolean
}

// shortcut: spaced reduplication is a typo in most copy, but "sama sama" is a correct idiom. This
// list grows only from a real page the rule misreads; a dictionary is not a rule.
const SPACED_REDUPLICATION_OK = new Set(['sama sama'])

const RULES: Rule[] = [
    {
        // Spaces within one block only: a newline is a block boundary, and a heading's last word and
        // the next paragraph's first word are two blocks, not a doubled word. A hyphen joins
        // reduplication in Indonesian (`anak-anak`, `hati-hati`), so it does not match either.
        id: 'repeated-word',
        title: 'Word is repeated',
        pattern: /(?<!\p{L})(\p{L}{2,})[^\S\n]+\1(?!\p{L})/giu,
        suggest: (match) => `Keep one "${match.split(/\s+/)[0] ?? match}".`,
        allow: (match) => SPACED_REDUPLICATION_OK.has(match.toLowerCase().replace(/\s+/g, ' ')),
    },
    {
        // Placeholder copy a site ships by mistake. Each phrase is one a theme or a builder leaves.
        id: 'placeholder',
        title: 'Placeholder text is left on the page',
        pattern: /lorem ipsum|hello world!|sample page/giu,
        suggest: (match) => `Replace "${match}" with the page's real copy, or delete the page.`,
    },
]

// Between two letters, a comma, semicolon, `!` or `?` with no space after it is a missing space.
// A period is one only before a capital, so `hogwarts.test` (lower-case) is not flagged.
const MISSING_SPACE = /\p{L}{2,}(?:[,;!?]\p{L}{2,}|\.\p{Lu}\p{Ll}+)/gu

/**
 * The typo findings of one page's text: one finding per rule per page, quoting up to three
 * matches. An empty list means the text is clean by these heuristics.
 * @since 0.1.0
 */
export function typoFindings(
    text: string,
    pageUrl: string,
    pagePath: string,
    site: 'a' | 'b',
): Finding[] {
    const findings: Finding[] = []
    for (const rule of RULES) {
        const hits = matchesOf(text, rule.pattern).filter((hit) => !rule.allow?.(hit))
        if (hits.length > 0)
            findings.push(
                finding(
                    rule.id,
                    rule.title,
                    hits,
                    rule.suggest(hits[0] ?? ''),
                    pageUrl,
                    pagePath,
                    site,
                ),
            )
    }
    // Missing spacing is checked token by token, so decimals (`Rp1.500.000`, `3,5`), URLs, and
    // e-mail addresses (which carry digits or a `@`) never reach the pattern.
    const spacing = text
        .split(/\s+/)
        .filter((token) => !/[\d@/\\:]/.test(token))
        .flatMap((token) => matchesOf(token, MISSING_SPACE))
    if (spacing.length > 0) {
        findings.push(
            finding(
                'missing-space',
                'Space is missing after punctuation',
                spacing,
                `Put a space after the punctuation in "${spacing[0]}".`,
                pageUrl,
                pagePath,
                site,
            ),
        )
    }
    return findings
}

function matchesOf(text: string, pattern: RegExp): string[] {
    return [...text.matchAll(pattern)].map((m) => m[0])
}

function finding(
    rule: string,
    title: string,
    hits: string[],
    suggestion: string,
    pageUrl: string,
    pagePath: string,
    site: 'a' | 'b',
): Finding {
    const quoted = hits
        .slice(0, 3)
        .map((hit) => `"${hit}"`)
        .join(', ')
    const more = hits.length > 3 ? ` and ${hits.length - 3} more` : ''
    return {
        id: `typo.${rule}.${site}.${pageSlug(pagePath)}`,
        category: 'typo',
        severity: 'warning',
        site,
        pageUrl,
        title,
        detail: `Found ${quoted}${more} in the page text.`,
        suggestion,
    }
}

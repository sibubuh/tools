import type { Finding } from './types'

/**
 * What a report says about the scan it came from. The caller supplies the labels and the time, so
 * this module reads no clock and no state.
 * @since 0.1.0
 */
export type ReportMeta = { siteA: string; siteB: string; createdAt: string }

const SEVERITY = { critical: 'Critical', warning: 'Warning', info: 'Info' } as const

// What opens emphasis, a link, code, or markup in the middle of a line. A line here never starts
// with scanned text, so line-start syntax (`#`, `-`, `1.`) cannot occur; a dot or a dash is text.
const SPECIAL = /[\\`*_[\]<>~&]/g

/**
 * Text outside a code block. Scanned words (a title, a page address, a suggestion quoting the site)
 * are escaped and joined onto one line, so they cannot open markup or break the structure.
 * @since 0.1.0
 */
export function inline(text: string): string {
    return text.replace(/\s+/g, ' ').trim().replace(SPECIAL, '\\$&')
}

/**
 * Quoted evidence, as a fenced block. The fence is one backtick longer than the longest run inside
 * the quote, so no line of the quote can close it. Inside a block nothing is markup.
 * @since 0.1.0
 */
export function fenced(text: string): string {
    const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map((run) => run[0].length))
    const fence = '`'.repeat(Math.max(3, longest + 1))
    return `${fence}\n${text}\n${fence}`
}

/**
 * The findings as a Markdown document: one section per finding, the evidence quoted in a block.
 * @since 0.1.0
 */
export function toMarkdown(findings: Finding[], meta: ReportMeta): string {
    const site = (value: Finding['site']) =>
        value === 'a' ? inline(meta.siteA) : value === 'b' ? inline(meta.siteB) : 'Both sites'
    const sections = findings.map((finding) => {
        const lines = [
            `## ${SEVERITY[finding.severity]}: ${inline(finding.title)}`,
            '',
            `Category: ${finding.category}. Site: ${site(finding.site)}.${
                finding.pageUrl === undefined ? '' : ` Page: ${inline(finding.pageUrl)}.`
            }`,
            '',
            'Evidence:',
            '',
            fenced(finding.detail),
            '',
            `Suggestion: ${inline(finding.suggestion)}`,
        ]
        return lines.join('\n')
    })
    const head = [
        `# Scan report: ${inline(meta.siteA)} and ${inline(meta.siteB)}`,
        '',
        `Created ${inline(meta.createdAt)}. ${findings.length} ${
            findings.length === 1 ? 'finding' : 'findings'
        }.`,
    ]
    return `${[...head, ...sections.flatMap((section) => ['', section])].join('\n')}\n`
}

/**
 * The findings as JSON. Field values are data, so nothing needs escaping.
 * @since 0.1.0
 */
export function toJson(findings: Finding[]): string {
    return `${JSON.stringify(findings, null, 2)}\n`
}

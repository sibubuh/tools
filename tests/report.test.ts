// The report is a Markdown file that editors render. Scanned text is hostile input, so these tests
// read the output the way a renderer would: the lines outside a code block must be the report's own.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Finding } from '../src/lib/types'
import { fenced, inline, toJson, toMarkdown } from '../src/lib/report'

const meta = {
    siteA: 'https://hogwarts.test',
    siteB: 'https://gringotts.test',
    createdAt: '2026-11-30T09:00:00.000Z',
}

// The fixture is the home page of a site the security checks read: real markup, with a secret in it.
const hostile = readFileSync(
    join(import.meta.dirname, 'fixtures/hogwarts.test/security/home-leaks.html'),
    'utf8',
)

function finding(overrides: Partial<Finding>): Finding {
    return {
        id: 'content.differs.owl-post',
        category: 'content',
        severity: 'warning',
        site: 'a',
        pageUrl: 'https://hogwarts.test/owl-post/',
        title: 'Matched pages say different things',
        detail: 'Owls were late.',
        suggestion: 'Align the copy.',
        ...overrides,
    }
}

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

describe('inline', () => {
    it('escapes markup, so a scanned title cannot open a tag or a link', () => {
        const text = inline('<script>alert(1)</script> [go](javascript:alert(1))')
        expect(text).not.toContain('<script>')
        expect(text).toContain('\\<script\\>')
        // The link cannot form: its `]` is escaped. A parenthesis is not syntax on its own.
        expect(text).toContain('\\[go\\](javascript:alert(1))')
    })

    it('joins a multi-line value onto one line', () => {
        expect(inline('first\n# second')).toBe('first # second')
    })

    it('leaves ordinary punctuation alone', () => {
        expect(inline('127.0.0.1 on 2026-11-30, v1.2 (beta)!')).toBe(
            '127.0.0.1 on 2026-11-30, v1.2 (beta)!',
        )
    })
})

describe('fenced', () => {
    it('uses a fence longer than any backtick run in the quote', () => {
        const block = fenced('before ``` after')
        expect(block.startsWith('````\n')).toBe(true)
        expect(block.endsWith('\n````')).toBe(true)
    })

    it('uses three backticks when the quote has none', () => {
        expect(fenced('plain').startsWith('```\n')).toBe(true)
    })
})

describe('toMarkdown', () => {
    it('keeps a hostile fixture quoted, and its heading and fence inside the block', () => {
        const detail = `${hostile}\n\`\`\`\n# Injected heading\n<img src=x onerror=alert(1)>`
        const md = toMarkdown([finding({ detail, title: 'Leaked <b>secret</b>' })], meta)
        const outside = outsideFences(md)

        expect(outside).not.toContain('# Injected heading')
        expect(outside.some((line) => line.includes('<img'))).toBe(false)
        expect(md).toContain('\\<b\\>secret\\</b\\>')
        expect(md).toContain('# Injected heading')
    })

    it('states the count, the sites, and each finding under its severity', () => {
        const md = toMarkdown(
            [finding({ severity: 'critical', site: 'b' }), finding({ id: 'x', site: 'both' })],
            meta,
        )
        expect(md.split('\n')[0]).toBe(
            '# Scan report: https://hogwarts.test and https://gringotts.test',
        )
        expect(md).toContain('2 findings.')
        expect(md).toContain('## Critical: Matched pages say different things')
        expect(md).toContain('Site: https://gringotts.test.')
        expect(md).toContain('Site: Both sites.')
    })

    it('says so when there are no findings', () => {
        expect(toMarkdown([], meta)).toContain('0 findings.')
    })
})

describe('toJson', () => {
    it('is the findings as data, with a final newline', () => {
        const findings = [finding({ detail: '<script>no</script>' })]
        const json = toJson(findings)
        expect(json.endsWith('\n')).toBe(true)
        expect(JSON.parse(json)).toEqual(findings)
    })
})

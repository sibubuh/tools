// Two rules that hold across the whole tree, not one module: scanned HTML is never rendered as
// markup, and only the fetch layer makes requests.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(import.meta.dirname, '..')

function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) return sourceFiles(path)
        return /\.(ts|tsx)$/.test(name) ? [path] : []
    })
}

const files = sourceFiles(join(ROOT, 'src'))

// The text a citation could hide in: a whole-line comment, a comment after code, or a test name.
function text(line: string): string {
    if (/^\s*(\/\*|\*)/.test(line)) return line
    const comment = /(^|\s)(\/\/|\/\*).*$/.exec(line)?.[0]
    if (comment !== undefined) return comment
    return /\b(describe|it|test)(\.each\(.*?\))?\(/.test(line) ? line : ''
}

describe('the source tree', () => {
    it('reads files', () => {
        expect(files.length).toBeGreaterThan(10)
    })

    it('never renders markup from a string', () => {
        const hits = files.filter((file) =>
            readFileSync(file, 'utf8').includes('dangerouslySetInnerHTML'),
        )
        expect(hits.map((file) => relative(ROOT, file))).toEqual([])
    })

    it('cites no doc, plan, roadmap entry, or decision in a comment or a test name', () => {
        const citation = /\.md\b|plan-\d|roadmap-|\bD\d+\b|\bR-\d+\b|\(architecture|typescript\.md/
        const hits = [...files, ...sourceFiles(join(ROOT, 'tests'))].flatMap((file) =>
            readFileSync(file, 'utf8')
                .split('\n')
                .filter((line) => citation.test(text(line)))
                .map((line) => `${relative(ROOT, file)}: ${line.trim()}`),
        )
        expect(hits).toEqual([])
    })

    it('makes a request only in the fetch layer', () => {
        const hits = files
            .filter((file) => /\bfetch\s*\(/.test(readFileSync(file, 'utf8')))
            .map((file) => relative(ROOT, file))
        expect(hits).toEqual(['src/server/http.ts'])
    })

    it('opens a TLS connection only in the TLS layer', () => {
        const hits = files
            .filter((file) => readFileSync(file, 'utf8').includes('node:tls'))
            .map((file) => relative(ROOT, file))
        expect(hits).toEqual(['src/server/tls.ts'])
    })

    it('queries DNS records only in the fetch layer and the DNS layer', () => {
        const hits = files
            .filter((file) => readFileSync(file, 'utf8').includes('node:dns/promises'))
            .map((file) => relative(ROOT, file))
        expect(hits.sort()).toEqual(['src/server/dns.ts', 'src/server/http.ts'])
    })

    // A form here carries no `action` and no `name` on any field, so the browser's own submit is a
    // trap rather than a fallback: pressed before React attaches its handler, it navigates away and
    // throws away everything typed. Every submit control stays disabled until the handler exists.
    it('gates every submit control on the handler behind it being attached', () => {
        const hits = files
            .filter((file) => readFileSync(file, 'utf8').includes('type="submit"'))
            .filter((file) => !readFileSync(file, 'utf8').includes('useHydrated'))
            .map((file) => relative(ROOT, file))
        expect(hits).toEqual([])
    })

    it('names the off-site redirect opt-in only where it is wired up', () => {
        const hits = files
            .filter((file) => readFileSync(file, 'utf8').includes('followOffSiteRedirects'))
            .map((file) => relative(ROOT, file))
        expect(hits.sort()).toEqual([
            'src/lib/types.ts',
            'src/server/http.ts',
            'src/server/rdap.ts',
        ])
    })
})

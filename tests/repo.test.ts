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

    it('cites no doc, plan, roadmap entry, or decision in a comment', () => {
        const citation = /\.md\b|plan-\d|roadmap-|\bD\d+\b|\bR-\d+\b|\(architecture|typescript\.md/
        const hits = [...files, ...sourceFiles(join(ROOT, 'tests'))].flatMap((file) =>
            readFileSync(file, 'utf8')
                .split('\n')
                .filter((line) => /^\s*(\/\/|\/\*|\*)/.test(line) && citation.test(line))
                .map((line) => `${relative(ROOT, file)}: ${line.trim()}`),
        )
        expect(hits).toEqual([])
    })

    it('makes a request only in the fetch layer', () => {
        const hits = files
            .filter((file) => /(^|[^A-Za-z0-9_.])fetch\(/.test(readFileSync(file, 'utf8')))
            .map((file) => relative(ROOT, file))
        expect(hits).toEqual(['src/server/http.ts'])
    })
})

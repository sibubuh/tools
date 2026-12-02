// The speed check's own report. Scanned text is hostile input, so these tests read the Markdown
// the way a renderer would: the lines outside a fenced block must be the report's own, the way
// tests/report.test.ts checks the comparison tool's report.

import { describe, expect, it } from 'vitest'
import { reportOf } from '../src/lib/perf'
import { toPerfJson, toPerfMarkdown } from '../src/lib/perf/report'
import type {
    AssetMeasurement,
    AssetReference,
    DocumentMeasurement,
    MarkupFacts,
    PageMeasurement,
} from '../src/lib/perf/types'

const PAGE = 'https://hogwarts.test/great-hall'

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

const EMPTY_MARKUP: MarkupFacts = {
    references: [],
    referencedCount: 0,
    headStylesheets: 0,
    blockingHeadScripts: 0,
    heavyInlineHeadScripts: 0,
    images: { total: 0, lazy: 0, withDimensions: 0, withDataSrc: 0 },
}

function measurementOf(
    overrides: {
        document?: Partial<DocumentMeasurement>
        markup?: MarkupFacts | null
        assets?: AssetMeasurement[]
    } = {},
): PageMeasurement {
    const document: DocumentMeasurement = {
        requestedUrl: PAGE,
        finalUrl: PAGE,
        status: 200,
        redirects: [],
        headers: {},
        contentType: 'text/html; charset=utf-8',
        transferBytes: 5_000,
        decodedBytes: 5_000,
        encoding: 'gzip',
        coldMs: 450,
        warmMs: [400, 420],
        documentMs: 400,
        oversize: false,
        ...overrides.document,
    }
    const assets = overrides.assets ?? []
    return {
        requestedUrl: PAGE,
        measuredAt: '2026-12-02T10:00:00+07:00',
        document,
        markup: overrides.markup === undefined ? EMPTY_MARKUP : overrides.markup,
        assets,
        budget: { limit: 24, requested: assets.length, skipped: 0 },
        gaps: [],
    }
}

function brokenImage(url: string): AssetMeasurement {
    const reference: AssetReference = {
        url,
        kind: 'image',
        inHead: false,
        blocking: false,
        lazy: false,
        hasDimensions: false,
        modernSibling: false,
    }
    return {
        url,
        kind: 'image',
        method: 'HEAD',
        status: 404,
        failure: null,
        contentType: null,
        transferBytes: null,
        decodedBytes: null,
        encoding: null,
        cacheControl: null,
        versionedUrl: false,
        oversize: false,
        ms: 5,
        reference,
    }
}

describe('toPerfMarkdown', () => {
    it('escapes a hostile asset URL outside a block, and fences its evidence untouched', () => {
        const hostileUrl = 'https://hogwarts.test/<script>alert(1)</script>.jpg'
        const report = reportOf(measurementOf({ assets: [brokenImage(hostileUrl)] }))
        const md = toPerfMarkdown(report)

        const outside = outsideFences(md)
        expect(outside.some((line) => line.includes('<script>alert(1)</script>.jpg'))).toBe(false)
        expect(md).toContain('\\<script\\>alert(1)\\</script\\>.jpg')
        // Inside the fenced evidence block, the quote is carried exactly: the raw tag is there,
        // just inside the fence rather than outside it.
        const fenced = md.match(/```\n([\s\S]*?)\n```/)?.[1] ?? ''
        expect(fenced).toContain('<script>alert(1)</script>.jpg')
    })

    it('carries the timing disclosure and the coverage lines', () => {
        const md = toPerfMarkdown(reportOf(measurementOf()))
        expect(md).toContain('## What this measurement means')
        expect(md).toContain('lowest of two warm samples')
        expect(md).toContain('## Coverage')
        expect(md).toContain('## Aspects')
    })

    it('says so when fewer than two aspects could be measured', () => {
        const report = reportOf(
            measurementOf({ document: { transferBytes: null, decodedBytes: null }, markup: null }),
        )
        expect(report.score.total).toBeNull()
        const md = toPerfMarkdown(report)
        expect(md).toContain('No score: fewer than two aspects')
    })

    it('says so when there are no findings', () => {
        const md = toPerfMarkdown(reportOf(measurementOf()))
        expect(md).toContain('## Findings (0)')
        expect(md).toContain('None.')
    })
})

describe('toPerfJson', () => {
    it('round-trips the report as data, with a final newline', () => {
        const report = reportOf(measurementOf({ assets: [brokenImage(`${PAGE}/sorting-hat.jpg`)] }))
        const json = toPerfJson(report)
        expect(json.endsWith('\n')).toBe(true)
        expect(JSON.parse(json)).toEqual(report)
    })
})

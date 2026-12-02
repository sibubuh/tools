import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
    brokenAssetFindings,
    cacheHeaderFindings,
    compressionFinding,
    documentTimeFinding,
    headStylesheetsFinding,
    heavyImageFindings,
    imageDimensionsFinding,
    isVersionedUrl,
    lazyLoadingFinding,
    legacyImageFormatFinding,
    pageWeightFinding,
    perfFindings,
    redirectChainFinding,
    renderBlockingScriptFinding,
    requestCountFinding,
} from '../src/lib/perf/rules'
import type { AssetMeasurement, DocumentMeasurement, PageMeasurement } from '../src/lib/perf/types'
import type { Redirect } from '../src/lib/types'

const PAGE = 'https://hogwarts.test/great-hall'

describe('documentTimeFinding', () => {
    it('is silent at and below 800 ms', () => {
        expect(documentTimeFinding(799, 0, PAGE)).toBeNull()
        expect(documentTimeFinding(800, 0, PAGE)).toBeNull()
    })
    it('is info between 801 and 2000 ms', () => {
        expect(documentTimeFinding(801, 0, PAGE)?.severity).toBe('info')
        expect(documentTimeFinding(2000, 0, PAGE)?.severity).toBe('info')
    })
    it('is warning above 2000 ms', () => {
        expect(documentTimeFinding(2001, 0, PAGE)?.severity).toBe('warning')
    })
    it('never scores above info-level aspect, never critical', () => {
        expect(documentTimeFinding(60_000, 5, PAGE)?.severity).not.toBe('critical')
    })
})

describe('redirectChainFinding', () => {
    it('is silent with no redirect', () => {
        expect(redirectChainFinding([], PAGE)).toBeNull()
    })
    it('is silent for a single http-to-https upgrade', () => {
        const hop: Redirect = {
            url: 'http://hogwarts.test/',
            status: 301,
            location: 'https://hogwarts.test/',
        }
        expect(redirectChainFinding([hop], PAGE)).toBeNull()
    })
    it('is silent for a single www normalisation', () => {
        const hop: Redirect = {
            url: 'https://www.hogwarts.test/',
            status: 301,
            location: 'https://hogwarts.test/',
        }
        expect(redirectChainFinding([hop], PAGE)).toBeNull()
    })
    it('is info for a single redirect that is neither', () => {
        const hop: Redirect = {
            url: 'https://hogwarts.test/old-page',
            status: 301,
            location: 'https://hogwarts.test/new-page',
        }
        expect(redirectChainFinding([hop], PAGE)?.severity).toBe('info')
    })
    it('is warning at two hops, even when every hop looks exempt (a genuine third hop)', () => {
        const hops: Redirect[] = [
            { url: 'http://hogwarts.test/', status: 301, location: 'https://hogwarts.test/' },
            { url: 'https://hogwarts.test/', status: 301, location: 'https://www.hogwarts.test/' },
            {
                url: 'https://www.hogwarts.test/',
                status: 301,
                location: 'https://hogwarts.test/great-hall',
            },
        ]
        expect(redirectChainFinding(hops, PAGE)?.severity).toBe('warning')
    })
})

describe('compressionFinding', () => {
    it('ignores an asset under 2048 bytes', () => {
        expect(
            compressionFinding([
                {
                    url: 'https://hogwarts.test/a.css',
                    transferBytes: 2047,
                    encoding: null,
                    isDocument: false,
                },
            ]),
        ).toBeNull()
    })
    it('reports an asset at 2048 bytes with no encoding', () => {
        const finding = compressionFinding([
            {
                url: 'https://hogwarts.test/a.css',
                transferBytes: 2048,
                encoding: null,
                isDocument: false,
            },
        ])
        expect(finding).not.toBeNull()
    })
    it('is warning when the document itself is uncompressed, regardless of total size', () => {
        const finding = compressionFinding([
            { url: PAGE, transferBytes: 2048, encoding: null, isDocument: true },
        ])
        expect(finding?.severity).toBe('warning')
    })
    it('is info under 100 KB total and warning at or over it, for non-document assets', () => {
        const info = compressionFinding([
            {
                url: 'https://hogwarts.test/a.css',
                transferBytes: 99_000,
                encoding: null,
                isDocument: false,
            },
        ])
        const warning = compressionFinding([
            {
                url: 'https://hogwarts.test/a.css',
                transferBytes: 101_000,
                encoding: null,
                isDocument: false,
            },
        ])
        expect(info?.severity).toBe('info')
        expect(warning?.severity).toBe('warning')
    })
    it('excludes an unmeasured asset from the total and says "at least"', () => {
        const finding = compressionFinding([
            {
                url: 'https://hogwarts.test/a.css',
                transferBytes: 101_000,
                encoding: null,
                isDocument: false,
            },
            {
                url: 'https://hogwarts.test/b.css',
                transferBytes: null,
                encoding: null,
                isDocument: false,
            },
        ])
        expect(finding?.detail).toMatch(/at least/)
        expect(finding?.detail).toContain('1 asset(s) could not be measured')
    })
    it('ignores a compressed asset', () => {
        expect(
            compressionFinding([
                {
                    url: 'https://hogwarts.test/a.css',
                    transferBytes: 50_000,
                    encoding: 'gzip',
                    isDocument: false,
                },
            ]),
        ).toBeNull()
    })
})

describe('cacheHeaderFindings', () => {
    it('passes at 86400 seconds and reports below it', () => {
        expect(
            cacheHeaderFindings([
                {
                    url: 'https://hogwarts.test/a.js',
                    cacheControl: 'max-age=86400',
                    versionedUrl: true,
                },
            ]),
        ).toEqual([])
        expect(
            cacheHeaderFindings([
                {
                    url: 'https://hogwarts.test/a.js',
                    cacheControl: 'max-age=86399',
                    versionedUrl: true,
                },
            ]).length,
        ).toBe(1)
    })
    it('buckets a versioned asset as warning and an unversioned one as info', () => {
        const findings = cacheHeaderFindings([
            {
                url: 'https://hogwarts.test/app.js?ver=1.2.3',
                cacheControl: null,
                versionedUrl: true,
            },
            { url: 'https://hogwarts.test/logo.png', cacheControl: null, versionedUrl: false },
        ])
        expect(findings).toHaveLength(2)
        expect(findings.find((f) => f.id === 'perf.cache-headers.warning')).toBeDefined()
        expect(findings.find((f) => f.id === 'perf.cache-headers.info')).toBeDefined()
    })
    it('treats no-store as info even on a versioned URL', () => {
        const findings = cacheHeaderFindings([
            {
                url: 'https://hogwarts.test/app.js?ver=1.2.3',
                cacheControl: 'no-store',
                versionedUrl: true,
            },
        ])
        expect(findings).toHaveLength(1)
        expect(findings[0]?.severity).toBe('info')
    })
})

describe('isVersionedUrl', () => {
    it('recognises a ?ver= query and a hex path segment', () => {
        expect(isVersionedUrl('https://hogwarts.test/app.js?ver=6.4.3')).toBe(true)
        expect(isVersionedUrl('https://hogwarts.test/a1b2c3d4/app.js')).toBe(true)
    })
    it('is false for a plain URL', () => {
        expect(isVersionedUrl('https://hogwarts.test/app.js')).toBe(false)
    })
})

describe('pageWeightFinding', () => {
    it('is silent at and below 1,000,000 bytes', () => {
        expect(pageWeightFinding(1_000_000, 0)).toBeNull()
    })
    it('is info between 1,000,001 and 2,500,000 bytes', () => {
        expect(pageWeightFinding(1_000_001, 0)?.severity).toBe('info')
        expect(pageWeightFinding(2_500_000, 0)?.severity).toBe('info')
    })
    it('is warning above 2,500,000 bytes, and always says "at least"', () => {
        const finding = pageWeightFinding(2_500_001, 2)
        expect(finding?.severity).toBe('warning')
        expect(finding?.detail).toMatch(/At least/)
        expect(finding?.detail).toContain('2 asset(s) could not be measured')
    })
})

describe('heavyImageFindings', () => {
    it('ignores an image under 200 KB', () => {
        expect(
            heavyImageFindings([{ url: 'https://hogwarts.test/a.jpg', transferBytes: 199_000 }]),
        ).toEqual([])
    })
    it('is info between 200 KB and 500 KB', () => {
        const findings = heavyImageFindings([
            { url: 'https://hogwarts.test/a.jpg', transferBytes: 200_000 },
        ])
        expect(findings[0]?.severity).toBe('info')
    })
    it('is warning over 500 KB', () => {
        const findings = heavyImageFindings([
            { url: 'https://hogwarts.test/a.jpg', transferBytes: 501_000 },
        ])
        expect(findings[0]?.severity).toBe('warning')
    })
    it('caps at the five largest and counts the rest', () => {
        const images = Array.from({ length: 8 }, (_, i) => ({
            url: `https://hogwarts.test/${i}.jpg`,
            transferBytes: 300_000 + i * 1000,
        }))
        const findings = heavyImageFindings(images)
        expect(findings).toHaveLength(5)
        expect(findings[0]?.detail).toContain('3 more image(s)')
        // The largest comes first.
        expect(findings[0]?.pageUrl).toBe('https://hogwarts.test/7.jpg')
    })
})

describe('legacyImageFormatFinding', () => {
    it('reports a legacy format at or over 100 KB with no modern sibling', () => {
        const finding = legacyImageFormatFinding([
            {
                url: 'https://hogwarts.test/a.jpg',
                transferBytes: 100_000,
                contentType: 'image/jpeg',
                modernSibling: false,
            },
        ])
        expect(finding?.severity).toBe('info')
    })
    it('never reports critical or warning, only info', () => {
        const finding = legacyImageFormatFinding([
            {
                url: 'https://hogwarts.test/a.png',
                transferBytes: 5_000_000,
                contentType: 'image/png',
                modernSibling: false,
            },
        ])
        expect(finding?.severity).toBe('info')
    })
    it('ignores an image under 100 KB', () => {
        expect(
            legacyImageFormatFinding([
                {
                    url: 'https://hogwarts.test/a.jpg',
                    transferBytes: 99_000,
                    contentType: 'image/jpeg',
                    modernSibling: false,
                },
            ]),
        ).toBeNull()
    })
    it('ignores an image with a modern sibling', () => {
        expect(
            legacyImageFormatFinding([
                {
                    url: 'https://hogwarts.test/a.jpg',
                    transferBytes: 500_000,
                    contentType: 'image/jpeg',
                    modernSibling: true,
                },
            ]),
        ).toBeNull()
    })
    it('ignores a non-legacy format', () => {
        expect(
            legacyImageFormatFinding([
                {
                    url: 'https://hogwarts.test/a.webp',
                    transferBytes: 500_000,
                    contentType: 'image/webp',
                    modernSibling: false,
                },
            ]),
        ).toBeNull()
    })
})

describe('renderBlockingScriptFinding', () => {
    it('is silent at zero', () => {
        expect(renderBlockingScriptFinding(0, 0)).toBeNull()
    })
    it('is info at one or two', () => {
        expect(renderBlockingScriptFinding(1, 0)?.severity).toBe('info')
        expect(renderBlockingScriptFinding(2, 0)?.severity).toBe('info')
    })
    it('is warning at three or more, counting both components', () => {
        expect(renderBlockingScriptFinding(2, 1)?.severity).toBe('warning')
        expect(renderBlockingScriptFinding(3, 0)?.severity).toBe('warning')
    })
})

describe('headStylesheetsFinding', () => {
    it('is silent at and below 5', () => {
        expect(headStylesheetsFinding(5)).toBeNull()
    })
    it('is info at 6 and above, and never warning', () => {
        expect(headStylesheetsFinding(6)?.severity).toBe('info')
        expect(headStylesheetsFinding(50)?.severity).toBe('info')
    })
    it('never says "render-blocking CSS"', () => {
        expect(headStylesheetsFinding(20)?.title).not.toMatch(/render-blocking/i)
        expect(headStylesheetsFinding(20)?.detail).not.toMatch(/render-blocking/i)
    })
})

describe('requestCountFinding', () => {
    it('is silent at and below 40', () => {
        expect(requestCountFinding(40)).toBeNull()
    })
    it('is info between 41 and 80', () => {
        expect(requestCountFinding(41)?.severity).toBe('info')
        expect(requestCountFinding(80)?.severity).toBe('info')
    })
    it('is warning above 80', () => {
        expect(requestCountFinding(81)?.severity).toBe('warning')
    })
})

describe('brokenAssetFindings', () => {
    it('reports 404 as warning and 403 as info', () => {
        const findings = brokenAssetFindings([
            { url: 'https://hogwarts.test/a.js', status: 404, failure: null },
            { url: 'https://hogwarts.test/b.js', status: 403, failure: null },
        ])
        expect(findings.find((f) => f.pageUrl?.endsWith('a.js'))?.severity).toBe('warning')
        expect(findings.find((f) => f.pageUrl?.endsWith('b.js'))?.severity).toBe('info')
    })
    it('reports a 5xx as warning and a 401 as info', () => {
        const findings = brokenAssetFindings([
            { url: 'https://hogwarts.test/a.js', status: 503, failure: null },
            { url: 'https://hogwarts.test/b.js', status: 401, failure: null },
        ])
        expect(findings.find((f) => f.pageUrl?.endsWith('a.js'))?.severity).toBe('warning')
        expect(findings.find((f) => f.pageUrl?.endsWith('b.js'))?.severity).toBe('info')
    })
    it('never reports 405 or 501', () => {
        const findings = brokenAssetFindings([
            { url: 'https://hogwarts.test/a.js', status: 405, failure: null },
            { url: 'https://hogwarts.test/b.js', status: 501, failure: null },
        ])
        expect(findings).toEqual([])
    })
    it('never reports an asset that carries a failure', () => {
        const findings = brokenAssetFindings([
            { url: 'https://hogwarts.test/a.js', status: null, failure: 'timeout' },
        ])
        expect(findings).toEqual([])
    })
})

describe('lazyLoadingFinding', () => {
    it('is silent under 5 non-lazy images past the first three', () => {
        const images = Array.from({ length: 7 }, () => ({ lazy: false }))
        images[3] = { lazy: true } // the fourth image (index 3) is the first past the fold
        expect(lazyLoadingFinding(images)).toBeNull()
    })
    it('is info at 5 or more', () => {
        const images = Array.from({ length: 8 }, () => ({ lazy: false }))
        expect(lazyLoadingFinding(images)?.severity).toBe('info')
    })
})

describe('imageDimensionsFinding', () => {
    it('is silent under 3 missing', () => {
        expect(imageDimensionsFinding(10, 8)).toBeNull()
    })
    it('is info at 3 or more missing', () => {
        expect(imageDimensionsFinding(10, 7)?.severity).toBe('info')
    })
})

describe('every finding', () => {
    it('carries a non-generic suggestion', () => {
        const findings = [
            documentTimeFinding(3000, 1, PAGE),
            redirectChainFinding(
                [
                    {
                        url: 'https://hogwarts.test/a',
                        status: 301,
                        location: 'https://hogwarts.test/b',
                    },
                ],
                PAGE,
            ),
            compressionFinding([
                { url: PAGE, transferBytes: 200_000, encoding: null, isDocument: true },
            ]),
            ...cacheHeaderFindings([
                { url: 'https://hogwarts.test/a.js?ver=1', cacheControl: null, versionedUrl: true },
            ]),
            pageWeightFinding(3_000_000, 1),
            ...heavyImageFindings([{ url: 'https://hogwarts.test/a.jpg', transferBytes: 600_000 }]),
            legacyImageFormatFinding([
                {
                    url: 'https://hogwarts.test/a.jpg',
                    transferBytes: 200_000,
                    contentType: 'image/jpeg',
                    modernSibling: false,
                },
            ]),
            renderBlockingScriptFinding(4, 0),
            headStylesheetsFinding(9),
            requestCountFinding(90),
            ...brokenAssetFindings([
                { url: 'https://hogwarts.test/a.js', status: 404, failure: null },
            ]),
            lazyLoadingFinding(Array.from({ length: 8 }, () => ({ lazy: false }))),
            imageDimensionsFinding(10, 5),
        ].filter((f): f is NonNullable<typeof f> => f !== null)

        expect(findings.length).toBeGreaterThan(10)
        for (const finding of findings) {
            expect(finding.suggestion.length).toBeGreaterThan(20)
            expect(finding.suggestion).not.toBe(finding.title)
            expect(['Shorten the title.', 'Fix this.', '']).not.toContain(finding.suggestion)
        }
    })

    it('never emits critical', () => {
        const source = readFileSync(new URL('../src/lib/perf/rules.ts', import.meta.url), 'utf8')
        expect(source).not.toContain("'critical'")
    })
})

describe('perfFindings', () => {
    function measurementOf(): PageMeasurement {
        const document: DocumentMeasurement = {
            requestedUrl: PAGE,
            finalUrl: PAGE,
            status: 200,
            redirects: [],
            headers: {},
            contentType: 'text/html',
            transferBytes: 50_000,
            decodedBytes: 50_000,
            encoding: 'gzip',
            coldMs: 900,
            warmMs: [600, 650],
            documentMs: 600,
            oversize: false,
        }
        const asset: AssetMeasurement = {
            url: 'https://hogwarts.test/legacy.jpg',
            kind: 'image',
            method: 'HEAD',
            status: 404,
            failure: null,
            contentType: 'image/jpeg',
            transferBytes: 600_000,
            decodedBytes: null,
            encoding: null,
            cacheControl: null,
            versionedUrl: false,
            oversize: false,
            ms: 10,
            reference: {
                url: 'https://hogwarts.test/legacy.jpg',
                kind: 'image',
                inHead: false,
                blocking: false,
                lazy: false,
                hasDimensions: false,
                modernSibling: false,
            },
        }
        return {
            requestedUrl: PAGE,
            measuredAt: '2026-12-02T10:00:00+07:00',
            document,
            markup: {
                references: [asset.reference],
                referencedCount: 1,
                headStylesheets: 0,
                blockingHeadScripts: 0,
                heavyInlineHeadScripts: 0,
                images: { total: 1, lazy: 0, withDimensions: 0, withDataSrc: 0 },
            },
            assets: [asset],
            budget: { limit: 24, requested: 1, skipped: 0 },
            gaps: [],
        }
    }

    it('sorts findings warning-first, then by id', () => {
        const findings = perfFindings(measurementOf())
        const ranks = findings.map((f) => (f.severity === 'warning' ? 0 : 1))
        expect(ranks).toEqual([...ranks].sort())
        expect(findings.some((f) => f.id === 'perf.broken-asset.legacy-jpg')).toBe(true)
    })

    it('produces the same ids across two runs of the same measurement', () => {
        const a = perfFindings(measurementOf()).map((f) => f.id)
        const b = perfFindings(measurementOf()).map((f) => f.id)
        expect(a).toEqual(b)
    })

    it('never emits critical, even from an aggregated measurement', () => {
        expect(perfFindings(measurementOf()).some((f) => f.severity === 'critical')).toBe(false)
    })
})

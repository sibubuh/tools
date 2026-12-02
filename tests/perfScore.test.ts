import { describe, expect, it } from 'vitest'
import {
    ASPECT_WEIGHTS,
    deliveryScore,
    gradeOf,
    imagesScore,
    perfScore,
    ramp,
    serverScore,
    weightScore,
} from '../src/lib/perf/score'
import type {
    AssetMeasurement,
    DocumentMeasurement,
    MarkupFacts,
    PageMeasurement,
} from '../src/lib/perf/types'

const PAGE = 'https://hogwarts.test/great-hall'

const EMPTY_MARKUP: MarkupFacts = {
    references: [],
    referencedCount: 0,
    headStylesheets: 0,
    blockingHeadScripts: 0,
    heavyInlineHeadScripts: 0,
    images: { total: 0, lazy: 0, withDimensions: 0, withDataSrc: 0 },
}

// States only what a case changes; everything else is a fast, light, fully-cached, unbroken page.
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
        documentMs: 100,
        oversize: false,
        ...overrides.document,
    }
    const markup = overrides.markup === undefined ? EMPTY_MARKUP : overrides.markup
    const assets = overrides.assets ?? []
    return {
        requestedUrl: PAGE,
        measuredAt: '2026-12-02T10:00:00+07:00',
        document,
        markup,
        assets,
        budget: { limit: 24, requested: assets.length, skipped: 0 },
        gaps: [],
    }
}

function scriptAsset(overrides: Partial<AssetMeasurement> = {}): AssetMeasurement {
    return {
        url: 'https://hogwarts.test/app.js',
        kind: 'script',
        method: 'GET',
        status: 200,
        failure: null,
        contentType: 'application/javascript',
        transferBytes: 3_000,
        decodedBytes: 3_000,
        encoding: 'gzip',
        cacheControl: 'public, max-age=31536000, immutable',
        versionedUrl: true,
        oversize: false,
        ms: 20,
        reference: {
            url: 'https://hogwarts.test/app.js',
            kind: 'script',
            inHead: false,
            blocking: false,
            lazy: false,
            hasDimensions: false,
            modernSibling: false,
        },
        ...overrides,
    }
}

function imageAsset(overrides: Partial<AssetMeasurement> = {}): AssetMeasurement {
    return {
        url: 'https://hogwarts.test/sorting-hat.webp',
        kind: 'image',
        method: 'HEAD',
        status: 200,
        failure: null,
        contentType: 'image/webp',
        transferBytes: 50_000,
        decodedBytes: null,
        encoding: null,
        cacheControl: 'public, max-age=31536000',
        versionedUrl: true,
        oversize: false,
        ms: 15,
        reference: {
            url: 'https://hogwarts.test/sorting-hat.webp',
            kind: 'image',
            inHead: false,
            blocking: false,
            lazy: false,
            hasDimensions: true,
            modernSibling: false,
        },
        ...overrides,
    }
}

describe('ramp', () => {
    it('is 100 at and below good, 0 at and above bad, and halfway between', () => {
        expect(ramp(500, 500, 3500)).toBe(100)
        expect(ramp(400, 500, 3500)).toBe(100)
        expect(ramp(3500, 500, 3500)).toBe(0)
        expect(ramp(4000, 500, 3500)).toBe(0)
        expect(ramp(2000, 500, 3500)).toBe(50)
    })
    it('handles an inverted ramp, where a higher value is better', () => {
        expect(ramp(100, 30, 100)).toBe(0)
        expect(ramp(0, 30, 100)).toBe(100)
        expect(ramp(65, 30, 100)).toBeCloseTo(50, 5)
    })
    it('treats good === bad as a single step', () => {
        expect(ramp(5, 5, 5)).toBe(100)
        expect(ramp(6, 5, 5)).toBe(0)
    })
})

describe('gradeOf', () => {
    it('bands every edge', () => {
        expect(gradeOf(59)).toBe('F')
        expect(gradeOf(60)).toBe('D')
        expect(gradeOf(69)).toBe('D')
        expect(gradeOf(70)).toBe('C')
        expect(gradeOf(79)).toBe('C')
        expect(gradeOf(80)).toBe('B')
        expect(gradeOf(89)).toBe('B')
        expect(gradeOf(90)).toBe('A')
        expect(gradeOf(100)).toBe('A')
    })
})

describe('serverScore and weightScore', () => {
    it('serverScore is 100 for a fast document with no redirect', () => {
        expect(serverScore(400, 0)).toBe(100)
    })
    it('weightScore is 100 for a light, request-light page', () => {
        expect(weightScore(100_000, 5)).toBe(100)
    })
})

describe('perfScore: perfect and worst case', () => {
    it('scores 100 and grade A for a fast, light, cached, unbroken page', () => {
        const m = measurementOf({
            document: { documentMs: 100 },
            markup: {
                references: [],
                referencedCount: 2,
                headStylesheets: 1,
                blockingHeadScripts: 0,
                heavyInlineHeadScripts: 0,
                images: { total: 1, lazy: 0, withDimensions: 1, withDataSrc: 0 },
            },
            assets: [scriptAsset(), imageAsset()],
        })
        const score = perfScore(m)
        expect(score.total).toBe(100)
        expect(score.grade).toBe('A')
    })

    it('scores 0 and grade F for a slow, heavy, uncached, broken page, never negative', () => {
        const junk = Array.from({ length: 12 }, (_, i) =>
            scriptAsset({
                url: `https://hogwarts.test/junk-${i}.js`,
                status: 500,
                transferBytes: 400_000,
                encoding: null,
                cacheControl: null,
                versionedUrl: false,
            }),
        )
        const heavyImage = imageAsset({
            url: 'https://hogwarts.test/leaky-cauldron.jpg',
            contentType: 'image/jpeg',
            transferBytes: 3_500_000,
            cacheControl: null,
            versionedUrl: false,
            reference: {
                url: 'https://hogwarts.test/leaky-cauldron.jpg',
                kind: 'image',
                inHead: false,
                blocking: false,
                lazy: false,
                hasDimensions: false,
                modernSibling: false,
            },
        })
        const m = measurementOf({
            document: {
                documentMs: 10_000,
                redirects: Array(3).fill({ url: PAGE, status: 301, location: PAGE }),
                transferBytes: 200_000,
                encoding: null,
            },
            markup: {
                references: [],
                referencedCount: 150,
                headStylesheets: 10,
                blockingHeadScripts: 10,
                heavyInlineHeadScripts: 0,
                images: { total: 1, lazy: 0, withDimensions: 0, withDataSrc: 0 },
            },
            assets: [...junk, heavyImage],
        })
        const score = perfScore(m)
        expect(score.total).toBe(0)
        expect(score.grade).toBe('F')
        for (const aspect of score.aspects) {
            if (aspect.score !== null) expect(aspect.score).toBeGreaterThanOrEqual(0)
        }
    })

    it('scores the same measurement identically twice', () => {
        const m = measurementOf({ assets: [scriptAsset(), imageAsset()] })
        expect(perfScore(m)).toEqual(perfScore(m))
    })
})

describe('perfScore: honest degradation', () => {
    it('is null for images with "No images on this page.", and totals over weight 75', () => {
        const m = measurementOf({ assets: [scriptAsset()] })
        const score = perfScore(m)
        const images = score.aspects.find((a) => a.aspect === 'images')
        expect(images?.score).toBeNull()
        expect(score.coverage).toContain('No images on this page.')
        const measuredWeight = score.aspects
            .filter((a) => a.score !== null)
            .reduce((sum, a) => sum + a.weight, 0)
        expect(measuredWeight).toBe(
            ASPECT_WEIGHTS.server + ASPECT_WEIGHTS.weight + ASPECT_WEIGHTS.delivery,
        )
    })

    it('is null for images refusing every HEAD, with the gap sentence, same arithmetic as "no images"', () => {
        const refused = imageAsset({ status: 405, transferBytes: null, cacheControl: null })
        const m = measurementOf({
            markup: {
                references: [],
                referencedCount: 1,
                headStylesheets: 0,
                blockingHeadScripts: 0,
                heavyInlineHeadScripts: 0,
                images: { total: 1, lazy: 0, withDimensions: 0, withDataSrc: 0 },
            },
            assets: [scriptAsset(), refused],
        })
        const score = perfScore(m)
        const images = score.aspects.find((a) => a.aspect === 'images')
        expect(images?.score).toBeNull()
        expect(score.coverage.some((c) => /could not be measured/.test(c))).toBe(true)
        expect(score.coverage).not.toContain('No images on this page.')
    })

    it('leaves total and grade null with only one aspect measurable', () => {
        const m = measurementOf({
            document: { transferBytes: null, decodedBytes: null, encoding: null },
            markup: null,
            assets: [],
        })
        const score = perfScore(m)
        const measured = score.aspects.filter((a) => a.score !== null)
        expect(measured).toHaveLength(1)
        expect(measured[0]?.aspect).toBe('server')
        expect(score.total).toBeNull()
        expect(score.grade).toBeNull()
    })

    it('re-normalises delivery when one component is dropped', () => {
        const goodAssets = [scriptAsset()]
        // With markup present and no blocking scripts/extra stylesheets, render-blocking scores 100,
        // same as the other three components, so dropping it should not move the result.
        const withMarkup = deliveryScore(
            measurementOf({
                markup: { ...EMPTY_MARKUP, headStylesheets: 0, blockingHeadScripts: 0 },
                assets: goodAssets,
            }),
        )
        const withoutMarkup = deliveryScore(measurementOf({ markup: null, assets: goodAssets }))
        expect(withMarkup).toBeCloseTo(100, 9)
        expect(withoutMarkup).toBeCloseTo(100, 9)

        // Now make render-blocking's own value far worse than the rest; dropping it (markup null)
        // must pull the score back up to what the remaining three alone average to.
        const busyMarkup: MarkupFacts = {
            ...EMPTY_MARKUP,
            headStylesheets: 10,
            blockingHeadScripts: 10,
            heavyInlineHeadScripts: 0,
        }
        const withBadRenderBlocking = deliveryScore(
            measurementOf({ markup: busyMarkup, assets: goodAssets }),
        )
        const dropped = deliveryScore(measurementOf({ markup: null, assets: goodAssets }))
        expect(withBadRenderBlocking).toBeLessThan(dropped ?? 0)
        expect(dropped).toBeCloseTo(100, 9)
    })
})

describe('perfScore: the two unscored rules never move the total', () => {
    it('ignores lazy and hasDimensions flags entirely', () => {
        const base = measurementOf({
            markup: {
                references: [],
                referencedCount: 1,
                headStylesheets: 0,
                blockingHeadScripts: 0,
                heavyInlineHeadScripts: 0,
                images: { total: 1, lazy: 0, withDimensions: 1, withDataSrc: 0 },
            },
            assets: [imageAsset()],
        })
        const varied = measurementOf({
            markup: {
                references: [],
                referencedCount: 1,
                headStylesheets: 0,
                blockingHeadScripts: 0,
                heavyInlineHeadScripts: 0,
                images: { total: 1, lazy: 1, withDimensions: 0, withDataSrc: 1 },
            },
            assets: [
                imageAsset({
                    reference: {
                        url: 'https://hogwarts.test/sorting-hat.webp',
                        kind: 'image',
                        inHead: false,
                        blocking: false,
                        lazy: true,
                        hasDimensions: false,
                        modernSibling: false,
                    },
                }),
            ],
        })
        expect(perfScore(varied).total).toBe(perfScore(base).total)
        expect(imagesScore(varied)).toBe(imagesScore(base))
    })
})

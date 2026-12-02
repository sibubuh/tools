// measurePage against a stubbed fetcher: the document pass precedes every asset request, the asset
// budget holds, and each of the four failure paths is explicit. Every timing assertion runs off an
// injected clock; no test asserts a real elapsed duration.

import { describe, expect, it, vi } from 'vitest'
import { measurePage } from '../src/server/perf/measure'
import { type Canned, stubFetcher } from './support/stub'

const PAGE_URL = 'https://hogwarts.test/great-hall'

function page(body: string): string {
    return `<html><head>${body}</head><body></body></html>`
}

const EMPTY_PAGE = page('')

// A sequence that assigns every call `i` a fixed instant, so `ms` is `end - start` by construction
// and never a real elapsed duration.
function scriptedClock(times: number[]): () => number {
    const queue = [...times]
    return () => queue.shift() ?? 0
}

describe('measurePage, the document pass', () => {
    it('requests the document three times, by GET, before any asset request', async () => {
        const stylesheet = 'https://hogwarts.test/css/house.css'
        const script = 'https://hogwarts.test/js/spells.js'
        const html = page(
            `<link rel="stylesheet" href="${stylesheet}"><script src="${script}"></script>`,
        )
        const fetcher = stubFetcher({
            [PAGE_URL]: { body: html },
            [stylesheet]: { body: 'body{}', contentType: 'text/css' },
            [script]: { body: 'const wand = true', contentType: 'application/javascript' },
        })
        const result = await measurePage(fetcher, PAGE_URL, { now: scriptedClock([]) })
        expect(result.ok).toBe(true)
        expect(fetcher.sent.slice(0, 3)).toEqual([
            { method: 'GET', url: PAGE_URL },
            { method: 'GET', url: PAGE_URL },
            { method: 'GET', url: PAGE_URL },
        ])
        const assetUrls = fetcher.sent.slice(3).map((r) => r.url)
        expect(assetUrls.sort()).toEqual([stylesheet, script])
    })

    it('reads the clock exactly twice per request', async () => {
        const now = vi.fn(scriptedClock([0, 500, 1000, 1400, 2000, 2250]))
        const fetcher = stubFetcher({ [PAGE_URL]: { body: EMPTY_PAGE } })
        await measurePage(fetcher, PAGE_URL, { now })
        expect(now).toHaveBeenCalledTimes(6)
    })

    it('takes documentMs as the minimum of the two warm samples, never coldMs', async () => {
        const now = scriptedClock([0, 500, 1000, 1400, 2000, 2250])
        const fetcher = stubFetcher({ [PAGE_URL]: { body: EMPTY_PAGE } })
        const result = await measurePage(fetcher, PAGE_URL, { now })
        expect(result.ok).toBe(true)
        if (!result.ok) return
        expect(result.measurement.document.coldMs).toBe(500)
        expect(result.measurement.document.warmMs).toEqual([400, 250])
        expect(result.measurement.document.documentMs).toBe(250)
        expect(result.measurement.document.documentMs).not.toBe(result.measurement.document.coldMs)
    })
})

describe('measurePage, the asset budget', () => {
    it('holds 6/6/12 against a page referencing 200 assets, and reports what was skipped', async () => {
        const stylesheets = Array.from(
            { length: 40 },
            (_, i) => `<link rel="stylesheet" href="https://hogwarts.test/css/${i}.css">`,
        ).join('')
        const scripts = Array.from(
            { length: 40 },
            (_, i) => `<script src="https://hogwarts.test/js/${i}.js"></script>`,
        ).join('')
        const images = Array.from(
            { length: 120 },
            (_, i) => `<img src="https://hogwarts.test/img/${i}.jpg">`,
        ).join('')
        const html = `<html><head>${stylesheets}${scripts}</head><body>${images}</body></html>`
        const routes: Record<string, Canned> = { [PAGE_URL]: { body: html } }
        for (let i = 0; i < 40; i++) {
            routes[`https://hogwarts.test/css/${i}.css`] = {
                body: 'body{}',
                contentType: 'text/css',
            }
            routes[`https://hogwarts.test/js/${i}.js`] = {
                body: 'const spell = 1',
                contentType: 'application/javascript',
            }
        }
        for (let i = 0; i < 120; i++) {
            routes[`https://hogwarts.test/img/${i}.jpg`] = {
                body: 'x',
                contentType: 'image/jpeg',
                headers: { 'content-length': '1' },
            }
        }
        const fetcher = stubFetcher(routes)
        const result = await measurePage(fetcher, PAGE_URL, { now: scriptedClock([]) })
        expect(result.ok).toBe(true)
        if (!result.ok) return
        const { assets, budget } = result.measurement
        expect(budget).toEqual({ limit: 24, requested: 24, skipped: 176 })
        expect(assets.filter((a) => a.kind === 'stylesheet')).toHaveLength(6)
        expect(assets.filter((a) => a.kind === 'script')).toHaveLength(6)
        expect(assets.filter((a) => a.kind === 'image')).toHaveLength(12)
        expect(assets.filter((a) => a.kind === 'image').every((a) => a.method === 'HEAD')).toBe(
            true,
        )
        expect(assets.filter((a) => a.kind !== 'image').every((a) => a.method === 'GET')).toBe(true)
    })

    it('never requests a data: URL or a duplicate reference twice', async () => {
        const html = page('').replace(
            '<body>',
            `<body>
                <img src="data:image/gif;base64,R0lGODlh">
                <img src="https://hogwarts.test/img/hermione.jpg">
                <img src="https://hogwarts.test/img/hermione.jpg">`,
        )
        const fetcher = stubFetcher({
            [PAGE_URL]: { body: html },
            'https://hogwarts.test/img/hermione.jpg': { contentType: 'image/jpeg' },
        })
        const result = await measurePage(fetcher, PAGE_URL, { now: scriptedClock([]) })
        expect(result.ok).toBe(true)
        const assetUrls = fetcher.sent.slice(3).map((r) => r.url)
        expect(assetUrls.every((u) => !u.startsWith('data:'))).toBe(true)
        expect(assetUrls).toEqual(['https://hogwarts.test/img/hermione.jpg'])
    })
})

describe('measurePage, the four failure paths', () => {
    it('reports no measurement at all when the document request fails outright', async () => {
        const fetcher = stubFetcher({ [PAGE_URL]: { failure: 'timeout' } })
        const result = await measurePage(fetcher, PAGE_URL, { now: scriptedClock([]) })
        expect(result).toMatchObject({ ok: false, message: expect.stringContaining('timeout') })
        expect(fetcher.sent).toHaveLength(1)
    })

    it('degrades to the server aspect, with a gap, when the document is over 2 MiB', async () => {
        const fetcher = stubFetcher({ [PAGE_URL]: { failure: 'too-large' } })
        const result = await measurePage(fetcher, PAGE_URL, {
            now: scriptedClock([0, 100, 200, 300, 400, 500]),
        })
        expect(result.ok).toBe(true)
        if (!result.ok) return
        expect(result.measurement.document.oversize).toBe(true)
        expect(result.measurement.markup).toBeNull()
        expect(result.measurement.assets).toEqual([])
        expect(result.measurement.gaps).toEqual([
            { url: PAGE_URL, message: expect.stringContaining('over 2 MiB') },
        ])
        // All three document GETs still ran, so documentMs is still a real measurement.
        expect(fetcher.sent).toHaveLength(3)
        expect(result.measurement.document.documentMs).toBe(100)
    })

    it('records an off-site asset redirect as unmeasured, never as a zero-byte asset', async () => {
        const script = 'https://hogwarts.test/js/portkey.js'
        const html = page(`<script src="${script}"></script>`)
        const fetcher = stubFetcher({
            [PAGE_URL]: { body: html },
            [script]: { status: 302, contentType: null, body: '' },
        })
        const result = await measurePage(fetcher, PAGE_URL, { now: scriptedClock([]) })
        expect(result.ok).toBe(true)
        if (!result.ok) return
        const asset = result.measurement.assets.find((a) => a.url === script)
        expect(asset?.transferBytes).toBeNull()
        expect(asset?.failure).toBeNull()
        expect(result.measurement.gaps).toContainEqual({
            url: script,
            message: expect.stringContaining('redirected off the scanned site'),
        })
    })

    it('reports a 405 on an image HEAD as a gap, never followed by a GET', async () => {
        const image = 'https://hogwarts.test/img/basilisk.jpg'
        const html = page('').replace('<body>', `<body><img src="${image}">`)
        const fetcher = stubFetcher({
            [PAGE_URL]: { body: html },
            [image]: { status: 405 },
        })
        const result = await measurePage(fetcher, PAGE_URL, { now: scriptedClock([]) })
        expect(result.ok).toBe(true)
        if (!result.ok) return
        const requestsForImage = fetcher.sent.filter((r) => r.url === image)
        expect(requestsForImage).toEqual([{ method: 'HEAD', url: image }])
        const asset = result.measurement.assets.find((a) => a.url === image)
        expect(asset?.status).toBe(405)
        expect(asset?.transferBytes).toBeNull()
        expect(result.measurement.gaps).toContainEqual({
            url: image,
            message: expect.stringContaining('405'),
        })
    })
})

describe('measurePage, byte accounting', () => {
    it('reads a gzipped asset size from content-length, never from its decoded bytes', async () => {
        const script = 'https://hogwarts.test/js/patronus.js'
        const html = page(`<script src="${script}"></script>`)
        const fetcher = stubFetcher({
            [PAGE_URL]: { body: html },
            [script]: {
                body: 'x'.repeat(50_000),
                contentType: 'application/javascript',
                headers: { 'content-length': '83', 'content-encoding': 'gzip' },
            },
        })
        const result = await measurePage(fetcher, PAGE_URL, { now: scriptedClock([]) })
        expect(result.ok).toBe(true)
        if (!result.ok) return
        const asset = result.measurement.assets.find((a) => a.url === script)
        expect(asset?.decodedBytes).toBe(50_000)
        expect(asset?.transferBytes).toBe(83)
    })

    it('excludes a compressed asset with no content-length, never as zero', async () => {
        const script = 'https://hogwarts.test/js/lumos.js'
        const html = page(`<script src="${script}"></script>`)
        const fetcher = stubFetcher({
            [PAGE_URL]: { body: html },
            [script]: {
                body: 'const light = true',
                contentType: 'application/javascript',
                headers: { 'content-encoding': 'gzip' },
            },
        })
        const result = await measurePage(fetcher, PAGE_URL, { now: scriptedClock([]) })
        expect(result.ok).toBe(true)
        if (!result.ok) return
        const asset = result.measurement.assets.find((a) => a.url === script)
        expect(asset?.transferBytes).toBeNull()
        expect(result.measurement.gaps).toContainEqual({
            url: script,
            message: expect.stringContaining('content-length'),
        })
    })
})

import { describe, expect, it } from 'vitest'
import { readRest } from '../src/server/sources/rest'
import { fixture, type Canned, stubFetcher } from './support/stub'

const ORIGIN = 'https://hogwarts.test'
const url = (endpoint: string, page: number) =>
    `${ORIGIN}/wp-json/wp/v2/${endpoint}?per_page=100&page=${page}&_fields=link,title,modified_gmt`
const JSON_TYPE = 'application/json; charset=UTF-8'

describe('readRest', () => {
    it('lists posts and pages with decoded titles and GMT dates', async () => {
        const fetcher = stubFetcher({
            [url('posts', 1)]: {
                body: fixture('hogwarts.test/wp-json/wp/v2/posts.json'),
                contentType: JSON_TYPE,
                headers: { 'x-wp-totalpages': '1' },
            },
            [url('pages', 1)]: {
                body: fixture('hogwarts.test/wp-json/wp/v2/pages.json'),
                contentType: JSON_TYPE,
                headers: { 'x-wp-totalpages': '1' },
            },
        })
        const read = await readRest(fetcher, ORIGIN, 100)
        expect(read.ok).toBe(true)
        if (!read.ok) return
        expect(read.pages.map((p) => p.title)).toEqual([
            'Owl Post & the Delays',
            'Quidditch Tryouts – 2026',
            'About the School',
        ])
        expect(read.pages[0]).toEqual({
            url: 'https://hogwarts.test/2026/11/01/owl-post-delays/',
            path: '/2026/11/01/owl-post-delays/',
            title: 'Owl Post & the Delays',
            modifiedAt: '2026-11-01T08:12:44Z',
        })
        expect(read.notices).toEqual([])
    })

    it('reads all pages of a 240-post site using X-WP-TotalPages', async () => {
        const routes: Record<string, Canned> = {
            [url('pages', 1)]: { body: '[]', headers: { 'x-wp-totalpages': '1' } },
        }
        for (let page = 1; page <= 3; page++) {
            routes[url('posts', page)] = {
                body: JSON.stringify(generated(page, page === 3 ? 40 : 100)),
                contentType: JSON_TYPE,
                headers: { 'x-wp-totalpages': '3' },
            }
        }
        const fetcher = stubFetcher(routes)
        const read = await readRest(fetcher, ORIGIN, 1000)
        expect(read.ok && read.pages).toHaveLength(240)
        expect(read.ok && read.notices).toEqual([])
        expect(fetcher.requests.filter((r) => r.includes('/posts'))).toHaveLength(3)
    })

    it('reads a 240-post site without X-WP-TotalPages until the first short page', async () => {
        const routes: Record<string, Canned> = {
            [url('pages', 1)]: { body: '[]', headers: { 'x-wp-totalpages': '1' } },
        }
        routes[url('posts', 1)] = {
            body: JSON.stringify(generated(1, 100)),
            contentType: JSON_TYPE,
        }
        routes[url('posts', 2)] = {
            body: JSON.stringify(generated(2, 100)),
            contentType: JSON_TYPE,
        }
        routes[url('posts', 3)] = { body: JSON.stringify(generated(3, 40)), contentType: JSON_TYPE }
        const fetcher = stubFetcher(routes)
        const read = await readRest(fetcher, ORIGIN, 1000)
        expect(read.ok && read.pages).toHaveLength(240)
        expect(fetcher.requests.filter((r) => r.includes('/posts'))).toHaveLength(3)
        expect(read.ok && read.notices[0]?.message).toContain('X-WP-TotalPages is missing')
    })

    it('treats a non-numeric X-WP-TotalPages as missing (Number(null) is NaN, not 0)', async () => {
        const routes: Record<string, Canned> = {
            [url('pages', 1)]: { body: '[]', headers: { 'x-wp-totalpages': '1' } },
        }
        routes[url('posts', 1)] = {
            body: JSON.stringify(generated(1, 100)),
            contentType: JSON_TYPE,
            headers: { 'x-wp-totalpages': 'many' },
        }
        routes[url('posts', 2)] = { body: JSON.stringify(generated(2, 5)), contentType: JSON_TYPE }
        const read = await readRest(stubFetcher(routes), ORIGIN, 1000)
        expect(read.ok && read.pages).toHaveLength(105)
        expect(read.ok && read.notices.some((n) => n.message.includes('missing'))).toBe(true)
    })

    it('stops at the limit', async () => {
        const routes: Record<string, Canned> = {
            [url('pages', 1)]: { body: '[]', headers: { 'x-wp-totalpages': '1' } },
        }
        routes[url('posts', 1)] = {
            body: JSON.stringify(generated(1, 100)),
            contentType: JSON_TYPE,
            headers: { 'x-wp-totalpages': '1' },
        }
        const read = await readRest(stubFetcher(routes), ORIGIN, 5)
        expect(read.ok && read.pages).toHaveLength(5)
    })

    it('reports a 401 as the reason, so the caller can fall back', async () => {
        const fetcher = stubFetcher({
            [url('posts', 1)]: {
                status: 401,
                body: fixture('gringotts.test/wp-json/wp-json-forbidden.json'),
                contentType: JSON_TYPE,
            },
        })
        const read = await readRest(fetcher, ORIGIN, 100)
        expect(read).toEqual({ ok: false, reason: 'posts: HTTP 401' })
    })

    it('reports a body that is not a JSON list', async () => {
        const fetcher = stubFetcher({
            [url('posts', 1)]: { body: '<html>blocked</html>', contentType: 'text/html' },
        })
        const read = await readRest(fetcher, ORIGIN, 100)
        expect(read).toEqual({ ok: false, reason: 'posts: the body is not a JSON list' })
    })

    it('skips an item without a usable link and says so', async () => {
        const items = [{ link: '', title: { rendered: 'No link' } }, ...generated(1, 2)]
        const fetcher = stubFetcher({
            [url('posts', 1)]: {
                body: JSON.stringify(items),
                contentType: JSON_TYPE,
                headers: { 'x-wp-totalpages': '1' },
            },
            [url('pages', 1)]: { body: '[]', contentType: JSON_TYPE },
        })
        const read = await readRest(fetcher, ORIGIN, 100)
        expect(read.ok && read.pages).toHaveLength(2)
        expect(read.ok && read.notices[0]?.message).toContain('1 item(s) without a usable link')
    })
})

// Posts as the REST API returns them with `_fields`: link, title, modified_gmt.
function generated(page: number, count: number) {
    return Array.from({ length: count }, (_, i) => {
        const n = (page - 1) * 100 + i + 1
        return {
            link: `${ORIGIN}/post-${n}/`,
            title: { rendered: `Post &amp; number ${n}` },
            modified_gmt: '2026-11-01T08:12:44',
        }
    })
}

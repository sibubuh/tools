import { describe, expect, it } from 'vitest'
import { fetchSite } from '../src/server/fetchSite'
import { failingFetcher, fixture, type Canned, stubFetcher } from './support/stub'

const HOGWARTS = 'https://hogwarts.test'
const JSON_TYPE = 'application/json; charset=UTF-8'
const HTML = 'text/html; charset=UTF-8'
const OPTS = { maxPages: 100 }

const restPosts = `${HOGWARTS}/wp-json/wp/v2/posts?per_page=100&page=1&_fields=link,title,modified_gmt`
const restPages = `${HOGWARTS}/wp-json/wp/v2/pages?per_page=100&page=1&_fields=link,title,modified_gmt`
const owl = `${HOGWARTS}/2026/11/01/owl-post-delays/`
const quidditch = `${HOGWARTS}/2026/10/20/quidditch-tryouts/`
const about = `${HOGWARTS}/about/`

// The REST API serves the site: two posts and a page, each with a page to read.
function restSite(extra: Record<string, Canned> = {}): Record<string, Canned> {
    return {
        [restPosts]: {
            body: fixture('hogwarts.test/wp-json/wp/v2/posts.json'),
            contentType: JSON_TYPE,
            headers: { 'x-wp-totalpages': '1' },
        },
        [restPages]: {
            body: fixture('hogwarts.test/wp-json/wp/v2/pages.json'),
            contentType: JSON_TYPE,
            headers: { 'x-wp-totalpages': '1' },
        },
        [owl]: { body: fixture('hogwarts.test/pages/owl-post-delays.html'), contentType: HTML },
        [quidditch]: { body: '<title>Quidditch</title><p>Tryouts</p>', contentType: HTML },
        [about]: { body: '<title>About</title><p>Founded in 990.</p>', contentType: HTML },
        ...extra,
    }
}

// The WordPress REST API is disabled: 401 on the posts endpoint. The sitemap serves the site.
function restDisabled(): Record<string, Canned> {
    return {
        [restPosts]: {
            status: 401,
            body: fixture('gringotts.test/wp-json/wp-json-forbidden.json'),
            contentType: JSON_TYPE,
        },
        [`${HOGWARTS}/wp-sitemap.xml`]: {
            body: fixture('hogwarts.test/wp-sitemap.xml'),
            contentType: 'application/xml',
        },
        [`${HOGWARTS}/wp-sitemap-posts-post-1.xml`]: {
            body: fixture('hogwarts.test/wp-sitemap-posts-post-1.xml'),
            contentType: 'application/xml',
        },
        [`${HOGWARTS}/wp-sitemap-posts-page-1.xml`]: {
            body: fixture('hogwarts.test/wp-sitemap-posts-page-1.xml'),
            contentType: 'application/xml',
        },
        [owl]: { body: fixture('hogwarts.test/pages/owl-post-delays.html'), contentType: HTML },
        [quidditch]: { body: '<title>Quidditch</title><p>Tryouts</p>', contentType: HTML },
        [about]: { body: '<title>About</title><p>Founded in 990.</p>', contentType: HTML },
    }
}

describe('fetchSite', () => {
    it('reads a live site through REST, with each page read and titled', async () => {
        const fetcher = stubFetcher(restSite())
        const snap = await fetchSite(fetcher, { kind: 'url', origin: HOGWARTS }, OPTS)
        expect(snap.kind).toBe('live')
        if (snap.kind !== 'live') return
        expect(snap.source).toBe('rest')
        expect(snap.pages.map((p) => p.url)).toEqual(
            expect.arrayContaining([owl, quidditch, about]),
        )
        expect(snap.pages).toHaveLength(3)
        expect(snap.security).toEqual([])
        expect(snap.errors).toEqual([])
    })

    it('falls back to the sitemap when REST is disabled, and says so', async () => {
        const fetcher = stubFetcher(restDisabled())
        const snap = await fetchSite(fetcher, { kind: 'url', origin: HOGWARTS }, OPTS)
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(snap.source).toBe('sitemap')
        expect(snap.pages).toHaveLength(3)
        expect(snap.notices[0]?.message).toBe(
            'REST API unavailable (posts: HTTP 401); read the sitemap instead',
        )
    })

    it('with source "rest", a disabled REST API is an error and the sitemap is not tried', async () => {
        const fetcher = stubFetcher(restDisabled())
        const snap = await fetchSite(
            fetcher,
            { kind: 'url', origin: HOGWARTS },
            {
                ...OPTS,
                source: 'rest',
            },
        )
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(snap.source).toBeNull()
        expect(snap.pages).toEqual([])
        expect(snap.errors).toEqual([{ url: HOGWARTS, message: 'REST API: posts: HTTP 401' }])
        expect(fetcher.requests.some((r) => r.includes('sitemap'))).toBe(false)
    })

    it('records a page that fails and keeps reading the rest', async () => {
        const routes = restSite()
        delete routes[quidditch]
        const snap = await fetchSite(stubFetcher(routes), { kind: 'url', origin: HOGWARTS }, OPTS)
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(snap.pages.map((p) => p.url).sort()).toEqual([about, owl].sort())
        expect(snap.errors).toEqual([{ url: quidditch, message: 'HTTP 404' }])
    })

    it('never requests a link or an inventory entry that is off the site', async () => {
        const routes = restSite({
            [restPages]: {
                body: JSON.stringify([
                    { link: 'https://knockturn.test/steal/', title: { rendered: 'Elsewhere' } },
                ]),
                contentType: JSON_TYPE,
                headers: { 'x-wp-totalpages': '1' },
            },
        })
        const fetcher = stubFetcher(routes)
        const snap = await fetchSite(fetcher, { kind: 'url', origin: HOGWARTS }, OPTS)
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(fetcher.requests.some((r) => r.includes('knockturn.test'))).toBe(false)
        expect(snap.notices).toContainEqual({
            url: 'https://knockturn.test/steal/',
            message: 'outside the site; not read',
        })
    })

    it('reads no more pages than maxPages', async () => {
        const fetcher = stubFetcher(restSite())
        const snap = await fetchSite(fetcher, { kind: 'url', origin: HOGWARTS }, { maxPages: 1 })
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(snap.pages).toHaveLength(1)
        expect(
            fetcher.requests.filter((r) => r.includes('/2026/') || r.includes('/about/')),
        ).toHaveLength(1)
        expect(snap.notices).toContainEqual({
            url: HOGWARTS,
            message: 'the inventory was cut at the cap of 1; more pages exist and were not listed',
        })
    })

    it('says nothing when the inventory holds exactly the cap', async () => {
        const post = (slug: string) => ({
            link: `${HOGWARTS}/${slug}/`,
            title: { rendered: slug },
            modified_gmt: '2026-11-01T08:12:44',
        })
        const routes = restSite({
            [restPosts]: {
                body: JSON.stringify([post('a'), post('b')]),
                contentType: JSON_TYPE,
                headers: { 'x-wp-totalpages': '1' },
            },
            [restPages]: {
                body: '[]',
                contentType: JSON_TYPE,
                headers: { 'x-wp-totalpages': '1' },
            },
            [`${HOGWARTS}/a/`]: { body: '<title>A</title><p>Copy</p>', contentType: HTML },
            [`${HOGWARTS}/b/`]: { body: '<title>B</title><p>Copy</p>', contentType: HTML },
        })
        const snap = await fetchSite(
            stubFetcher(routes),
            { kind: 'url', origin: HOGWARTS },
            {
                maxPages: 2,
            },
        )
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(snap.pages).toHaveLength(2)
        expect(snap.notices.filter((n) => n.message.includes('cut'))).toEqual([])
    })

    it('excludes author archives from the inventory, and says how many', async () => {
        const routes = restSite({
            [restPages]: {
                body: JSON.stringify([
                    {
                        link: `${HOGWARTS}/author/minerva/`,
                        title: { rendered: 'minerva' },
                        modified_gmt: '2026-11-01T08:12:44',
                    },
                ]),
                contentType: JSON_TYPE,
                headers: { 'x-wp-totalpages': '1' },
            },
        })
        const fetcher = stubFetcher(routes)
        const snap = await fetchSite(fetcher, { kind: 'url', origin: HOGWARTS }, OPTS)
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(fetcher.requests.some((r) => r.includes('/author/'))).toBe(false)
        expect(snap.pages.map((p) => p.url).sort()).toEqual([owl, quidditch].sort())
        expect(snap.notices).toContainEqual({
            url: HOGWARTS,
            message:
                '1 archive page(s) not read (author, category, tag): generated by WordPress, not a page someone wrote',
        })
    })

    it('excludes category and tag archives too, with one count', async () => {
        const routes = restSite({
            [restPages]: {
                body: JSON.stringify([
                    { link: `${HOGWARTS}/category/news/`, title: { rendered: 'News' } },
                    { link: `${HOGWARTS}/tag/owls/`, title: { rendered: 'Owls' } },
                ]),
                contentType: JSON_TYPE,
                headers: { 'x-wp-totalpages': '1' },
            },
        })
        const fetcher = stubFetcher(routes)
        const snap = await fetchSite(fetcher, { kind: 'url', origin: HOGWARTS }, OPTS)
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(fetcher.requests.some((r) => /\/(category|tag)\//.test(r))).toBe(false)
        expect(snap.notices).toContainEqual({
            url: HOGWARTS,
            message:
                '2 archive page(s) not read (author, category, tag): generated by WordPress, not a page someone wrote',
        })
    })

    it('reports a network failure on the inventory as an error, not a throw', async () => {
        const snap = await fetchSite(
            failingFetcher('timeout'),
            { kind: 'url', origin: HOGWARTS },
            OPTS,
        )
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(snap.source).toBeNull()
        expect(snap.errors[0]?.message).toContain('no inventory')
    })

    it('an export is read without a fetch', async () => {
        const fetcher = stubFetcher({})
        const snap = await fetchSite(
            fetcher,
            { kind: 'wxr', xml: new TextDecoder().decode(fixture('hogwarts.test/export.xml')) },
            OPTS,
        )
        expect(snap.kind).toBe('wxr')
        if (snap.kind !== 'wxr') return
        expect(snap.pages).toHaveLength(2)
        expect(snap.notices.map((n) => n.message)).toEqual([
            '1 item(s) not read: draft post',
            '1 item(s) not read: attachment (media, not a page)',
        ])
        expect(fetcher.requests).toEqual([])
    })

    it('a site given as something that is not a URL is an error, not a fetch', async () => {
        const fetcher = stubFetcher({})
        const snap = await fetchSite(fetcher, { kind: 'url', origin: 'hogwarts' }, OPTS)
        if (snap.kind !== 'live') throw new Error('expected a live snapshot')
        expect(snap.errors).toEqual([{ url: 'hogwarts', message: 'not an absolute URL' }])
        expect(fetcher.requests).toEqual([])
    })
})

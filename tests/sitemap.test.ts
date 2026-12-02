import { gzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { MAX_SITEMAP_FETCHES, readSitemap } from '../src/server/sources/sitemap'
import { type Canned, fixture, stubFetcher } from './support/stub'

const HOGWARTS = 'https://hogwarts.test'
const GRINGOTTS = 'https://gringotts.test'
const XML = 'application/xml; charset=UTF-8'

describe('readSitemap', () => {
    it('reads the WordPress core sitemap at /wp-sitemap.xml', async () => {
        const fetcher = stubFetcher({
            [`${HOGWARTS}/wp-sitemap.xml`]: {
                body: fixture('hogwarts.test/wp-sitemap.xml'),
                contentType: XML,
            },
            [`${HOGWARTS}/wp-sitemap-posts-post-1.xml`]: {
                body: fixture('hogwarts.test/wp-sitemap-posts-post-1.xml'),
                contentType: XML,
            },
            [`${HOGWARTS}/wp-sitemap-posts-page-1.xml`]: {
                body: fixture('hogwarts.test/wp-sitemap-posts-page-1.xml'),
                contentType: XML,
            },
        })
        const read = await readSitemap(fetcher, HOGWARTS, 100)
        expect(read.ok).toBe(true)
        if (!read.ok) return
        expect(read.from).toBe('/wp-sitemap.xml')
        expect(read.pages.map((p) => p.url)).toEqual([
            'https://hogwarts.test/2026/11/01/owl-post-delays/',
            'https://hogwarts.test/2026/10/20/quidditch-tryouts/',
            'https://hogwarts.test/about/',
        ])
        // A sitemap has no titles: they come when each page is read.
        expect(read.pages[0]?.title).toBe('')
        expect(read.pages[0]?.modifiedAt).toBe('2026-11-01T08:12:44+00:00')
        expect(read.errors).toEqual([])
        // Archive sitemaps (authors, categories, tags) are listed, and never fetched.
        expect(read.notices).toEqual([
            {
                url: 'https://hogwarts.test/wp-sitemap-users-1.xml',
                message: 'archive sitemap; not read',
            },
            {
                url: 'https://hogwarts.test/wp-sitemap-taxonomies-category-1.xml',
                message: 'archive sitemap; not read',
            },
            {
                url: 'https://hogwarts.test/wp-sitemap-taxonomies-post_tag-1.xml',
                message: 'archive sitemap; not read',
            },
        ])
        for (const url of [
            'https://hogwarts.test/wp-sitemap-users-1.xml',
            'https://hogwarts.test/wp-sitemap-taxonomies-category-1.xml',
            'https://hogwarts.test/wp-sitemap-taxonomies-post_tag-1.xml',
        ]) {
            expect(fetcher.requests).not.toContain(url)
        }
    })

    it('falls through to a plugin index with a gzipped child', async () => {
        const fetcher = stubFetcher({
            [`${GRINGOTTS}/sitemap_index.xml`]: {
                body: fixture('gringotts.test/sitemap_index.xml'),
                contentType: XML,
            },
            [`${GRINGOTTS}/post-sitemap.xml.gz`]: {
                body: fixture('gringotts.test/post-sitemap.xml.gz'),
                contentType: 'application/x-gzip',
            },
            [`${GRINGOTTS}/page-sitemap.xml`]: {
                body: fixture('gringotts.test/page-sitemap.xml'),
                contentType: XML,
            },
        })
        const read = await readSitemap(fetcher, GRINGOTTS, 100)
        expect(read.ok).toBe(true)
        if (!read.ok) return
        expect(read.from).toBe('/sitemap_index.xml')
        expect(read.pages.map((p) => p.path)).toEqual([
            '/treasure-care/',
            '/goblin-fees/',
            '/vault/',
        ])
        // The candidates are tried in order: the core path first, then the plugin path.
        expect(fetcher.requests.slice(0, 2)).toEqual([
            `${GRINGOTTS}/wp-sitemap.xml`,
            `${GRINGOTTS}/sitemap_index.xml`,
        ])
    })

    it('reads a hand-made /sitemap.xml last', async () => {
        const fetcher = stubFetcher({
            [`${GRINGOTTS}/sitemap.xml`]: {
                body: fixture('gringotts.test/page-sitemap.xml'),
                contentType: XML,
            },
        })
        const read = await readSitemap(fetcher, GRINGOTTS, 100)
        expect(read.ok && read.from).toBe('/sitemap.xml')
    })

    it('reports every path it tried when none parses', async () => {
        const read = await readSitemap(stubFetcher({}), GRINGOTTS, 100)
        expect(read).toEqual({
            ok: false,
            reason: '/wp-sitemap.xml: HTTP 404; /sitemap_index.xml: HTTP 404; /sitemap.xml: HTTP 404',
        })
    })

    it('records a child that is not gzip, not XML, or too large, and keeps the rest', async () => {
        const huge = gzipSync(Buffer.alloc(11 * 1024 * 1024, 0x61))
        const routes: Record<string, Canned> = {
            [`${GRINGOTTS}/sitemap_index.xml`]: {
                body: fixture('gringotts.test/sitemap_index.xml'),
                contentType: XML,
            },
            [`${GRINGOTTS}/post-sitemap.xml.gz`]: { body: huge, contentType: 'application/x-gzip' },
            [`${GRINGOTTS}/page-sitemap.xml`]: { body: 'not xml at all <<', contentType: XML },
        }
        const read = await readSitemap(stubFetcher(routes), GRINGOTTS, 100)
        expect(read.ok).toBe(true)
        if (!read.ok) return
        expect(read.pages).toEqual([])
        expect(read.errors.map((e) => e.message)).toEqual([
            'gzip could not be read, or expands past the cap',
            expect.stringContaining('not XML'),
        ])
    })

    it('does not read a child sitemap on another host', async () => {
        const index = `<?xml version="1.0"?><sitemapindex><sitemap><loc>https://cdn.gringotts.test/s.xml</loc></sitemap></sitemapindex>`
        const fetcher = stubFetcher({
            [`${GRINGOTTS}/sitemap.xml`]: { body: index, contentType: XML },
        })
        const read = await readSitemap(fetcher, GRINGOTTS, 100)
        expect(read.ok && read.errors).toEqual([
            { url: 'https://cdn.gringotts.test/s.xml', message: 'outside the site; not read' },
        ])
        expect(fetcher.requests.some((r) => r.includes('cdn.gringotts.test'))).toBe(false)
    })

    it('reads an index that points to an index, and refuses a third level', async () => {
        const link = (loc: string) => `<sitemap><loc>${loc}</loc></sitemap>`
        const urlset = (loc: string) =>
            `<?xml version="1.0"?><urlset><url><loc>${loc}</loc></url></urlset>`
        const index = (...children: string[]) =>
            `<?xml version="1.0"?><sitemapindex>${children.join('')}</sitemapindex>`
        const fetcher = stubFetcher({
            [`${GRINGOTTS}/sitemap.xml`]: {
                body: index(link(`${GRINGOTTS}/level-1.xml`)),
                contentType: XML,
            },
            [`${GRINGOTTS}/level-1.xml`]: {
                body: index(link(`${GRINGOTTS}/level-2.xml`)),
                contentType: XML,
            },
            [`${GRINGOTTS}/level-2.xml`]: {
                body: index(link(`${GRINGOTTS}/level-3.xml`)),
                contentType: XML,
            },
            [`${GRINGOTTS}/level-3.xml`]: {
                body: urlset(`${GRINGOTTS}/deep/`),
                contentType: XML,
            },
        })
        const read = await readSitemap(fetcher, GRINGOTTS, 100)
        expect(read.ok && read.pages).toEqual([])
        expect(read.ok && read.errors).toEqual([
            {
                url: `${GRINGOTTS}/level-3.xml`,
                message: 'sitemap index nested too deep; not read',
            },
        ])
        expect(fetcher.requests).not.toContain(`${GRINGOTTS}/level-3.xml`)
    })

    it('caps the number of sitemap files fetched', async () => {
        const children = Array.from(
            { length: MAX_SITEMAP_FETCHES + 5 },
            (_, i) => `<sitemap><loc>${GRINGOTTS}/part-${i}.xml</loc></sitemap>`,
        ).join('')
        const routes: Record<string, Canned> = {
            [`${GRINGOTTS}/sitemap.xml`]: {
                body: `<?xml version="1.0"?><sitemapindex>${children}</sitemapindex>`,
                contentType: XML,
            },
        }
        const fetcher = stubFetcher(routes)
        const read = await readSitemap(fetcher, GRINGOTTS, 100)
        // The root is one of the MAX_SITEMAP_FETCHES, so 19 children are requested at most.
        expect(fetcher.requests.filter((r) => r.includes('/part-'))).toHaveLength(
            MAX_SITEMAP_FETCHES - 1,
        )
        // 25 children, 19 fetched, the other 6 refused by the cap.
        expect(read.ok && read.errors.filter((e) => e.message.includes('more than'))).toHaveLength(
            6,
        )
    })
})

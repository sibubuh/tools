import { describe, expect, it } from 'vitest'
import { MAX_WXR_BYTES, readWxr } from '../src/server/sources/wxr'
import { fixture } from './support/stub'

const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes)

describe('readWxr', () => {
    it('keeps published posts and pages, and drops drafts and attachments', () => {
        const read = readWxr(text(fixture('hogwarts.test/export.xml')))
        expect(read.siteUrl).toBe('https://hogwarts.test')
        expect(read.errors).toEqual([])
        expect(read.notices).toEqual([
            { url: '(export)', message: '1 item(s) not read: draft post' },
            { url: '(export)', message: '1 item(s) not read: attachment (media, not a page)' },
        ])
        expect(read.pages.map((p) => p.url)).toEqual([
            'https://hogwarts.test/2026/11/01/owl-post-delays/',
            'https://hogwarts.test/about/',
        ])
        const [post] = read.pages
        expect(post).toMatchObject({
            title: 'Owl Post & the Delays',
            path: '/2026/11/01/owl-post-delays/',
            modifiedAt: '2026-11-01T08:12:44Z',
        })
        expect(post?.body.headings).toEqual([{ level: 2, text: 'What the owls said' }])
        expect(post?.body.images).toEqual({ total: 2, missingAlt: 1 })
        // A WXR page has a body and no head or status.
        expect(post).not.toHaveProperty('head')
        expect(post).not.toHaveProperty('status')
    })

    it('refuses an export with an external entity (XXE)', () => {
        const read = readWxr(text(fixture('knockturn/xxe.xml')))
        expect(read.pages).toEqual([])
        expect(read.errors).toEqual([
            { url: '(export)', message: 'document type declarations are refused' },
        ])
    })

    it('refuses an export with entity expansion (billion laughs)', () => {
        const read = readWxr(text(fixture('knockturn/billion-laughs.xml')))
        expect(read.pages).toEqual([])
        expect(read.errors[0]?.message).toBe('document type declarations are refused')
    })

    it('refuses an export over the 20 MiB cap, measured in UTF-8 bytes', () => {
        // 'é' is two bytes: this text is under the cap in characters and over it in bytes.
        const xml = 'é'.repeat(Math.ceil(MAX_WXR_BYTES * 0.6))
        expect(xml.length).toBeLessThan(MAX_WXR_BYTES)
        const read = readWxr(xml)
        expect(read.pages).toEqual([])
        expect(read.errors[0]?.message).toMatch(/is \d+ bytes; the cap is 20971520/)
    })

    it('reads a post with no modified date or title, and says nothing about them', () => {
        const xml = `<?xml version="1.0"?><rss xmlns:wp="x" xmlns:content="y"><channel><link>https://hogsmeade.test</link>
<item><link>https://hogsmeade.test/hi/</link><wp:post_type>post</wp:post_type><wp:status>publish</wp:status></item>
</channel></rss>`
        const read = readWxr(xml)
        expect(read.pages).toEqual([
            {
                url: 'https://hogsmeade.test/hi/',
                path: '/hi/',
                title: '',
                modifiedAt: null,
                body: {
                    text: '',
                    wordCount: 0,
                    headings: [],
                    images: { total: 0, missingAlt: 0 },
                    links: { internal: [], external: [] },
                },
            },
        ])
    })

    it('accepts a <!DOCTYPE inside a CDATA code sample of a post', () => {
        const xml = `<?xml version="1.0"?><rss xmlns:wp="x" xmlns:content="y"><channel><link>https://diagonalley.test</link>
<item><title>Doctype demo</title><link>https://diagonalley.test/doctype/</link>
<content:encoded><![CDATA[<pre>&lt;!DOCTYPE html&gt;</pre><p><!DOCTYPE html></p>]]></content:encoded>
<wp:post_type>post</wp:post_type><wp:status>publish</wp:status></item>
</channel></rss>`
        const read = readWxr(xml)
        expect(read.errors).toEqual([])
        expect(read.pages).toHaveLength(1)
    })

    it('says a file that is not a WordPress export is not one', () => {
        const read = readWxr('<html><body>hello</body></html>')
        expect(read.errors).toEqual([
            { url: '(export)', message: 'not a WordPress export (no rss channel)' },
        ])
    })

    it('says an export with no published pages has none', () => {
        const xml = `<?xml version="1.0"?><rss xmlns:wp="x"><channel><link>https://azkaban.test</link>
<item><link>https://azkaban.test/d/</link><wp:post_type>post</wp:post_type><wp:status>draft</wp:status></item>
</channel></rss>`
        const read = readWxr(xml)
        expect(read.pages).toEqual([])
        expect(read.errors).toEqual([
            { url: '(export)', message: 'no published posts or pages in the export' },
        ])
    })
})

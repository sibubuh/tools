import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bodyOfFragment, parseLivePage, plainText, readPage } from '../src/server/sources/html'
import { fixture, stubFetcher } from './support/stub'

// The parser is the one thing a test cannot make fail with bad markup: cheerio is lenient. The
// mock throws on demand, to prove a parser failure becomes a message, not a crash.
const parser = vi.hoisted(() => ({ fail: false }))
vi.mock('cheerio', async (importOriginal) => {
    const actual = await importOriginal<typeof import('cheerio')>()
    return {
        ...actual,
        load: (...args: Parameters<typeof actual.load>) => {
            if (parser.fail) throw new Error('parser exploded')
            return actual.load(...args)
        },
    }
})

const REF = {
    url: 'https://hogwarts.test/2026/11/01/owl-post-delays/',
    path: '/2026/11/01/owl-post-delays/',
    title: 'from the sitemap',
    modifiedAt: null,
}
const HTML = 'text/html; charset=UTF-8'

beforeEach(() => {
    parser.fail = false
})

describe('parseLivePage', () => {
    it('reads the head of a real-shaped WordPress page', () => {
        const read = parseLivePage(fixture('hogwarts.test/pages/owl-post-delays.html'), HTML, REF)
        expect(read.ok).toBe(true)
        if (!read.ok) return
        const { head, title, status } = read.page
        expect(status).toBe(200)
        expect(title).toBe('Owl Post & the Delays – Hogwarts')
        expect(head).toEqual({
            description: 'Why the owls were late this term.',
            canonicals: ['https://hogwarts.test/2026/11/01/owl-post-delays/'],
            robots: 'index, follow',
            lang: 'en-US',
            generator: 'WordPress 6.8.2',
            viewport: 'width=device-width, initial-scale=1',
            openGraph: { 'og:title': 'Owl Post & the Delays', 'og:type': 'article' },
            twitter: { 'twitter:card': 'summary_large_image' },
        })
        expect(read.notices).toEqual([])
    })

    it('reads the body: headings, images, and links classified by site', () => {
        const read = parseLivePage(fixture('hogwarts.test/pages/owl-post-delays.html'), HTML, REF)
        if (!read.ok) throw new Error('expected a page')
        const { body } = read.page
        expect(body.headings).toEqual([
            { level: 1, text: 'Owl Post & the Delays' },
            { level: 2, text: 'What the owls said' },
        ])
        expect(body.images).toEqual({ total: 2, missingAlt: 1 })
        // Links are as the page has them, header nav included, and not deduplicated.
        expect(body.links.internal).toEqual([
            'https://hogwarts.test/',
            'https://hogwarts.test/about/',
            'https://hogwarts.test/about/',
        ])
        expect(body.links.external).toEqual(['https://www.example.com/owls'])
        expect(body.text).not.toContain('window.tracking')
        expect(body.wordCount).toBeGreaterThan(20)
    })

    it('decodes entities once: &amp;amp; is shown as &amp;', () => {
        const read = parseLivePage(
            bytes(
                '<html><head><title>Tom &amp;amp; Jerry</title></head><body><p>a &amp;amp; b</p></body></html>',
            ),
            HTML,
            REF,
        )
        if (!read.ok) throw new Error('expected a page')
        expect(read.page.title).toBe('Tom &amp; Jerry')
        expect(read.page.body.text).toBe('a &amp; b')
    })

    it('keeps two canonicals as two, so the duplicate is a finding, not a silent pick', () => {
        const read = parseLivePage(
            bytes(
                '<html><head><link rel="canonical" href="/a/"><link rel="canonical" href="/b/"></head><body>x</body></html>',
            ),
            HTML,
            REF,
        )
        if (!read.ok) throw new Error('expected a page')
        expect(read.page.head.canonicals).toEqual([
            'https://hogwarts.test/a/',
            'https://hogwarts.test/b/',
        ])
    })

    it('records no canonical as an empty list', () => {
        const read = parseLivePage(bytes('<html><head></head><body>x</body></html>'), HTML, REF)
        if (!read.ok) throw new Error('expected a page')
        expect(read.page.head.canonicals).toEqual([])
    })

    it('reads a windows-1252 page labelled UTF-8 as windows-1252, with a notice', () => {
        const read = parseLivePage(
            fixture('knockturn/cp1252-declared-utf8.html'),
            'text/html; charset=utf-8',
            REF,
        )
        if (!read.ok) throw new Error('expected a page')
        expect(read.page.body.text).toContain('Café – fees are due at the counter.')
        expect(read.notices).toEqual([
            {
                url: REF.url,
                message: `declares utf-8 but the bytes are not valid UTF-8; read as windows-1252 (${REF.url})`,
            },
        ])
    })

    it('reads a page with an unknown charset as UTF-8, with a notice', () => {
        const read = parseLivePage(bytes('<p>plain</p>'), 'text/html; charset=x-unknown', REF)
        if (!read.ok) throw new Error('expected a page')
        expect(read.notices[0]?.message).toBe('unknown charset x-unknown; read as UTF-8')
    })

    it('reads a meta charset when the header names none', () => {
        const read = parseLivePage(
            bytes('<meta charset="windows-1252"><p>Café</p>', 'latin1'),
            'text/html',
            REF,
        )
        if (!read.ok) throw new Error('expected a page')
        expect(read.page.body.text).toBe('Café')
    })

    it('says a client-rendered page has no visible text', () => {
        const read = parseLivePage(fixture('gringotts.test/pages/vault.html'), HTML, {
            ...REF,
            url: 'https://gringotts.test/vault/',
        })
        if (!read.ok) throw new Error('expected a page')
        expect(read.page.body.wordCount).toBe(0)
        expect(read.notices).toEqual([
            {
                url: 'https://gringotts.test/vault/',
                message: 'no visible text in the HTML; the page may render in the browser',
            },
        ])
    })
})

describe('readPage', () => {
    it('is a message, not a throw, when the parser fails', async () => {
        parser.fail = true
        const fetcher = stubFetcher({ [REF.url]: { body: '<p>x</p>', contentType: HTML } })
        const read = await readPage(fetcher, REF)
        expect(read).toEqual({
            ok: false,
            message: 'could not parse the HTML: parser exploded',
        })
    })

    it('refuses a non-HTML answer without parsing it', async () => {
        const fetcher = stubFetcher({ [REF.url]: { body: '{}', contentType: 'application/json' } })
        const read = await readPage(fetcher, REF)
        expect(read).toEqual({ ok: false, message: 'not HTML (application/json)' })
    })

    it('records a non-200 status as a message', async () => {
        const fetcher = stubFetcher({ [REF.url]: { status: 404, body: '', contentType: HTML } })
        const read = await readPage(fetcher, REF)
        expect(read).toEqual({ ok: false, message: 'HTTP 404' })
    })
})

describe('bodyOfFragment and plainText', () => {
    it('reads a WXR post body with no html or body wrapper', () => {
        const body = bodyOfFragment(
            '<p>Owls were late.</p><h2>Why</h2><img src="a.jpg"><script>x()</script>',
            'https://hogwarts.test/post/',
        )
        expect(body.text).toBe('Owls were late.\nWhy')
        expect(body.headings).toEqual([{ level: 2, text: 'Why' }])
        expect(body.images).toEqual({ total: 1, missingAlt: 1 })
    })

    it('keeps a source line break inside a paragraph as a space, not a block break', () => {
        const body = bodyOfFragment('<p>Owls were\n    late.</p>', 'https://hogwarts.test/post/')
        expect(body.text).toBe('Owls were late.')
    })

    it('keeps a heading and the paragraph after it as two blocks', () => {
        const body = bodyOfFragment(
            '<h2>Tentang Kami</h2><p>Kami adalah bank.</p>',
            'https://hogwarts.test/post/',
        )
        expect(body.text).toBe('Tentang Kami\nKami adalah bank.')
        expect(body.headings).toEqual([{ level: 2, text: 'Tentang Kami' }])
    })

    it('decodes a rendered title once', () => {
        expect(plainText('Quidditch Tryouts &#8211; 2026')).toBe('Quidditch Tryouts – 2026')
    })
})

function bytes(markup: string, encoding: 'utf8' | 'latin1' = 'utf8'): Uint8Array {
    return Buffer.from(markup, encoding)
}

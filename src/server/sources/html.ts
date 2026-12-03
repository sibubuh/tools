// Reads one page's HTML into a LivePage (head and body) and a WXR post's content into a PageBody.
// The markup is untrusted: cheerio parses and never runs it, and every entity is decoded once, at
// this boundary, since a second decode would turn `&amp;lt;` into a tag.

import { type CheerioAPI, load } from 'cheerio'
import type { Fetcher, LivePage, PageBody, PageHead, PageRef, ScanNotice } from '../../lib/types'
import { sameSite } from '../http'

export type PageRead =
    | { ok: true; page: LivePage; notices: ScanNotice[] }
    | { ok: false; message: string }

/**
 * Requests one inventoried page through the injected fetcher and reads it. A failure or a
 * non-200 answer is a message, never a throw: the caller records it on the snapshot.
 * @since 0.1.0
 */
export async function readPage(fetcher: Fetcher, ref: PageRef): Promise<PageRead> {
    const outcome = await fetcher.send({ method: 'GET', url: ref.url })
    if (outcome.kind === 'failure')
        return { ok: false, message: `${outcome.reason}: ${outcome.detail}` }
    if (outcome.status !== 200) return { ok: false, message: `HTTP ${outcome.status}` }
    if (!outcome.contentType || !/text\/html|application\/xhtml/i.test(outcome.contentType)) {
        return { ok: false, message: `not HTML (${outcome.contentType ?? 'no content type'})` }
    }
    try {
        return parseLivePage(outcome.bytes, outcome.contentType, ref)
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error)
        return { ok: false, message: `could not parse the HTML: ${reason}` }
    }
}

// Exported for tests that hand over bytes directly.
export function parseLivePage(
    bytes: Uint8Array,
    contentType: string | null,
    ref: PageRef,
): Extract<PageRead, { ok: true }> {
    const { text, notices: decodingNotices } = decodeHtml(bytes, contentType, ref.url)
    const $ = load(text)
    const head = readHead($, ref.url)
    $('script, style, noscript, template').remove()
    const body = readBody($, $('body'), ref.url)
    const notices: ScanNotice[] = decodingNotices.map((message) => ({ url: ref.url, message }))
    if (body.wordCount === 0) {
        notices.push({
            url: ref.url,
            message: 'no visible text in the HTML; the page may render in the browser',
        })
    }
    const title = $('title').first().text().replace(/\s+/g, ' ').trim()
    return {
        ok: true,
        page: {
            ...ref,
            title: title || ref.title,
            status: 200,
            body,
            head,
        },
        notices,
    }
}

/**
 * The body of a WXR post's `content:encoded`, an HTML fragment with no `<html>` or `<body>`.
 * @since 0.1.0
 */
export function bodyOfFragment(html: string, base: string): PageBody {
    const $ = load(html, {}, false)
    $('script, style, noscript, template').remove()
    return readBody($, $.root(), base)
}

/**
 * The plain text of an HTML fragment, with its entities decoded once. For a field WordPress
 * serves HTML-escaped, such as `title.rendered` in the REST API.
 * @since 0.1.0
 */
export function plainText(html: string): string {
    return load(html, {}, false).text().replace(/\s+/g, ' ').trim()
}

/**
 * Decodes the bytes once. The declared charset wins; a page that declares UTF-8 but is not is read
 * as windows-1252 and says so, rather than showing replacement characters. Exported so the speed
 * check's own HTML read shares one decode rather than growing a second one.
 * @since 0.2.0
 */
export function decodeHtml(
    bytes: Uint8Array,
    contentType: string | null,
    url: string,
): { text: string; notices: string[] } {
    const declared = charsetOf(contentType) ?? sniffMetaCharset(bytes)
    if (declared === null || /^utf-?8$/i.test(declared)) {
        try {
            return {
                text: new TextDecoder('utf-8', { fatal: true }).decode(bytes),
                notices: [],
            }
        } catch {
            const why = declared
                ? `declares ${declared} but the bytes are not valid UTF-8`
                : 'declares no charset and the bytes are not valid UTF-8'
            return {
                text: new TextDecoder('windows-1252').decode(bytes),
                notices: [`${why}; read as windows-1252 (${url})`],
            }
        }
    }
    try {
        return { text: new TextDecoder(declared).decode(bytes), notices: [] }
    } catch {
        return {
            text: new TextDecoder('utf-8').decode(bytes),
            notices: [`unknown charset ${declared}; read as UTF-8`],
        }
    }
}

function charsetOf(contentType: string | null): string | null {
    const match = contentType?.match(/charset\s*=\s*"?([^";\s]+)/i)
    return match?.[1] ?? null
}

// The charset a `<meta>` declares, read from the first 2 KiB as latin1, which cannot fail.
function sniffMetaCharset(bytes: Uint8Array): string | null {
    const head = new TextDecoder('latin1').decode(bytes.subarray(0, 2048))
    const match = head.match(/<meta[^>]+charset\s*=\s*["']?\s*([\w-]+)/i)
    return match?.[1] ?? null
}

function readHead($: CheerioAPI, base: string): PageHead {
    const attr = (selector: string, name: string): string | null => {
        const value = $(selector).first().attr(name)
        return value === undefined ? null : value.trim()
    }
    return {
        description: attr('meta[name="description"]', 'content'),
        canonicals: $('link[rel~="canonical"]')
            .toArray()
            .map((el) => $(el).attr('href'))
            .filter((href): href is string => href !== undefined && href.trim() !== '')
            .map((href) => absolute(href.trim(), base)),
        robots: attr('meta[name="robots"]', 'content'),
        lang: attr('html', 'lang'),
        generator: attr('meta[name="generator"]', 'content'),
        viewport: attr('meta[name="viewport"]', 'content'),
        openGraph: tags($, 'meta[property^="og:"]', 'property'),
        twitter: tags($, 'meta[name^="twitter:"], meta[property^="twitter:"]', 'name'),
    }
}

// The first occurrence of each tag wins; a repeated tag is not a second value.
function tags($: CheerioAPI, selector: string, keyAttr: string): Record<string, string> {
    const out: Record<string, string> = {}
    $(selector).each((_, el) => {
        const key = $(el).attr(keyAttr) ?? $(el).attr('property') ?? $(el).attr('name')
        const value = $(el).attr('content')
        if (key && value !== undefined && !Object.hasOwn(out, key)) out[key] = value.trim()
    })
    return out
}

// The scope is a whole cheerio selection: the body of a page, or the root of a fragment.
type Scope = ReturnType<CheerioAPI>

const BLOCKS =
    'address, article, aside, blockquote, br, dd, div, dl, dt, figcaption, figure, footer, h1, h2, h3, h4, h5, h6, header, hr, li, main, nav, ol, p, pre, section, table, td, th, tr, ul'

// A marker that is not whitespace, so source line breaks and indentation never become block breaks.
const BLOCK_END = '\u0001'

function readBody($: CheerioAPI, scope: Scope, base: string): PageBody {
    // Block boundaries become newlines in `text`, so a rule can tell two blocks from one sentence.
    // Without the marker, "</h2><p>" would read as one run of words.
    scope.find(BLOCKS).after(BLOCK_END)
    const text = scope
        .text()
        .split(BLOCK_END)
        .map((block) => block.replace(/\s+/g, ' ').trim())
        .filter((block) => block !== '')
        .join('\n')
    const headings = scope
        .find('h1, h2, h3, h4, h5, h6')
        .toArray()
        .map((el) => ({
            level: Number(tagOf(el).slice(1)),
            text: $(el).text().replace(/\s+/g, ' ').trim(),
        }))
    const images = scope.find('img').toArray()
    const links: PageBody['links'] = { internal: [], external: [] }
    const origin = new URL(base)
    for (const el of scope.find('a[href]').toArray()) {
        const href = $(el).attr('href')?.trim() ?? ''
        if (href === '' || href.startsWith('#') || /^(mailto|tel|javascript|data):/i.test(href)) {
            continue
        }
        const target = tryUrl(href, base)
        if (target === null) continue
        if (sameSite(origin, target)) links.internal.push(target.href)
        else links.external.push(target.href)
    }
    return {
        text,
        wordCount: text.split(/\s+/).filter(Boolean).length,
        headings,
        images: {
            total: images.length,
            missingAlt: images.filter((el) => $(el).attr('alt') === undefined).length,
        },
        links,
    }
}

function tagOf(el: { name?: unknown }): string {
    return typeof el.name === 'string' ? el.name : ''
}

function absolute(href: string, base: string): string {
    return tryUrl(href, base)?.href ?? href
}

function tryUrl(href: string, base: string): URL | null {
    try {
        return new URL(href, base)
    } catch {
        return null
    }
}

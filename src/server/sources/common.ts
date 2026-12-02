// Helpers the source adapters share. None of them requests anything; the adapters take the Fetcher.

import { XMLParser } from 'fast-xml-parser'

const parser = new XMLParser({
    ignoreAttributes: true,
    // Keep every value a string: a post ID or a slug that looks like a number is still text.
    parseTagValue: false,
    processEntities: true,
})

/**
 * Parses an XML document a site or a user supplied. A document type declaration is refused: no
 * WordPress sitemap or export carries one, and an entity declaration is how XXE and entity
 * expansion reach a parser. Only the prolog is checked, so a CDATA code sample that mentions
 * `<!DOCTYPE` inside a post is not refused. Throws on anything it cannot read.
 * @since 0.1.0
 */
export function parseXml(xml: string): unknown {
    const firstElement = xml.search(/<[A-Za-z]/)
    const prolog = firstElement < 0 ? xml : xml.slice(0, firstElement)
    if (/<!DOCTYPE/i.test(prolog)) throw new Error('document type declarations are refused')
    return parser.parse(xml)
}

/**
 * A named child of a parsed XML node, or undefined. A text value or a missing node has no children.
 * @since 0.1.0
 */
export function fieldOf(node: unknown, name: string): unknown {
    if (typeof node !== 'object' || node === null || !(name in node)) return undefined
    return Reflect.get(node, name)
}

/**
 * A parsed child element as a list: XML gives one object for one child and an array for many.
 * @since 0.1.0
 */
export function list(value: unknown): unknown[] {
    if (value === undefined || value === null) return []
    return Array.isArray(value) ? value : [value]
}

/**
 * A parsed text value, trimmed. Anything that is not text reads as the empty string.
 * @since 0.1.0
 */
export function text(value: unknown): string {
    return typeof value === 'string' ? value.trim() : ''
}

/**
 * A WordPress GMT timestamp (`2026-11-01T08:12:44` or `2026-11-01 08:12:44`) as an ISO string.
 * @since 0.1.0
 */
export function gmt(value: string): string | null {
    if (value === '') return null
    const iso = value.replace(' ', 'T')
    return iso.endsWith('Z') ? iso : `${iso}Z`
}

/**
 * The pathname of an absolute URL, or null when it does not parse.
 * @since 0.1.0
 */
export function pathOf(url: string): string | null {
    try {
        return new URL(url).pathname
    } catch {
        return null
    }
}

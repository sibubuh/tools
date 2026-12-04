// Page builders for the comparison tests: a page as a snapshot holds it, with only the fields a
// test sets varying. No I/O.

import type { LivePage, PageBody, PageHead, PageRecord } from '../../src/lib/types'

const HOST = 'https://hogwarts.test'

/**
 * A WXR-shaped page at `path`, with a body of `text` (its word count is taken from it).
 * @since 0.1.0
 */
export function record(path: string, text: string, links: string[] = []): PageRecord {
    const body: PageBody = {
        text,
        wordCount: text.split(/\s+/).filter(Boolean).length,
        headings: [],
        images: { total: 0, missingAlt: 0 },
        links: { internal: links, external: [] },
    }
    return { url: `${HOST}${path}`, path, title: `Title of ${path}`, modifiedAt: null, body }
}

/**
 * A live page: a record plus a status and a head. Pass `head` to override any head field.
 * @since 0.1.0
 */
export function live(
    path: string,
    text: string,
    head: Partial<PageHead> = {},
    links: string[] = [],
): LivePage {
    const base: PageHead = {
        description:
            'A description of this page that is long enough to pass the length rule, written once.',
        canonicals: [`${HOST}${path}`],
        robots: null,
        lang: 'en',
        generator: null,
        viewport: 'width=device-width, initial-scale=1',
        openGraph: {},
        twitter: {},
    }
    return { ...record(path, text, links), status: 200, head: { ...base, ...head } }
}

/**
 * Filler copy of `words` words, so a page clears the thin threshold without a fixture.
 * @since 0.1.0
 */
export function words(count: number, seed = 'owl'): string {
    return Array.from({ length: count }, (_, i) => `${seed}${i % 7}`).join(' ')
}

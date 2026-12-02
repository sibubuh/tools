// Shared naming for findings: a page's id slug and the list of pages a site-wide finding names.
// Pure. An id is built from the rule and the page's path, never from a counter, so two scans of the
// same site produce the same ids.

// Beyond this many URLs a site-wide finding says "and N more", so the detail stays readable.
const NAMED = 10

/**
 * A page's path as an id segment: stable across runs and unique per URL, so `/About` and `/about/`
 * get two ids. Built from the raw path on purpose: the duplicate-path finding is what says they
 * are one page.
 * @since 0.1.0
 */
export function pageSlug(path: string): string {
    const slug = path
        .replace(/\//g, '_')
        .replace(/[^\p{L}\p{N}_.-]+/gu, '-')
        .replace(/^_/, '')
    return slug || 'home'
}

/**
 * The pages a site-wide finding names, in the order given, the first few in full.
 * @since 0.1.0
 */
export function namePages(urls: string[]): string {
    const shown = urls.slice(0, NAMED).join(', ')
    const more = urls.length - NAMED
    return more > 0 ? `${shown}, and ${more} more` : shown
}

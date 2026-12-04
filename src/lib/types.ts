// The domain types every module speaks. Types only: this file
// touches no I/O and carries no runtime code.

/**
 * One problem on one site, with its evidence and its fix. Every rule emits this shape.
 * @since 0.1.0
 */
export type Finding = {
    id: string
    category: 'content' | 'url' | 'typo' | 'seo' | 'security'
    severity: 'critical' | 'warning' | 'info'
    site: 'a' | 'b' | 'both'
    pageUrl?: string
    title: string
    detail: string
    suggestion: string
}

/**
 * A page as an inventory lists it, before its HTML is read. REST and the sitemap give this; for a
 * sitemap page the title is empty until the page is read.
 * @since 0.1.0
 */
export type PageRef = {
    url: string
    path: string
    title: string
    modifiedAt: string | null
}

/**
 * The visible content of a page: its text, its outline, its images, its links. Read from a live
 * page's rendered HTML, or from a WXR export's content.
 * @since 0.1.0
 */
export type PageBody = {
    text: string
    wordCount: number
    headings: { level: number; text: string }[]
    images: { total: number; missingAlt: number }
    links: { internal: string[]; external: string[] }
}

/**
 * A page with its body. A WXR export has these and nothing more: no head, no status.
 * @since 0.1.0
 */
export type PageRecord = PageRef & {
    body: PageBody
}

/**
 * The `<head>` metadata of a live page. REST carries none of it, so only a live page has it.
 * `canonicals` is a list, so "none" and "two or more" are told apart; both are SEO findings.
 * @since 0.1.0
 */
export type PageHead = {
    description: string | null
    canonicals: string[]
    robots: string | null
    lang: string | null
    generator: string | null
    viewport: string | null
    openGraph: Record<string, string>
    twitter: Record<string, string>
}

/**
 * A page fetched from a live site, with its status and head metadata.
 * @since 0.1.0
 */
export type LivePage = PageRecord & {
    status: number
    head: PageHead
}

/**
 * Something read but worth knowing, which is not a failure: a header that was missing, a source
 * that fell back. `errors` means "could not read"; `notices` means "read, but worth knowing".
 * @since 0.1.0
 */
export type ScanNotice = {
    url: string
    message: string
}

/**
 * A URL or a part of a site that could not be read. The scan records it and continues.
 * @since 0.1.0
 */
export type ScanError = {
    url: string
    message: string
}

/**
 * A site read over the network. It carries the passive security checks; a WXR export cannot.
 * @since 0.1.0
 */
export type LiveSnapshot = {
    kind: 'live'
    origin: string
    // null when neither inventory could be read; the errors say why.
    source: 'rest' | 'sitemap' | null
    pages: LivePage[]
    security: Finding[]
    // false when the security checks never saw the home page; the matrix must not show those rows as clear.
    securityRead: boolean
    errors: ScanError[]
    notices: ScanNotice[]
}

/**
 * A site read from an uploaded WXR export. No head metadata and no security report. Its notices
 * count what the export held and was not read (drafts, attachments, menu items).
 * @since 0.1.0
 */
export type WxrSnapshot = {
    kind: 'wxr'
    siteUrl: string | null
    pages: PageRecord[]
    errors: ScanError[]
    notices: ScanNotice[]
}

/**
 * One read site. A discriminated union, so a WXR snapshot cannot carry a security report.
 * @since 0.1.0
 */
export type SiteSnapshot = LiveSnapshot | WxrSnapshot

/**
 * What the scan form submits for one site.
 * @since 0.1.0
 */
export type SiteInput = { kind: 'url'; origin: string } | { kind: 'wxr'; xml: string }

/**
 * How pages pair across the two sites: by path for staging against production, by title for two
 * different sites.
 * @since 0.1.0
 */
export type MatchMode = 'strict' | 'fuzzy'

/**
 * A scan request. `authorized` is the form's required checkbox; the server function refuses a
 * request without it, so the form is not the only check.
 * @since 0.1.0
 */
export type ScanInput = {
    siteA: SiteInput
    siteB: SiteInput
    match: MatchMode
    // REST first under `auto`; a live site is read through the one named, when not `auto`.
    source: 'auto' | 'rest' | 'sitemap'
    maxPages: number
    authorized: true
}

/**
 * One request the fetch layer is asked to make. `method` is a string on purpose: the method
 * refusal is a runtime check in `http.ts`, and a typed union would only move it for callers the
 * type cannot stop.
 * @since 0.1.0
 */
export type FetchRequest = {
    method: string
    url: string
    // Sent as the request's `accept` header when present; omitted sends no `accept` header, as
    // every request did before this field existed.
    accept?: string
    // Off by default. A redirect that leaves the request's own site is normally recorded and never
    // followed (`sameSite`, `http.ts`); set this only when the request's own target is expected to
    // hand off to a different host at runtime. Every other rule still applies on every hop: the
    // redirect cap, the address refusal, and a downgrade from `https` to `http` is refused even with
    // this set.
    followOffSiteRedirects?: boolean
}

/**
 * A redirect response the chain saw. `location` is the absolute URL it pointed at.
 * @since 0.1.0
 */
export type Redirect = {
    url: string
    status: number
    location: string
}

/**
 * Why a fetch did not produce a response. A 404 is a response, never one of these.
 * @since 0.1.0
 */
export type FailureReason =
    | 'invalid-url'
    | 'refused'
    | 'timeout'
    | 'network'
    | 'too-large'
    | 'redirect-limit'
    | 'bad-redirect'

/**
 * The result of one fetch. A caller records a failure on `errors` and continues.
 * A `response` whose status is 3xx and whose last redirect points off the scanned site was not
 * followed; its `bytes` are empty.
 * @since 0.1.0
 */
export type FetchOutcome =
    | {
          kind: 'response'
          url: string
          status: number
          contentType: string | null
          // Lower-case names. The security checks and the pagination header read these.
          headers: Record<string, string>
          bytes: Uint8Array
          redirects: Redirect[]
      }
    | {
          kind: 'failure'
          url: string
          reason: FailureReason
          detail: string
          redirects: Redirect[]
      }

/**
 * The fetch layer as an adapter sees it. Adapters take one of these, so a test hands them a stub.
 * @since 0.1.0
 */
export interface Fetcher {
    send(request: FetchRequest): Promise<FetchOutcome>
}

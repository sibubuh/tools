// The passive security checks of one site. Every
// request is a GET to a path the site publishes about itself, to the plain-http address of its
// host, or to a well-known exposed file. The probe list is fixed in this file: no path is built
// from site content, and the tests count the requests. A secret is reported by location and kind,
// never by value.

import { load } from 'cheerio'
import type { Fetcher, FetchOutcome, Finding, ScanError } from '../lib/types'

// `read` is false when the home page could not be read: the header and disclosure checks then saw
// nothing, so their silence is not a pass.
export type SecurityRead = { findings: Finding[]; errors: ScanError[]; read: boolean }
// `null` is the site audit's one-page call: no label to tell two sides apart, so `found()` emits
// an id with no site suffix and `site: 'both'`.
type Site = 'a' | 'b' | null
type Answer = Extract<FetchOutcome, { kind: 'response' }>

// A file is exposed only when its body matches the signature. A catch-all page that answers 200 to
// every path does not match, so it is not reported.
const EXPOSED_FILES: {
    path: string
    signature: RegExp
    severity: Finding['severity']
    title: string
    suggestion: string
}[] = [
    {
        path: '/.env',
        signature: /^[A-Za-z_][A-Za-z0-9_]*=/m,
        severity: 'critical',
        title: 'An environment file is publicly readable',
        suggestion: 'Move the file out of the web root, and rotate every value it holds.',
    },
    {
        path: '/.git/HEAD',
        signature: /^ref: refs\//m,
        severity: 'critical',
        title: 'A Git repository is publicly readable',
        suggestion: 'Block /.git/ at the web server, and deploy without the .git directory.',
    },
    {
        path: '/wp-config.php.bak',
        signature: /DB_(NAME|PASSWORD)/,
        severity: 'critical',
        title: 'A backup of wp-config.php is publicly readable',
        suggestion:
            'Delete the backup from the web root, and rotate the database password it shows.',
    },
    {
        path: '/wp-content/debug.log',
        signature: /PHP (Warning|Notice|Fatal error|Deprecated)/,
        severity: 'warning',
        title: 'The PHP debug log is publicly readable',
        suggestion:
            'Turn off WP_DEBUG_LOG on the live site, or block /wp-content/debug.log at the web server.',
    },
]

// The response headers a hardened site sends. HSTS means nothing over plain http, so it is only
// checked on an https site. Missing headers are warning or info, never critical.
const HEADERS: {
    header: string
    id: string
    severity: Finding['severity']
    title: string
    suggestion: string
    httpsOnly?: true
}[] = [
    {
        header: 'strict-transport-security',
        id: 'hsts',
        severity: 'warning',
        title: 'HSTS is not set',
        suggestion:
            'Send Strict-Transport-Security: max-age=31536000; includeSubDomains once every page is served over https.',
        httpsOnly: true,
    },
    {
        header: 'content-security-policy',
        id: 'csp',
        severity: 'warning',
        title: 'No Content-Security-Policy header',
        suggestion:
            'Add a Content-Security-Policy that names the script and style sources the site uses; start with Content-Security-Policy-Report-Only.',
    },
    {
        header: 'x-frame-options',
        id: 'x-frame-options',
        severity: 'info',
        title: 'No X-Frame-Options header',
        suggestion: 'Send X-Frame-Options: SAMEORIGIN, or frame-ancestors in the CSP.',
    },
    {
        header: 'x-content-type-options',
        id: 'x-content-type-options',
        severity: 'info',
        title: 'No X-Content-Type-Options header',
        suggestion: 'Send X-Content-Type-Options: nosniff.',
    },
    {
        header: 'referrer-policy',
        id: 'referrer-policy',
        severity: 'info',
        title: 'No Referrer-Policy header',
        suggestion: 'Send Referrer-Policy: strict-origin-when-cross-origin.',
    },
    {
        header: 'permissions-policy',
        id: 'permissions-policy',
        severity: 'info',
        title: 'No Permissions-Policy header',
        suggestion:
            'Send Permissions-Policy to turn off the browser features the site does not use, such as camera and geolocation.',
    },
]

// Secrets a published page or file can leak. Each line is tested; the finding names the line.
const SECRETS: {
    id: string
    kind: string
    severity: Finding['severity']
    patterns: RegExp[]
}[] = [
    {
        id: 'private-key',
        kind: 'private key',
        severity: 'critical',
        patterns: [/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
    },
    {
        id: 'aws-key',
        kind: 'AWS access key ID',
        severity: 'critical',
        patterns: [/\bAKIA[0-9A-Z]{16}\b/],
    },
    {
        id: 'db-password',
        kind: 'database password',
        severity: 'critical',
        patterns: [/DB_PASSWORD['"]\s*,\s*['"][^'"]+['"]/, /^\s*DB_PASSWORD\s*=\s*\S+/],
    },
    {
        id: 'api-key',
        kind: 'API key or token',
        severity: 'warning',
        patterns: [
            /\b(?:api[_-]?key|secret[_-]?key|access[_-]?token)\b\s*[:=]\s*['"]?[A-Za-z0-9_-]{20,}/i,
        ],
    },
]

/**
 * Runs the passive checks against one live site. Findings carry the site label the caller gives,
 * `'a'` or `'b'`; `null` is a one-page audit, with no side to label, and its findings carry no site
 * suffix and `site: 'both'`. A transport failure is an error entry and the other checks still run.
 * Never throws.
 * @since 0.1.0
 */
export async function checkSecurity(
    fetcher: Fetcher,
    origin: string,
    site: Site,
): Promise<SecurityRead> {
    const findings: Finding[] = []
    const errors: ScanError[] = []
    let base: URL
    try {
        base = new URL(origin)
    } catch {
        return { findings, errors: [{ url: origin, message: 'not an absolute URL' }], read: false }
    }
    const at = (path: string) => new URL(path, base).href
    const plain = `http://${base.host}/`
    const https = base.protocol === 'https:'

    const [home, plainHome, readme, users, author, xmlrpc, uploads, ...exposed] = await Promise.all(
        [
            fetcher.send({ method: 'GET', url: at('/') }),
            fetcher.send({ method: 'GET', url: plain }),
            fetcher.send({ method: 'GET', url: at('/readme.html') }),
            fetcher.send({ method: 'GET', url: at('/wp-json/wp/v2/users') }),
            fetcher.send({ method: 'GET', url: at('/?author=1') }),
            fetcher.send({ method: 'GET', url: at('/xmlrpc.php') }),
            fetcher.send({ method: 'GET', url: at('/wp-content/uploads/') }),
            ...EXPOSED_FILES.map((file) => fetcher.send({ method: 'GET', url: at(file.path) })),
        ],
    )

    const homeAnswer = answerOf(home, errors)
    if (homeAnswer) {
        findings.push(...headerFindings(homeAnswer, https, site))
        findings.push(...disclosureFindings(homeAnswer, site))
        if (homeAnswer.status === 200) {
            const body = textOf(homeAnswer)
            findings.push(...assetFindings(body, base, homeAnswer.url, site))
            findings.push(...secretFindings(body, homeAnswer.url, site))
        }
    }

    // A plain-http address that cannot be reached is not a defect: the site may be https only.
    if (plainHome.kind === 'response' && new URL(plainHome.url).protocol === 'http:') {
        findings.push(
            found(site, 'https', 'critical', {
                title: 'The site is served over plain http',
                detail: `${plain} answered without a redirect to https (ended at ${plainHome.url}).`,
                suggestion:
                    'Redirect every http:// request to its https:// address with a 301, then send HSTS.',
                pageUrl: plain,
            }),
        )
    }

    const readmeAnswer = answerOf(readme, errors)
    const readmeVersion =
        readmeAnswer && readmeAnswer.status === 200
            ? textOf(readmeAnswer).match(/Version\s+(\d+(?:\.\d+)+)/)
            : null
    if (readmeAnswer && readmeVersion) {
        findings.push(
            found(site, 'readme', 'info', {
                title: 'readme.html shows the WordPress version',
                detail: `readme.html says Version ${readmeVersion[1]}.`,
                suggestion: 'Delete readme.html, or block it at the web server.',
                pageUrl: readmeAnswer.url,
            }),
        )
    }

    const usersAnswer = answerOf(users, errors)
    if (usersAnswer && usersAnswer.status === 200) {
        const listed = publicUsers(textOf(usersAnswer))
        if (listed.length > 0) {
            findings.push(
                found(site, 'users', 'warning', {
                    title: 'The REST API lists the site users',
                    detail: `/wp-json/wp/v2/users returned ${listed.length} user(s), first slug "${listed[0]}".`,
                    suggestion:
                        'Restrict /wp-json/wp/v2/users to signed-in requests, with a plugin or a server rule.',
                    pageUrl: usersAnswer.url,
                }),
            )
        }
    }

    const authorAnswer = answerOf(author, errors)
    if (authorAnswer) {
        const hops = [authorAnswer.url, ...authorAnswer.redirects.map((hop) => hop.location)]
        const archive = hops.find((hop) => pathOf(hop).startsWith('/author/'))
        if (archive) {
            findings.push(
                found(site, 'author-enumeration', 'warning', {
                    title: '?author=1 reveals a user name',
                    detail: `/?author=1 leads to ${archive}.`,
                    suggestion:
                        'Block ?author= requests at the web server, or accept the user names as public.',
                    pageUrl: authorAnswer.url,
                }),
            )
        }
    }

    const xmlrpcAnswer = answerOf(xmlrpc, errors)
    if (
        xmlrpcAnswer &&
        xmlrpcAnswer.status === 200 &&
        /XML-RPC server accepts POST/.test(textOf(xmlrpcAnswer))
    ) {
        findings.push(
            found(site, 'xmlrpc', 'warning', {
                title: 'xmlrpc.php answers',
                detail: '/xmlrpc.php answers as the XML-RPC endpoint.',
                suggestion:
                    'Turn XML-RPC off if no app uses it; it is a common target for password guessing.',
                pageUrl: xmlrpcAnswer.url,
            }),
        )
    }

    const uploadsAnswer = answerOf(uploads, errors)
    if (
        uploadsAnswer &&
        uploadsAnswer.status === 200 &&
        /<title>Index of /i.test(textOf(uploadsAnswer))
    ) {
        findings.push(
            found(site, 'uploads-listing', 'warning', {
                title: 'Directory listing is on for the uploads folder',
                detail: '/wp-content/uploads/ returns a directory index.',
                suggestion: 'Turn off directory indexes for the uploads folder at the web server.',
                pageUrl: uploadsAnswer.url,
            }),
        )
    }

    EXPOSED_FILES.forEach((file, i) => {
        const answer = answerOf(exposed[i], errors)
        if (answer?.status !== 200) return
        const body = textOf(answer)
        if (!file.signature.test(body)) return
        findings.push(
            found(site, `exposed.${slug(file.path)}`, file.severity, {
                title: file.title,
                detail: `${file.path} answers 200 with the file's own content.`,
                suggestion: file.suggestion,
                pageUrl: answer.url,
            }),
        )
        findings.push(...secretFindings(body, answer.url, site))
    })

    return { findings, errors, read: homeAnswer !== null }
}

// The answer, or null after recording why there is none.
function answerOf(outcome: FetchOutcome | undefined, errors: ScanError[]): Answer | null {
    if (outcome === undefined) return null
    if (outcome.kind === 'response') return outcome
    errors.push({ url: outcome.url, message: `${outcome.reason}: ${outcome.detail}` })
    return null
}

function headerFindings(answer: Answer, https: boolean, site: Site): Finding[] {
    return HEADERS.filter((check) => !check.httpsOnly || https)
        .filter((check) => !(check.header in answer.headers))
        .map((check) =>
            found(site, check.id, check.severity, {
                title: check.title,
                detail: `${answer.url} sent no ${check.header} header.`,
                suggestion: check.suggestion,
                pageUrl: answer.url,
            }),
        )
}

function disclosureFindings(answer: Answer, site: Site): Finding[] {
    const out: Finding[] = []
    const poweredBy = answer.headers['x-powered-by']
    if (poweredBy !== undefined) {
        out.push(
            found(site, 'x-powered-by', 'info', {
                title: 'X-Powered-By discloses the server stack',
                detail: `X-Powered-By: ${poweredBy}`,
                suggestion: 'Remove the X-Powered-By header in the PHP or server configuration.',
                pageUrl: answer.url,
            }),
        )
    }
    const server = answer.headers.server
    if (server !== undefined && /\d+\.\d+/.test(server)) {
        out.push(
            found(site, 'server-version', 'info', {
                title: 'The Server header shows a version',
                detail: `Server: ${server}`,
                suggestion:
                    'Hide the version: ServerTokens Prod in Apache, server_tokens off in nginx.',
                pageUrl: answer.url,
            }),
        )
    }
    if (answer.status === 200) {
        const generator = load(textOf(answer))('meta[name="generator" i]').attr('content')
        if (generator !== undefined && /wordpress/i.test(generator)) {
            out.push(
                found(site, 'generator', 'info', {
                    title: 'The generator meta tag names WordPress',
                    detail: `<meta name="generator" content="${generator}">`,
                    suggestion:
                        'Remove the generator tag; a theme or plugin can add a version to it.',
                    pageUrl: answer.url,
                }),
            )
        }
    }
    return out
}

// Plugin and theme versions from the `?ver=` of their own asset URLs. Inventory only: a version is
// listed for the owner to compare, never judged vulnerable: a CVE check needs a third-party feed.
function assetFindings(body: string, base: URL, pageUrl: string, site: Site): Finding[] {
    const versions = new Map<string, { kind: string; name: string; ver: string; path: string }>()
    load(body)('link[href], script[src]').each((_, el) => {
        const raw = el.attribs.href ?? el.attribs.src ?? ''
        let asset: URL
        try {
            asset = new URL(raw, base)
        } catch {
            return
        }
        const match = /^\/wp-content\/(plugins|themes)\/([\w.-]+)\//.exec(asset.pathname)
        const ver = asset.searchParams.get('ver')
        if (
            asset.origin !== base.origin ||
            match === null ||
            ver === null ||
            !/^[\w.-]+$/.test(ver)
        )
            return
        const key = `${match[1]}/${match[2]}`
        if (!versions.has(key)) {
            versions.set(key, {
                kind: match[1] ?? '',
                name: match[2] ?? '',
                ver,
                path: asset.pathname,
            })
        }
    })
    return [...versions.values()].map((item) =>
        found(site, `asset.${item.kind}.${item.name}`, 'info', {
            title: `${item.kind === 'plugins' ? 'Plugin' : 'Theme'} ${item.name} is version ${item.ver}`,
            detail: `${item.path}?ver=${item.ver} is loaded by the home page.`,
            suggestion:
                'Confirm both sites run the same version. This is an inventory entry, not a vulnerability check.',
            pageUrl,
        }),
    )
}

// Each line of a published body is tested. The finding names the line and the kind; the value is
// never copied into the finding.
function secretFindings(body: string, pageUrl: string, site: Site): Finding[] {
    const out: Finding[] = []
    body.split('\n').forEach((line, i) => {
        for (const rule of SECRETS) {
            if (!rule.patterns.some((pattern) => pattern.test(line))) continue
            out.push(
                found(
                    site,
                    `secret.${rule.id}.${slug(pathOf(pageUrl)) || 'home'}.${i + 1}`,
                    rule.severity,
                    {
                        title: `A ${rule.kind} is published`,
                        detail: `A ${rule.kind} appears on line ${i + 1} of ${pageUrl}; the value is not shown.`,
                        suggestion:
                            'Remove the value from the published page or file, and rotate the credential, since it has been public.',
                        pageUrl,
                    },
                ),
            )
        }
    })
    return out
}

// The user slugs in a REST users list, or nothing when the body is not such a list.
function publicUsers(body: string): string[] {
    let value: unknown
    try {
        value = JSON.parse(body)
    } catch {
        return []
    }
    if (!Array.isArray(value)) return []
    return value.flatMap((item: unknown) =>
        typeof item === 'object' && item !== null && 'slug' in item && typeof item.slug === 'string'
            ? [item.slug]
            : [],
    )
}

function found(
    site: Site,
    id: string,
    severity: Finding['severity'],
    fields: Pick<Finding, 'title' | 'detail' | 'suggestion' | 'pageUrl'>,
): Finding {
    return site === null
        ? { id: `security.${id}`, category: 'security', severity, site: 'both', ...fields }
        : { id: `security.${id}.${site}`, category: 'security', severity, site, ...fields }
}

function textOf(answer: Answer): string {
    return new TextDecoder().decode(answer.bytes)
}

function pathOf(url: string): string {
    try {
        return new URL(url).pathname
    } catch {
        return ''
    }
}

function slug(path: string): string {
    return path
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase()
}

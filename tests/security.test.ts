import { describe, expect, it } from 'vitest'
import { checkSecurity } from '../src/server/security'
import { failingFetcher, fixture, type Canned, stubFetcher } from './support/stub'
import type { Fetcher, FetchOutcome, Finding } from '../src/lib/types'

const HOGWARTS = 'https://hogwarts.test'
const PLAIN = 'http://hogwarts.test/'
const HTML = 'text/html; charset=utf-8'
const JSON_TYPE = 'application/json; charset=UTF-8'
const SECURE = {
    'strict-transport-security': 'max-age=31536000; includeSubDomains',
    'content-security-policy': "default-src 'self'",
    'x-frame-options': 'SAMEORIGIN',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=()',
}

// Every request the checks make, in the fixed probe list (`security.ts`). The count is the test.
const PROBES = [
    `${HOGWARTS}/`,
    PLAIN,
    `${HOGWARTS}/readme.html`,
    `${HOGWARTS}/wp-json/wp/v2/users`,
    `${HOGWARTS}/?author=1`,
    `${HOGWARTS}/xmlrpc.php`,
    `${HOGWARTS}/wp-content/uploads/`,
    `${HOGWARTS}/.env`,
    `${HOGWARTS}/.git/HEAD`,
    `${HOGWARTS}/wp-config.php.bak`,
    `${HOGWARTS}/wp-content/debug.log`,
]

function home(headers: Record<string, string> = SECURE, body = 'home-wordpress.html'): Canned {
    return { body: fixture(`hogwarts.test/security/${body}`), contentType: HTML, headers }
}

function siteWith(extra: Record<string, Canned> = {}): Record<string, Canned> {
    return { [`${HOGWARTS}/`]: home(), ...extra }
}

const ids = (findings: Finding[]) => findings.map((f) => f.id)

describe('checkSecurity', () => {
    it('makes exactly the fixed probe list, and only GET requests', async () => {
        const fetcher = stubFetcher({})
        await checkSecurity(fetcher, HOGWARTS, 'a')
        expect([...fetcher.requests].sort()).toEqual([...PROBES].sort())
        expect(fetcher.requests).toHaveLength(11)
    })

    it('says the checks read the site, and that they did not when the home page fails', async () => {
        expect((await checkSecurity(stubFetcher(siteWith()), HOGWARTS, 'a')).read).toBe(true)
        expect((await checkSecurity(failingFetcher('timeout'), HOGWARTS, 'a')).read).toBe(false)
    })

    it('reports each missing hardening header, and no missing header is critical', async () => {
        const fetcher = stubFetcher(siteWith({ [`${HOGWARTS}/`]: home({}) }))
        const { findings } = await checkSecurity(fetcher, HOGWARTS, 'a')
        const headers = findings.filter((f) =>
            f.id.match(/security\.(hsts|csp|x-frame|x-content|referrer|permissions)/),
        )
        expect(headers.map((f) => f.id)).toEqual([
            'security.hsts.a',
            'security.csp.a',
            'security.x-frame-options.a',
            'security.x-content-type-options.a',
            'security.referrer-policy.a',
            'security.permissions-policy.a',
        ])
        expect(headers.every((f) => f.severity !== 'critical')).toBe(true)
        expect(headers.find((f) => f.id === 'security.hsts.a')?.severity).toBe('warning')
    })

    it('reports no header finding when every header is sent', async () => {
        const { findings } = await checkSecurity(stubFetcher(siteWith()), HOGWARTS, 'a')
        expect(
            ids(findings).filter((id) =>
                /hsts|csp|x-frame|x-content|referrer|permissions/.test(id),
            ),
        ).toEqual([])
    })

    it('reports a site served over plain http, and not one that redirects to https', async () => {
        const plain = await checkSecurity(
            stubFetcher(
                siteWith({ [PLAIN]: { status: 200, body: '<title>x</title>', contentType: HTML } }),
            ),
            HOGWARTS,
            'a',
        )
        const https = plain.findings.find((f) => f.id === 'security.https.a')
        expect(https?.severity).toBe('critical')

        const redirected = await checkSecurity(
            stubFetcher(
                siteWith({
                    [PLAIN]: {
                        status: 301,
                        redirects: [{ url: PLAIN, status: 301, location: `${HOGWARTS}/` }],
                        finalUrl: `${HOGWARTS}/`,
                    },
                }),
            ),
            HOGWARTS,
            'a',
        )
        expect(ids(redirected.findings)).not.toContain('security.https.a')
    })

    it('an unreachable plain-http address is no finding and no error', async () => {
        const base = stubFetcher(siteWith())
        const fetcher: Fetcher & { requests: string[] } = {
            requests: base.requests,
            send: (request) =>
                request.url === PLAIN
                    ? Promise.resolve<FetchOutcome>({
                          kind: 'failure',
                          url: PLAIN,
                          reason: 'network',
                          detail: 'refused',
                          redirects: [],
                      })
                    : base.send(request),
        }
        const { findings, errors } = await checkSecurity(fetcher, HOGWARTS, 'a')
        expect(ids(findings)).not.toContain('security.https.a')
        expect(errors).toEqual([])
    })

    it('discloses the server stack from X-Powered-By and a versioned Server header, only when sent', async () => {
        const disclosed = await checkSecurity(
            stubFetcher(
                siteWith({
                    [`${HOGWARTS}/`]: home({
                        ...SECURE,
                        'x-powered-by': 'PHP/8.2.4',
                        server: 'Apache/2.4.58',
                    }),
                }),
            ),
            HOGWARTS,
            'a',
        )
        expect(ids(disclosed.findings)).toEqual(
            expect.arrayContaining(['security.x-powered-by.a', 'security.server-version.a']),
        )
        const quiet = await checkSecurity(
            stubFetcher(siteWith({ [`${HOGWARTS}/`]: home({ ...SECURE, server: 'nginx' }) })),
            HOGWARTS,
            'a',
        )
        expect(ids(quiet.findings)).not.toContain('security.server-version.a')
        expect(ids(quiet.findings)).not.toContain('security.x-powered-by.a')
    })

    it('discloses the WordPress version from the generator tag and readme.html', async () => {
        const { findings } = await checkSecurity(
            stubFetcher(
                siteWith({
                    [`${HOGWARTS}/readme.html`]: {
                        body: fixture('hogwarts.test/security/readme.html'),
                        contentType: HTML,
                    },
                }),
            ),
            HOGWARTS,
            'a',
        )
        expect(ids(findings)).toEqual(
            expect.arrayContaining(['security.generator.a', 'security.readme.a']),
        )
        expect(findings.find((f) => f.id === 'security.readme.a')?.detail).toBe(
            'readme.html says Version 6.5.2.',
        )
        const quiet = await checkSecurity(
            stubFetcher({ [`${HOGWARTS}/`]: home(SECURE, 'home-leaks.html') }),
            HOGWARTS,
            'a',
        )
        expect(ids(quiet.findings)).not.toContain('security.generator.a')
        expect(ids(quiet.findings)).not.toContain('security.readme.a')
    })

    it('reports a REST users list, and does not report a 401 one', async () => {
        const open = await checkSecurity(
            stubFetcher(
                siteWith({
                    [`${HOGWARTS}/wp-json/wp/v2/users`]: {
                        body: fixture('hogwarts.test/security/wp-json-users.json'),
                        contentType: JSON_TYPE,
                    },
                }),
            ),
            HOGWARTS,
            'a',
        )
        const users = open.findings.find((f) => f.id === 'security.users.a')
        expect(users?.severity).toBe('warning')
        expect(users?.detail).toContain('"minerva"')
        const closed = await checkSecurity(
            stubFetcher(
                siteWith({
                    [`${HOGWARTS}/wp-json/wp/v2/users`]: {
                        status: 401,
                        body: fixture('gringotts.test/wp-json/wp-json-forbidden.json'),
                        contentType: JSON_TYPE,
                    },
                }),
            ),
            HOGWARTS,
            'a',
        )
        expect(ids(closed.findings)).not.toContain('security.users.a')
    })

    it('reports ?author=1 when it leads to an author archive, and not when it does not', async () => {
        const leaks = await checkSecurity(
            stubFetcher(
                siteWith({
                    [`${HOGWARTS}/?author=1`]: {
                        status: 301,
                        redirects: [
                            {
                                url: `${HOGWARTS}/?author=1`,
                                status: 301,
                                location: `${HOGWARTS}/author/minerva/`,
                            },
                        ],
                        finalUrl: `${HOGWARTS}/author/minerva/`,
                    },
                }),
            ),
            HOGWARTS,
            'a',
        )
        expect(ids(leaks.findings)).toContain('security.author-enumeration.a')
        const { findings } = await checkSecurity(stubFetcher(siteWith()), HOGWARTS, 'a')
        expect(ids(findings)).not.toContain('security.author-enumeration.a')
    })

    it('reports xmlrpc.php when it answers, and not when it is absent', async () => {
        const { findings } = await checkSecurity(
            stubFetcher(
                siteWith({
                    [`${HOGWARTS}/xmlrpc.php`]: {
                        body: fixture('hogwarts.test/security/xmlrpc.txt'),
                    },
                }),
            ),
            HOGWARTS,
            'a',
        )
        expect(ids(findings)).toContain('security.xmlrpc.a')
        const absent = await checkSecurity(stubFetcher(siteWith()), HOGWARTS, 'a')
        expect(ids(absent.findings)).not.toContain('security.xmlrpc.a')
    })

    it('reports a directory listing on the uploads folder, and not a missing one', async () => {
        const { findings } = await checkSecurity(
            stubFetcher(
                siteWith({
                    [`${HOGWARTS}/wp-content/uploads/`]: {
                        body: fixture('hogwarts.test/security/uploads-index.html'),
                    },
                }),
            ),
            HOGWARTS,
            'a',
        )
        expect(ids(findings)).toContain('security.uploads-listing.a')
        const absent = await checkSecurity(stubFetcher(siteWith()), HOGWARTS, 'a')
        expect(ids(absent.findings)).not.toContain('security.uploads-listing.a')
    })

    it('reports each exposed file whose body matches its signature', async () => {
        const { findings } = await checkSecurity(
            stubFetcher(
                siteWith({
                    [`${HOGWARTS}/.env`]: { body: fixture('hogwarts.test/security/dot-env.txt') },
                    [`${HOGWARTS}/.git/HEAD`]: {
                        body: fixture('hogwarts.test/security/git-head.txt'),
                    },
                    [`${HOGWARTS}/wp-config.php.bak`]: {
                        body: fixture('hogwarts.test/security/wp-config.php.bak'),
                    },
                    [`${HOGWARTS}/wp-content/debug.log`]: {
                        body: fixture('hogwarts.test/security/debug.log'),
                    },
                }),
            ),
            HOGWARTS,
            'a',
        )
        expect(ids(findings)).toEqual(
            expect.arrayContaining([
                'security.exposed.env.a',
                'security.exposed.git-head.a',
                'security.exposed.wp-config-php-bak.a',
                'security.exposed.wp-content-debug-log.a',
            ]),
        )
        const env = findings.find((f) => f.id === 'security.exposed.env.a')
        expect(env?.severity).toBe('critical')
    })

    it('a catch-all page that answers 200 to every probe is reported as nothing', async () => {
        const catchAll = {
            body: fixture('hogwarts.test/security/catch-all.html'),
            contentType: HTML,
        }
        const routes = Object.fromEntries(PROBES.map((url) => [url, catchAll]))
        const { findings, errors } = await checkSecurity(stubFetcher(routes), HOGWARTS, 'a')
        expect(
            ids(findings).filter((id) =>
                /exposed|readme|users|xmlrpc|uploads|author|secret/.test(id),
            ),
        ).toEqual([])
        expect(errors).toEqual([])
    })

    it('reports a secret by its line and kind, and never by its value', async () => {
        const { findings } = await checkSecurity(
            stubFetcher({ [`${HOGWARTS}/`]: home(SECURE, 'home-leaks.html') }),
            HOGWARTS,
            'a',
        )
        expect(ids(findings)).toEqual(
            expect.arrayContaining([
                'security.secret.aws-key.home.10.a',
                'security.secret.api-key.home.12.a',
            ]),
        )
        const text = JSON.stringify(findings)
        expect(text).not.toContain('AKIAIOSFODNN7EXAMPLE')
        expect(text).not.toContain('sk_live_51HqAbCdEfGhIjKlMnOp')
    })

    it.each([
        '-----BEGIN CERTIFICATE-----',
        'Read the PRIVATE KEY section of the manual.',
        'AKIA123 is a prefix, not a key.',
        'AKIAIOSFODNN7EXAMPLE1234',
        'Set DB_PASSWORD in your host panel, never here.',
        'api_key: short',
        'Use the API key shown in your account page.',
    ])('does not report a secret for the line %s', async (line) => {
        const home: Canned = { body: `<p>${line}</p>`, contentType: HTML, headers: SECURE }
        const { findings } = await checkSecurity(
            stubFetcher({ [`${HOGWARTS}/`]: home }),
            HOGWARTS,
            'a',
        )
        expect(ids(findings).filter((id) => id.startsWith('security.secret.'))).toEqual([])
    })

    it('a database password in an exposed file is reported by location, not by value', async () => {
        const { findings } = await checkSecurity(
            stubFetcher(
                siteWith({
                    [`${HOGWARTS}/.env`]: { body: fixture('hogwarts.test/security/dot-env.txt') },
                    [`${HOGWARTS}/wp-config.php.bak`]: {
                        body: fixture('hogwarts.test/security/wp-config.php.bak'),
                    },
                }),
            ),
            HOGWARTS,
            'a',
        )
        expect(ids(findings)).toEqual(
            expect.arrayContaining([
                'security.secret.db-password.env.3.a',
                'security.secret.db-password.wp-config-php-bak.5.a',
            ]),
        )
        expect(JSON.stringify(findings)).not.toContain('hunter2-hunter2')
    })

    it('lists plugin and theme versions from asset URLs as inventory, never as vulnerable', async () => {
        const { findings } = await checkSecurity(stubFetcher(siteWith()), HOGWARTS, 'a')
        const assets = findings.filter((f) => f.id.startsWith('security.asset.'))
        expect(assets.map((f) => f.title)).toEqual([
            'Plugin bookshop-widgets is version 2.3.1',
            'Theme hogwarts-theme is version 1.4.0',
        ])
        expect(assets.every((f) => f.severity === 'info')).toBe(true)
        expect(findings.some((f) => /vulnerab/i.test(f.title))).toBe(false)
    })

    it('never reports a plugin or theme version from a page that only mentions wp-content in prose', async () => {
        const { findings } = await checkSecurity(
            stubFetcher(siteWith({ [`${HOGWARTS}/`]: home(SECURE, 'home-migration-notes.html') })),
            HOGWARTS,
            'a',
        )
        expect(findings.some((f) => f.id.startsWith('security.asset.'))).toBe(false)
    })

    it('a transport failure on each probe is an error entry, and the scan does not throw', async () => {
        const { findings, errors } = await checkSecurity(failingFetcher('timeout'), HOGWARTS, 'a')
        expect(findings).toEqual([])
        // Every probe except the plain-http address, which is no finding when it cannot be reached.
        expect(errors).toHaveLength(10)
        expect(errors[0]).toEqual({ url: `${HOGWARTS}/`, message: 'timeout: stubbed' })
    })

    it('labels every finding with the site it was given', async () => {
        const { findings } = await checkSecurity(stubFetcher(siteWith()), HOGWARTS, 'b')
        expect(findings.length).toBeGreaterThan(0)
        expect(findings.every((f) => f.site === 'b' && f.category === 'security')).toBe(true)
    })

    it('runs for a one-page audit with site: null, and its findings carry no site suffix', async () => {
        const { findings } = await checkSecurity(
            stubFetcher(siteWith({ [`${HOGWARTS}/`]: home({}) })),
            HOGWARTS,
            null,
        )
        expect(findings.length).toBeGreaterThan(0)
        expect(findings.every((f) => f.site === 'both' && f.category === 'security')).toBe(true)
        expect(ids(findings)).toContain('security.hsts')
        expect(ids(findings).some((id) => /\.(a|b)$/.test(id))).toBe(false)
    })
})

import { useServerFn } from '@tanstack/react-start'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import type { MatchMode, SiteInput } from '../lib/types'
import { runScan } from '../server/scan'
import { useHydrated } from './useHydrated'

type SiteField = { mode: 'url'; origin: string } | { mode: 'wxr'; xml: string | null; name: string }

/**
 * The scan form: two sites, a match mode, an inventory source, a page cap, and the authorization
 * the server refuses without. Submitting runs the scan and opens its result page.
 * @since 0.1.0
 */
export function ScanForm() {
    const [siteA, setSiteA] = useState<SiteField>({ mode: 'url', origin: '' })
    const [siteB, setSiteB] = useState<SiteField>({ mode: 'url', origin: '' })
    const [match, setMatch] = useState<MatchMode>('strict')
    const [source, setSource] = useState<'auto' | 'rest' | 'sitemap'>('auto')
    const [maxPages, setMaxPages] = useState(50)
    const [authorized, setAuthorized] = useState(false)
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const ready = useHydrated()
    const navigate = useNavigate()
    const run = useServerFn(runScan)

    async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const a = toSiteInput(siteA)
        const b = toSiteInput(siteB)
        if (a === null || b === null) {
            setError('Give both sites: an address, or a WordPress export file.')
            return
        }
        if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 200) {
            setError('Pages per site is a whole number between 1 and 200.')
            return
        }
        if (!authorized) {
            setError(
                'Confirm you are authorized to scan both sites. The server refuses without it.',
            )
            return
        }
        setPending(true)
        setError(null)
        try {
            const { id } = await run({
                data: { siteA: a, siteB: b, match, source, maxPages, authorized: true },
            })
            await navigate({ to: '/compare/$scanId', params: { scanId: id } })
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : String(caught))
        } finally {
            setPending(false)
        }
    }

    return (
        <form onSubmit={onSubmit} noValidate className="mx-auto flex max-w-xl flex-col gap-6 p-6">
            <header>
                <h1 className="text-title text-ink">Compare two WordPress sites</h1>
                <p className="text-body mt-1 text-muted">
                    Read one site and another, and report what differs, what is broken, and what is
                    exposed.
                </p>
            </header>

            <SiteFieldset label="Site A" value={siteA} onChange={setSiteA} />
            <SiteFieldset label="Site B" value={siteB} onChange={setSiteB} />

            <fieldset className="flex flex-col gap-3">
                <legend className="text-heading text-ink">How to read</legend>
                <label className="text-label flex flex-col gap-1 text-ink">
                    Pair pages by
                    <select
                        className="rounded border border-rule bg-card p-2"
                        value={match}
                        onChange={(e) => setMatch(e.target.value === 'fuzzy' ? 'fuzzy' : 'strict')}
                    >
                        <option value="strict">Path (staging against production)</option>
                        <option value="fuzzy">Title (two different sites)</option>
                    </select>
                </label>
                <label className="text-label flex flex-col gap-1 text-ink">
                    Inventory source
                    <select
                        className="rounded border border-rule bg-card p-2"
                        value={source}
                        onChange={(e) => setSource(parseSource(e.target.value))}
                    >
                        <option value="auto">REST API, then sitemap</option>
                        <option value="rest">REST API only</option>
                        <option value="sitemap">Sitemap only</option>
                    </select>
                </label>
                <label className="text-label flex flex-col gap-1 text-ink">
                    Pages per site (1 to 200)
                    <input
                        type="number"
                        min={1}
                        max={200}
                        className="rounded border border-rule bg-card p-2"
                        value={maxPages}
                        onChange={(e) => setMaxPages(Number(e.target.value))}
                    />
                </label>
            </fieldset>

            {/* font-sans: a control's own label, not prose. */}
            <label className="text-body font-sans flex gap-3 rounded-xl border border-rule bg-card p-3 text-ink shadow-card">
                <input
                    type="checkbox"
                    className="mt-1"
                    checked={authorized}
                    onChange={(e) => setAuthorized(e.target.checked)}
                />
                <span>
                    I am authorized to scan both sites. The scan sends read-only GET requests to
                    their public pages and to the paths a WordPress site publishes about itself. It
                    changes nothing on either site.
                </span>
            </label>

            {error ? (
                <p role="alert" className="rounded bg-critical-surface p-3 text-sm text-critical">
                    {error}
                </p>
            ) : null}

            <button
                type="submit"
                disabled={pending || !ready}
                className="rounded bg-ink px-4 py-2 font-semibold text-page disabled:opacity-50"
            >
                {pending ? 'Reading both sites…' : 'Run the scan'}
            </button>
            {pending ? (
                <p className="text-sm text-muted">
                    The result opens when both sites are read. A large site takes longer, and this
                    page does not show progress until then.
                </p>
            ) : null}
        </form>
    )
}

function SiteFieldset({
    label,
    value,
    onChange,
}: {
    label: string
    value: SiteField
    onChange: (next: SiteField) => void
}) {
    return (
        <fieldset className="flex flex-col gap-2 rounded-xl border border-rule bg-card p-4 shadow-card">
            <legend className="text-heading px-1 text-ink">{label}</legend>
            <select
                aria-label={`${label}: how to read it`}
                className="rounded border border-rule bg-page p-2 text-sm"
                value={value.mode}
                onChange={(e) =>
                    onChange(
                        e.target.value === 'wxr'
                            ? { mode: 'wxr', xml: null, name: '' }
                            : { mode: 'url', origin: '' },
                    )
                }
            >
                <option value="url">Live site address</option>
                <option value="wxr">WordPress export file (WXR)</option>
            </select>
            {value.mode === 'url' ? (
                <input
                    aria-label={`${label} address`}
                    type="url"
                    placeholder="https://hogwarts.test"
                    className="rounded border border-rule bg-page p-2 font-mono text-sm"
                    value={value.origin}
                    onChange={(e) => onChange({ mode: 'url', origin: e.target.value })}
                />
            ) : (
                <input
                    aria-label={`${label} export file`}
                    type="file"
                    accept=".xml,text/xml,application/xml"
                    className="text-sm text-ink"
                    onChange={async (e) => {
                        const file = e.target.files?.[0]
                        onChange({
                            mode: 'wxr',
                            xml: file ? await file.text() : null,
                            name: file?.name ?? '',
                        })
                    }}
                />
            )}
        </fieldset>
    )
}

/**
 * One site field as the server takes it, or null when the field is still empty. A typed address
 * without a scheme is read as `https://`, the scheme the server's schema asks for.
 * @since 0.1.0
 */
export function toSiteInput(field: SiteField): SiteInput | null {
    if (field.mode === 'url') {
        const typed = field.origin.trim()
        if (typed === '') return null
        return { kind: 'url', origin: /^https?:\/\//i.test(typed) ? typed : `https://${typed}` }
    }
    return field.xml === null ? null : { kind: 'wxr', xml: field.xml }
}

function parseSource(value: string): 'auto' | 'rest' | 'sitemap' {
    return value === 'rest' || value === 'sitemap' ? value : 'auto'
}

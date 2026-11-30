import { useServerFn } from '@tanstack/react-start'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import type { MatchMode, SiteInput } from '../lib/types'
import { runScan } from '../server/scan'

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
    const navigate = useNavigate()
    const run = useServerFn(runScan)

    async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        // The button is disabled until the box is checked; the server refuses the request anyway.
        if (!authorized) return
        const a = toInput(siteA)
        const b = toInput(siteB)
        if (a === null || b === null) {
            setError('Give both sites: a URL, or a WordPress export file.')
            return
        }
        setPending(true)
        setError(null)
        try {
            const { id } = await run({
                data: { siteA: a, siteB: b, match, source, maxPages, authorized: true },
            })
            await navigate({ to: '/scan/$scanId', params: { scanId: id } })
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : String(caught))
        } finally {
            setPending(false)
        }
    }

    return (
        <form onSubmit={onSubmit} className="mx-auto flex max-w-xl flex-col gap-6 p-6">
            <header>
                <h1 className="text-2xl font-semibold text-ink">Compare two WordPress sites</h1>
                <p className="mt-1 text-sm text-muted">
                    Read one site and another, and report what differs, what is broken, and what is
                    exposed.
                </p>
            </header>

            <SiteFieldset label="Site A" value={siteA} onChange={setSiteA} />
            <SiteFieldset label="Site B" value={siteB} onChange={setSiteB} />

            <fieldset className="flex flex-col gap-3">
                <legend className="text-sm font-semibold text-ink">How to read</legend>
                <label className="flex flex-col gap-1 text-sm text-ink">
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
                <label className="flex flex-col gap-1 text-sm text-ink">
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
                <label className="flex flex-col gap-1 text-sm text-ink">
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

            <label className="flex gap-3 rounded border border-rule bg-card p-3 text-sm text-ink">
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
                disabled={!authorized || pending}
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
        <fieldset className="flex flex-col gap-2 rounded border border-rule bg-card p-4">
            <legend className="px-1 text-sm font-semibold text-ink">{label}</legend>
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

function toInput(field: SiteField): SiteInput | null {
    if (field.mode === 'url') {
        return field.origin.trim() === '' ? null : { kind: 'url', origin: field.origin.trim() }
    }
    return field.xml === null ? null : { kind: 'wxr', xml: field.xml }
}

function parseSource(value: string): 'auto' | 'rest' | 'sitemap' {
    return value === 'rest' || value === 'sitemap' ? value : 'auto'
}

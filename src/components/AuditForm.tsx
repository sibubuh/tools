import { useServerFn } from '@tanstack/react-start'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { runAudit } from '../server/audit/run'
import { useHydrated } from './useHydrated'

/**
 * The site audit's form: one page address and the authorization checkbox. Submitting audits the
 * page and opens its report.
 * @since 0.2.0
 */
export function AuditForm() {
    const [address, setAddress] = useState('')
    const [authorized, setAuthorized] = useState(false)
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const ready = useHydrated()
    const navigate = useNavigate()
    const run = useServerFn(runAudit)

    async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const url = toCheckUrl(address)
        if (url === null) {
            setError('Give the address of the page to audit.')
            return
        }
        if (!authorized) {
            setError(
                'Confirm you are authorized to audit this site. The server refuses without it.',
            )
            return
        }
        setPending(true)
        setError(null)
        try {
            const { id } = await run({ data: { url, authorized: true } })
            await navigate({
                to: '/audit/$auditId',
                params: { auditId: id },
                search: { tab: 'performance' },
            })
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : String(caught))
        } finally {
            setPending(false)
        }
    }

    return (
        <form onSubmit={onSubmit} noValidate className="mx-auto flex max-w-xl flex-col gap-6 p-6">
            <header>
                <h1 className="text-title text-ink">Site audit</h1>
                <p className="text-body mt-1 text-muted">
                    Read one page and score it across six categories: security, performance, SEO,
                    DNS lookup, SSL, and domain expiration. This reads the page over the network —
                    it does not open it in a browser, so it cannot report Core Web Vitals or what a
                    visitor experiences.
                </p>
            </header>

            <label className="text-label flex flex-col gap-1 text-ink">
                Page address
                <input
                    aria-label="Page address"
                    type="url"
                    placeholder="https://hogwarts.test/sorting-hat"
                    className="rounded border border-rule bg-card p-2 font-mono text-sm"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                />
            </label>

            {/* font-sans: a control's own label, not prose. */}
            <label className="text-body font-sans flex gap-3 rounded-xl border border-rule bg-card p-3 text-ink shadow-card">
                <input
                    type="checkbox"
                    className="mt-1"
                    checked={authorized}
                    onChange={(e) => setAuthorized(e.target.checked)}
                />
                <span>
                    I am authorized to audit this site. The audit sends only read-only GET and HEAD
                    requests, within a fixed budget, to this page and the files and services it
                    publishes about itself. It changes nothing on the site.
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
                {pending ? 'Auditing the page…' : 'Audit the page'}
            </button>
        </form>
    )
}

/**
 * The typed address as the server takes it, or null while the field is empty. A typed address
 * without a scheme is read as `https://`, the scheme the server's schema asks for.
 * @since 0.2.0
 */
export function toCheckUrl(typed: string): string | null {
    const trimmed = typed.trim()
    if (trimmed === '') return null
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

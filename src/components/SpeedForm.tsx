import { useServerFn } from '@tanstack/react-start'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { runCheck } from '../server/perf/check'

/**
 * The speed check's form: one page address and the authorization checkbox. Submitting measures the
 * page and opens its report.
 * @since 0.2.0
 */
export function SpeedForm() {
    const [address, setAddress] = useState('')
    const [authorized, setAuthorized] = useState(false)
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const navigate = useNavigate()
    const run = useServerFn(runCheck)

    async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const url = toCheckUrl(address)
        if (url === null) {
            setError('Give the address of the page to check.')
            return
        }
        if (!authorized) {
            setError(
                'Confirm you are authorized to check this site. The server refuses without it.',
            )
            return
        }
        setPending(true)
        setError(null)
        try {
            const { id } = await run({ data: { url, authorized: true } })
            await navigate({ to: '/speed/$checkId', params: { checkId: id } })
        } catch (caught) {
            setError(caught instanceof Error ? caught.message : String(caught))
        } finally {
            setPending(false)
        }
    }

    return (
        <form onSubmit={onSubmit} noValidate className="mx-auto flex max-w-xl flex-col gap-6 p-6">
            <header>
                <h1 className="text-2xl font-semibold text-ink">Check one page's delivery</h1>
                <p className="mt-1 text-sm text-muted">
                    Measure what one page sends and how it is delivered, and score it. This reads
                    the page over the network — it does not open it in a browser, so it cannot
                    report Core Web Vitals or what a visitor experiences.
                </p>
            </header>

            <label className="flex flex-col gap-1 text-sm text-ink">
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

            <label className="flex gap-3 rounded border border-rule bg-card p-3 text-sm text-ink">
                <input
                    type="checkbox"
                    className="mt-1"
                    checked={authorized}
                    onChange={(e) => setAuthorized(e.target.checked)}
                />
                <span>
                    I am authorized to check this site. The check sends at most 27 read-only
                    requests to this page and the files it references, 12 of them header-only. It
                    changes nothing on the site.
                </span>
            </label>

            {error ? (
                <p role="alert" className="rounded bg-critical-surface p-3 text-sm text-critical">
                    {error}
                </p>
            ) : null}

            <button
                type="submit"
                disabled={pending}
                className="rounded bg-ink px-4 py-2 font-semibold text-page disabled:opacity-50"
            >
                {pending ? 'Measuring the page…' : 'Check the page'}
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

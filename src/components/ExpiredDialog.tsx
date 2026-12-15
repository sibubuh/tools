import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

const COUNTDOWN_START = 5

/**
 * One second of the expiry countdown: the next value to show, and whether this tick is the one
 * that should close the dialog. Pure, so the decision is tested without a mounted dialog.
 * @since 0.2.0
 */
export function tickCountdown(secondsLeft: number): { secondsLeft: number; expired: boolean } {
    const next = secondsLeft - 1
    return { secondsLeft: Math.max(next, 0), expired: next <= 0 }
}

/**
 * A held scan or audit that is gone: unknown id, or past its one-hour TTL. A native `<dialog>`
 * gives the focus trap, the backdrop, and Esc for free, opened with `showModal()` in an effect
 * since the route also server-renders and neither the dialog node nor wall-clock time exists
 * there. Every way out — the countdown reaching zero, the button, and Esc — closes the dialog
 * through its own `close` event, so there is exactly one place that sends the reader home.
 * @since 0.2.0
 */
export function ExpiredDialog({ subject }: { subject: 'audit' | 'scan' }) {
    const navigate = useNavigate()
    const dialogRef = useRef<HTMLDialogElement>(null)
    const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_START)

    useEffect(() => {
        const dialog = dialogRef.current
        dialog?.showModal()

        const timer = setInterval(() => {
            setSecondsLeft((seconds) => {
                const result = tickCountdown(seconds)
                if (result.expired) {
                    clearInterval(timer)
                    dialog?.close()
                }
                return result.secondsLeft
            })
        }, 1000)

        return () => clearInterval(timer)
    }, [])

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby="expired-heading"
            onClose={() => navigate({ to: '/' })}
            // `m-auto` is what centres it: a modal dialog is centred by the browser's own
            // `margin: auto`, which Tailwind's preflight resets to `0` and would otherwise leave
            // the dialog pinned to the top-left corner of the viewport.
            className="m-auto max-w-[min(28rem,calc(100vw-2rem))] rounded border border-rule bg-card p-6 text-ink backdrop:bg-ink/40"
        >
            <div className="flex flex-col gap-3">
                <h2 id="expired-heading" className="text-heading">
                    This {subject} has expired.
                </h2>
                <p className="text-sm text-muted">
                    Results are kept for an hour. Run it again to see it.
                </p>
                <p aria-live="polite" className="text-sm text-muted">
                    Returning to the homepage in {secondsLeft}…
                </p>
                <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    className="self-start rounded bg-ink px-4 py-2 font-semibold text-page"
                >
                    Go now
                </button>
            </div>
        </dialog>
    )
}

import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'

/**
 * The one-line footer on every page: the wordmark on the left, the copyright year and a link back
 * to bubuh.id on the right. The two ends stack below `sm:`, since there is nowhere left to shrink.
 * @since 0.2.0
 */
export function SiteFooter() {
    return (
        <footer className="border-t border-rule">
            <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-6 py-4 text-sm text-muted sm:flex-row sm:justify-between">
                <Link
                    to="/"
                    aria-label="sibubuh Toolkit — home"
                    className="rounded font-sans text-sm font-semibold tracking-tight text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                >
                    SIBUBUH<span className="text-primary">.</span>
                </Link>
                <p>
                    © {new Date().getFullYear()} sibubuh ·{' '}
                    <a
                        href="https://bubuh.id"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-ink underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                    >
                        bubuh.id
                        <ArrowUpRight aria-hidden="true" size={16} strokeWidth={2} />
                    </a>
                </p>
            </div>
        </footer>
    )
}

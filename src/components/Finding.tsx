import type { Finding } from '../lib/types'

// Severity is carried by the word, the badge shape, and the rail, not by colour alone (see the token set
// in styles.css). critical: a filled badge and a solid rail; warning: an outlined badge and a dashed
// rail; info: a plain label, no rail.
const STYLE: Record<Finding['severity'], { label: string; badge: string; rail: string }> = {
    critical: {
        label: 'Critical',
        badge: 'bg-critical text-page',
        rail: 'border-l-4 border-solid border-critical',
    },
    warning: {
        label: 'Warning',
        badge: 'border border-warning text-warning',
        rail: 'border-l-4 border-dashed border-warning',
    },
    info: {
        label: 'Info',
        badge: 'text-info',
        rail: '',
    },
}

/**
 * The severity word as a badge. Used by the finding card and the security matrix.
 * @since 0.1.0
 */
export function SeverityBadge({ severity }: { severity: Finding['severity'] }) {
    const style = STYLE[severity]
    return (
        <span
            className={`inline-block rounded px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${style.badge}`}
        >
            {style.label}
        </span>
    )
}

// The structural subset `FindingCard` reads, shared by the comparison tool's `Finding` and the
// speed check's `PerfFinding`: both carry these five fields, under different names for the rest.
type CardFinding = {
    severity: Finding['severity']
    label?: string | undefined
    pageUrl?: string | undefined
    title: string
    detail: string
    suggestion: string
}

/**
 * One finding: its severity, where it is, what is wrong, the evidence quoted from the site, and the
 * suggestion. The evidence is text, rendered by React as text, never as markup.
 * @since 0.1.0
 */
export function FindingCard({ finding }: { finding: CardFinding }) {
    return (
        <article className={`rounded-md bg-card p-4 shadow-sm ${STYLE[finding.severity].rail}`}>
            <header className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={finding.severity} />
                {finding.label === undefined ? null : (
                    <span className="text-xs text-muted">{finding.label}</span>
                )}
                {finding.pageUrl && isWebUrl(finding.pageUrl) ? (
                    <a
                        href={finding.pageUrl}
                        rel="noreferrer noopener"
                        target="_blank"
                        className="min-w-0 break-all font-mono text-xs text-muted underline"
                    >
                        {finding.pageUrl}
                    </a>
                ) : null}
            </header>
            <h3 className="mt-2 font-semibold text-ink">{finding.title}</h3>
            <pre className="mt-2 font-mono text-sm break-words whitespace-pre-wrap rounded bg-sunken p-3 text-ink">
                {finding.detail}
            </pre>
            <p className="mt-2 text-sm text-ink">
                <span className="font-semibold">Suggestion: </span>
                {finding.suggestion}
            </p>
        </article>
    )
}

/**
 * The site a finding belongs to, in words.
 * @since 0.1.0
 */
export function siteLabel(site: Finding['site']): string {
    return site === 'a' ? 'Site A' : site === 'b' ? 'Site B' : 'Both sites'
}

// A link is shown only for an http or https address; a scanned page's URL is never a javascript: link.
function isWebUrl(url: string): boolean {
    return /^https?:\/\//i.test(url)
}

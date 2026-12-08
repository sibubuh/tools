import type { SiteView } from '../server/scan'

/**
 * One site's card: where it was read from, how many pages it held, and what could not be read.
 * @since 0.1.0
 */
export function SiteSummary({
    title,
    tone,
    site,
}: {
    title: string
    tone: 'text-site-a' | 'text-site-b'
    site: SiteView
}) {
    const sourceWords =
        site.kind === 'wxr'
            ? 'WordPress export'
            : site.source === 'rest'
              ? 'REST API'
              : site.source === 'sitemap'
                ? 'sitemap'
                : 'no inventory read'
    return (
        <article className="flex flex-col gap-2 rounded-xl border border-rule bg-card p-4 shadow-card">
            <h2 className={`text-label uppercase tracking-wide ${tone}`}>{title}</h2>
            <p className="break-all font-mono text-sm text-ink">{site.label}</p>
            <p className="text-sm text-ink">
                {site.pageCount} {site.pageCount === 1 ? 'page' : 'pages'}, read through{' '}
                {sourceWords}.
            </p>
            {site.errors.length > 0 ? (
                <details>
                    <summary className="cursor-pointer text-sm text-critical">
                        {site.errors.length} could not be read
                    </summary>
                    <ul className="mt-2 list-disc pl-5 text-sm text-ink">
                        {site.errors.map((error) => (
                            <li key={`${error.url}|${error.message}`} className="break-all">
                                {error.url}: {error.message}
                            </li>
                        ))}
                    </ul>
                </details>
            ) : null}
            {site.notices.length > 0 ? (
                <details>
                    <summary className="cursor-pointer text-sm text-muted">
                        {site.notices.length} worth knowing
                    </summary>
                    <ul className="mt-2 list-disc pl-5 text-sm text-muted">
                        {site.notices.map((notice) => (
                            <li key={`${notice.url}|${notice.message}`} className="break-all">
                                {notice.url}: {notice.message}
                            </li>
                        ))}
                    </ul>
                </details>
            ) : null}
        </article>
    )
}

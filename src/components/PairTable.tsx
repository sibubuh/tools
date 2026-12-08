import { Link } from '@tanstack/react-router'
import type { PagePair } from '../lib/compare'

/**
 * The matched page pairs. Each row links to its word diff by index, so the chosen pair is in the URL.
 * @since 0.1.0
 */
export function PairTable({
    scanId,
    pairs,
    selected,
}: {
    scanId: string
    pairs: PagePair[]
    selected: number | undefined
}) {
    if (pairs.length === 0) {
        return (
            <p className="text-sm text-muted">
                No pages paired. The two sites share no page addresses or titles.
            </p>
        )
    }
    return (
        <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Matched page pairs</caption>
            <thead className="text-label uppercase tracking-wide text-muted">
                <tr>
                    <th scope="col" className="w-1/2 py-2 font-semibold text-site-a">
                        Site A page
                    </th>
                    <th scope="col" className="w-1/2 py-2 font-semibold text-site-b">
                        Site B page
                    </th>
                    <th scope="col" className="w-20 py-2 font-semibold">
                        Similar
                    </th>
                </tr>
            </thead>
            <tbody>
                {pairs.map((pair, index) => (
                    <tr key={`${pair.a}|${pair.b}`} className="border-t border-rule">
                        <td className="break-all py-2 pr-2 font-mono text-xs text-ink">{pair.a}</td>
                        <td className="break-all py-2 pr-2 font-mono text-xs text-ink">{pair.b}</td>
                        <td className="py-2">
                            <Link
                                to="/compare/$scanId"
                                params={{ scanId }}
                                search={(prev) => ({ ...prev, pair: index })}
                                aria-current={selected === index ? 'true' : undefined}
                                className="underline tabular-nums aria-[current=true]:font-semibold"
                            >
                                {Math.round(pair.similarity * 100)}%
                            </Link>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    )
}

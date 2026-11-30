import type { Finding } from '../lib/types'
import { SeverityBadge } from './Finding'

// A security finding's id is `security.<rule>.<a|b>`; the rule may hold dots (`asset.plugin.x`).
function ruleOf(finding: Finding): string {
    return finding.id.slice('security.'.length, -'.a'.length)
}

/**
 * The passive security checks laid out by rule, with one column per site. A rule a site does not
 * fail reads "Clear" there.
 * @since 0.1.0
 */
export function SecurityMatrix({ findings }: { findings: Finding[] }) {
    const security = findings.filter((finding) => finding.category === 'security')
    if (security.length === 0)
        return <p className="text-sm text-muted">No security findings on either site.</p>
    const rules = new Map<string, { title: string; a: Finding | null; b: Finding | null }>()
    for (const finding of security) {
        const rule = ruleOf(finding)
        const row = rules.get(rule) ?? { title: finding.title, a: null, b: null }
        if (finding.site === 'a') row.a = finding
        if (finding.site === 'b') row.b = finding
        rules.set(rule, row)
    }
    return (
        <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Security checks by site</caption>
            <thead className="text-xs uppercase tracking-wide text-muted">
                <tr>
                    <th scope="col" className="w-1/2 py-2 font-semibold">
                        Check
                    </th>
                    <th scope="col" className="py-2 font-semibold text-site-a">
                        Site A
                    </th>
                    <th scope="col" className="py-2 font-semibold text-site-b">
                        Site B
                    </th>
                </tr>
            </thead>
            <tbody>
                {[...rules.entries()].map(([rule, row]) => (
                    <tr key={rule} className="border-t border-rule">
                        <td className="py-2 pr-2 text-ink">{row.title}</td>
                        <td className="py-2 pr-2">
                            {row.a ? <SeverityBadge severity={row.a.severity} /> : <Clear />}
                        </td>
                        <td className="py-2 pr-2">
                            {row.b ? <SeverityBadge severity={row.b.severity} /> : <Clear />}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    )
}

function Clear() {
    return <span className="text-xs text-muted">Clear</span>
}

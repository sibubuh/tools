import type { Finding } from '../lib/types'
import { SeverityBadge } from './Finding'

// A security finding's id is `security.<rule>.<a|b>`; the rule may hold dots (`asset.plugin.x`).
function ruleOf(finding: Finding): string {
    return finding.id.slice('security.'.length, -'.a'.length)
}

/**
 * The passive security checks laid out by rule, with one column per site. A rule a site does not
 * fail reads "Clear" there only when that site was checked; otherwise it reads "Not checked".
 * @since 0.1.0
 */
export function SecurityMatrix({
    findings,
    read,
}: {
    findings: Finding[]
    read: { a: boolean; b: boolean }
}) {
    const security = findings.filter((finding) => finding.category === 'security')
    if (security.length === 0 && read.a && read.b)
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
        <>
            <table className="w-full table-fixed text-left text-sm">
                <caption className="sr-only">Security checks by site</caption>
                <thead className="text-label uppercase tracking-wide text-muted">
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
                                {row.a ? (
                                    <SeverityBadge severity={row.a.severity} />
                                ) : (
                                    <Unchecked read={read.a} />
                                )}
                            </td>
                            <td className="py-2 pr-2">
                                {row.b ? (
                                    <SeverityBadge severity={row.b.severity} />
                                ) : (
                                    <Unchecked read={read.b} />
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {read.a && read.b ? null : (
                <p className="text-sm text-muted">
                    A site marked "Not checked" was not read, so its checks did not run.
                </p>
            )}
        </>
    )
}

function Unchecked({ read }: { read: boolean }) {
    return <span className="text-xs text-muted">{read ? 'Clear' : 'Not checked'}</span>
}

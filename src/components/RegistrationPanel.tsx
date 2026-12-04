import type { RdapRegistration } from '../server/rdap'

/**
 * The Domain expiration tab's evidence panel: `CertificatePanel`'s sibling — the same table shape
 * and tokens, over one RDAP answer's plain facts instead of a certificate's. Renders inside the
 * Domain tab's panel, above the findings, and only when RDAP answered — no answer leaves the tab
 * with no panel, the same gap the SSL tab shows for a failed handshake.
 * @since 0.2.0
 */
export function RegistrationPanel({ registration }: { registration: RdapRegistration }) {
    return (
        <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Domain registration</caption>
            <tbody>
                <Row
                    label="Expiration date"
                    value={registration.expirationDate?.toISOString() ?? 'Unknown'}
                />
                <Row label="Status" value={registration.statuses.join(', ') || 'None reported'} />
            </tbody>
        </table>
    )
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <tr className="border-t border-rule align-top">
            <td className="w-40 py-2 pr-2 font-semibold text-ink">{label}</td>
            <td className="break-all py-2 font-mono text-xs text-ink">{value}</td>
        </tr>
    )
}

import type { CertificateFacts } from '../server/tls'

/**
 * The SSL tab's evidence panel: the one certificate the handshake read, as plain facts, not
 * judgement. `DnsRecordTable`'s sibling — same table shape and tokens, over a single certificate
 * instead of seven record types.
 * @since 0.2.0
 */
export function CertificatePanel({ facts }: { facts: CertificateFacts }) {
    return (
        <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Certificate</caption>
            <tbody>
                <Row label="Hostname" value={facts.hostname} />
                <Row label="Valid from" value={facts.notBefore.toISOString()} />
                <Row label="Valid to" value={facts.notAfter.toISOString()} />
                <Row label="Alternative names" value={facts.subjectAltNames.join(', ') || 'None'} />
                <Row label="Protocol" value={facts.protocol ?? 'Unknown'} />
                <Row label="Self-signed" value={facts.selfSigned ? 'Yes' : 'No'} />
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

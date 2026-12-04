// The SSL category's rules. Pure, like every module here: it takes the certificate facts
// `certificateFactsOf` already read and judges them against `now`, a value passed in rather than
// read from the clock, so an expiry boundary is tested without a clock mock.

import type { CertificateFacts } from '../../server/tls'
import type { AuditFinding } from './types'

const WARNING_DAYS = 14
const INFO_DAYS = 30
const OUTDATED_PROTOCOLS = new Set(['TLSv1', 'TLSv1.1'])

/**
 * The SSL category's findings over one certificate's already-read facts, judged against `now`:
 * expired or not-yet-valid is `critical`; under 14 days to expiry is `warning`, under 30 is `info`;
 * a hostname the certificate's subject alternative names do not cover is `critical`; a negotiated
 * TLS 1.0 or 1.1 is `warning`; a self-signed chain is `warning`, not `critical` — it is often a
 * deliberate choice on an internal or staging host.
 * shortcut: the certificate chain is read but never validated against a CVE or cipher-strength
 * feed, so a technically valid but weak cipher is not flagged; upgrade when a dependency carrying
 * that feed is approved.
 * @since 0.2.0
 */
export function tlsFindingsOf(facts: CertificateFacts, now: Date): AuditFinding[] {
    return [
        ...validityFindings(facts, now),
        ...hostnameFindings(facts),
        ...protocolFindings(facts),
        ...selfSignedFindings(facts),
    ]
}

function validityFindings(facts: CertificateFacts, now: Date): AuditFinding[] {
    if (facts.notAfter.getTime() < now.getTime()) {
        return [
            {
                id: 'tls.certificate-expired',
                category: 'ssl',
                severity: 'critical',
                title: 'Certificate has expired',
                detail: `The certificate's validity ended ${facts.notAfter.toISOString()}.`,
                suggestion: 'Renew the certificate immediately; every visitor now sees a warning.',
            },
        ]
    }
    if (facts.notBefore.getTime() > now.getTime()) {
        return [
            {
                id: 'tls.certificate-not-yet-valid',
                category: 'ssl',
                severity: 'critical',
                title: 'Certificate is not yet valid',
                detail: `The certificate's validity starts ${facts.notBefore.toISOString()}.`,
                suggestion:
                    'Check the server clock and the certificate issue date; serve a currently valid certificate.',
            },
        ]
    }
    const daysLeft = (facts.notAfter.getTime() - now.getTime()) / 86_400_000
    if (daysLeft < WARNING_DAYS) {
        return [expiringSoonFinding('warning', daysLeft)]
    }
    if (daysLeft < INFO_DAYS) {
        return [expiringSoonFinding('info', daysLeft)]
    }
    return []
}

function expiringSoonFinding(severity: 'warning' | 'info', daysLeft: number): AuditFinding {
    const days = Math.floor(daysLeft)
    return {
        id: 'tls.certificate-expiring-soon',
        category: 'ssl',
        severity,
        title: 'Certificate is expiring soon',
        detail: `The certificate expires in ${days} day${days === 1 ? '' : 's'}.`,
        suggestion:
            'Renew the certificate before it expires, or confirm automatic renewal is running.',
    }
}

function hostnameFindings(facts: CertificateFacts): AuditFinding[] {
    if (matchesHostname(facts.hostname, facts.subjectAltNames)) return []
    return [
        {
            id: 'tls.hostname-mismatch',
            category: 'ssl',
            severity: 'critical',
            title: 'Certificate does not cover this hostname',
            detail: `${facts.hostname} is not in the certificate's subject alternative names: ${facts.subjectAltNames.join(', ') || 'none'}.`,
            suggestion:
                'Reissue the certificate with this hostname in its subject alternative names.',
        },
    ]
}

function matchesHostname(hostname: string, subjectAltNames: string[]): boolean {
    const host = hostname.toLowerCase()
    return subjectAltNames.some((pattern) => {
        const name = pattern.toLowerCase()
        if (name === host) return true
        if (!name.startsWith('*.')) return false
        const suffix = name.slice(1) // keeps the leading dot, e.g. ".hogwarts.test"
        const label = host.slice(0, host.length - suffix.length)
        return host.endsWith(suffix) && label.length > 0 && !label.includes('.')
    })
}

function protocolFindings(facts: CertificateFacts): AuditFinding[] {
    if (facts.protocol === null || !OUTDATED_PROTOCOLS.has(facts.protocol)) return []
    return [
        {
            id: 'tls.protocol-outdated',
            category: 'ssl',
            severity: 'warning',
            title: `Negotiated ${facts.protocol}, an outdated protocol`,
            detail: `The handshake negotiated ${facts.protocol}. TLS 1.0 and 1.1 are deprecated and fail modern compliance checks.`,
            suggestion:
                'Disable TLS 1.0 and 1.1 on the server, so only TLS 1.2 and 1.3 are offered.',
        },
    ]
}

function selfSignedFindings(facts: CertificateFacts): AuditFinding[] {
    if (!facts.selfSigned) return []
    return [
        {
            id: 'tls.self-signed',
            category: 'ssl',
            severity: 'warning',
            title: 'Certificate is self-signed',
            detail: 'The certificate chain is not signed by a certificate authority a browser trusts.',
            suggestion:
                'Replace it with a certificate from a trusted certificate authority, unless this host is deliberately internal-only.',
        },
    ]
}

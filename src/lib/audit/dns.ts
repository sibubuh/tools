// The DNS category's rules. Pure, like every module here: it takes the record facts
// `lookupRecords` already resolved and never queries a resolver itself. CNAME, TXT, and SOA carry
// no verdict at all — they are reported in the DNS tab's evidence table, never judged here.

import type { DnsField, DnsRecords, MxRecord } from '../../server/dns'
import type { AuditFinding } from './types'

/**
 * The DNS category's findings over one name's already-resolved records: a private or loopback A
 * or AAAA address is `critical`, a domain with no MX record is `info`, and a domain answered by
 * exactly one name server is `warning`. A record type the resolver could not read is a gap, so it
 * is never scored as the record being absent by choice.
 * @since 0.2.0
 */
export function dnsFindingsOf(records: DnsRecords): AuditFinding[] {
    return [
        ...privateAddressFinding('a', records.a, isPrivateV4),
        ...privateAddressFinding('aaaa', records.aaaa, isPrivateV6),
        ...missingMxFinding(records.mx),
        ...singleNsFinding(records.ns),
    ]
}

function privateAddressFinding(
    type: 'a' | 'aaaa',
    field: DnsField<string>,
    isPrivate: (address: string) => boolean,
): AuditFinding[] {
    if (!field.ok) return []
    const bad = field.records.filter(isPrivate)
    if (bad.length === 0) return []
    return [
        {
            id: `dns.${type}-private-address`,
            category: 'dns',
            severity: 'critical',
            title: `${type.toUpperCase()} record resolves to a private or loopback address`,
            detail: `${bad.join(', ')} is not reachable from outside the network it sits on.`,
            suggestion:
                'Point the record at a publicly routable address, or remove it if the host is meant to stay internal.',
        },
    ]
}

function missingMxFinding(mx: DnsField<MxRecord>): AuditFinding[] {
    if (!mx.ok || mx.records.length > 0) return []
    return [
        {
            id: 'dns.mx-missing',
            category: 'dns',
            severity: 'info',
            title: 'No MX record',
            detail: 'The domain has no MX record, so mail addressed to it has nowhere to be delivered.',
            suggestion:
                'Add an MX record if the domain is meant to receive mail, or leave it unset if it never does.',
        },
    ]
}

function singleNsFinding(ns: DnsField<string>): AuditFinding[] {
    if (!ns.ok || ns.records.length !== 1) return []
    return [
        {
            id: 'dns.ns-single',
            category: 'dns',
            severity: 'warning',
            title: 'Only one name server answers for this domain',
            detail: `The domain has one NS record: ${ns.records[0] ?? 'unknown'}.`,
            suggestion:
                'Add a second name server in a different network, so the domain still resolves if one is unreachable.',
        },
    ]
}

function isPrivateV4(address: string): boolean {
    const octets = address.split('.').map(Number)
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return false
    const [a, b] = octets
    return (
        a === 127 ||
        a === 10 ||
        a === 0 ||
        (a === 172 && (b ?? 0) >= 16 && (b ?? 0) <= 31) ||
        (a === 192 && b === 168) ||
        (a === 169 && b === 254)
    )
}

function isPrivateV6(address: string): boolean {
    const lower = address.toLowerCase()
    return (
        lower === '::1' ||
        lower === '::' ||
        lower.startsWith('fc') ||
        lower.startsWith('fd') ||
        lower.startsWith('fe8') ||
        lower.startsWith('fe9') ||
        lower.startsWith('fea') ||
        lower.startsWith('feb')
    )
}

// Looks up a name's DNS records for the DNS tab. The only module besides http.ts that queries
// node:dns/promises; tests/repo.test.ts pins both files.

import { Resolver } from 'node:dns/promises'
import { isIP } from 'node:net'

/**
 * One record type's answer: the records found, or why none could be read. A resolver failure and
 * an empty answer are never the same thing, so a missing MX record (a real DNS fact) is never
 * confused with a resolver that could not be reached.
 * @since 0.2.0
 */
export type DnsField<T> = { ok: true; records: T[] } | { ok: false; gap: string }

/** One MX record, as the resolver reports it. @since 0.2.0 */
export type MxRecord = { priority: number; exchange: string }

/** One name's authority record. @since 0.2.0 */
export type SoaRecord = {
    nsname: string
    hostmaster: string
    serial: number
    refresh: number
    retry: number
    expire: number
    minttl: number
}

/** Every record type the DNS tab reads about one name. @since 0.2.0 */
export type DnsRecords = {
    a: DnsField<string>
    aaaa: DnsField<string>
    cname: DnsField<string>
    mx: DnsField<MxRecord>
    ns: DnsField<string>
    txt: DnsField<string>
    soa: DnsField<SoaRecord>
}

/**
 * Looks up a name's A, AAAA, CNAME, MX, NS, TXT, and SOA records with a resolver of its own
 * (5s timeout, 2 tries), independent of the system resolver `http.ts` uses for its address check.
 * Refuses `localhost`, `*.localhost`, and an IP literal before querying: a DNS record lookup names
 * a domain, not an address a scan already has. Never throws: each record type that cannot be read
 * becomes a gap string on that field, never a silently empty array. Returns `null` when every one
 * of the seven fields came back a gap — a lookup that read nothing at all, including a refused
 * name or a resolver that could not even be constructed — so the caller can tell "measured, and
 * clean" apart from "never measured"; a lookup where
 * even one field is readable still returns the record set, gaps and all, since a partial answer is
 * real evidence and its findings are valid.
 * shortcut: DNS answers come from this machine's resolver, so a GeoDNS or split-horizon site may
 * answer differently elsewhere; upgrade when the tool runs from more than one location or a
 * reported mismatch names a specific site.
 * @since 0.2.0
 */
export async function lookupRecords(hostname: string): Promise<DnsRecords | null> {
    if (hostname === 'localhost' || hostname.endsWith('.localhost') || isIP(hostname) !== 0) {
        return null
    }

    let resolver: Resolver
    try {
        resolver = new Resolver({ timeout: 5000, tries: 2 })
    } catch {
        // A resolver a runtime's own `node:dns/promises` shim refuses to construct has read
        // nothing at all, the same as the loopback/IP-literal refusal above.
        return null
    }
    const [a, aaaa, cname, mx, ns, txt, soa] = await Promise.all([
        field(() => resolver.resolve4(hostname)),
        field(() => resolver.resolve6(hostname)),
        field(() => resolver.resolveCname(hostname)),
        field(() => resolver.resolveMx(hostname)),
        field(() => resolver.resolveNs(hostname)),
        field(() =>
            resolver.resolveTxt(hostname).then((records) => records.map((parts) => parts.join(''))),
        ),
        field(() => resolver.resolveSoa(hostname).then((record) => [record])),
    ])
    const records: DnsRecords = { a, aaaa, cname, mx, ns, txt, soa }
    return Object.values(records).every((entry) => !entry.ok) ? null : records
}

async function field<T>(query: () => Promise<T[]>): Promise<DnsField<T>> {
    try {
        return { ok: true, records: await query() }
    } catch (error) {
        return { ok: false, gap: error instanceof Error ? error.message : String(error) }
    }
}

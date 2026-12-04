// Looks up a domain's registration data for the Domain expiration tab, through the existing HTTP
// fetcher rather than a client of its own, so it inherits the timeout, the body cap, and the
// address refusal. This is the project's first egress to a third party: both requests go to
// rdap.org, never to the audited site.

import type { Fetcher } from '../lib/types'

const RDAP_ACCEPT = 'application/rdap+json'

/**
 * One domain's registration facts, read from an RDAP answer: every status RDAP reports, and the
 * expiration date when the answer carried one.
 * @since 0.2.0
 */
export type RdapRegistration = {
    statuses: string[]
    expirationDate: Date | null
}

/**
 * What the RDAP lookup found, or why it did not. A discriminated union, so a gap can never be read
 * as a registration with no statuses and no expiry.
 * @since 0.2.0
 */
export type RegistrationLookup =
    | { ok: true; registration: RdapRegistration }
    | { ok: false; gap: string }

/**
 * Looks up `hostname`'s registration at `https://rdap.org/domain/<name>`, through `fetcher`. Walks
 * the name at most twice: the name with a leading `www.` stripped, then — only when that answer is
 * a 404 — the same name with one more label stripped off the front. Never throws: a non-200, non-404
 * answer, a network failure, or a body that is not the expected JSON shape is a gap, the same as no
 * answer at all.
 * shortcut: no public suffix list exists in this project, so the RDAP name walk tries only two
 * levels (stripping `www.`, then one more label on a 404); upgrade when a reported domain needs a
 * deeper walk to find its RDAP registrar.
 * shortcut: RDAP is unavailable for many ccTLDs, so the Domain tab is a gap rather than a score for
 * those sites; upgrade when a public RDAP bootstrap registry covers the ccTLD in question.
 * @since 0.2.0
 */
export async function lookupRegistration(
    fetcher: Fetcher,
    hostname: string,
): Promise<RegistrationLookup> {
    const bare = hostname.startsWith('www.') ? hostname.slice('www.'.length) : hostname
    const first = await requestOne(fetcher, bare)
    if (first !== 'not-found') return first

    const labels = bare.split('.')
    if (labels.length < 2) {
        return { ok: false, gap: `no RDAP registrar answered for ${bare}` }
    }
    const stripped = labels.slice(1).join('.')
    const second = await requestOne(fetcher, stripped)
    return second === 'not-found'
        ? { ok: false, gap: `no RDAP registrar answered for ${bare} or ${stripped}` }
        : second
}

// One RDAP request for one name. Returns the literal 'not-found' only for a 404, so the caller can
// tell "try one more label" apart from every other way an answer can fail to arrive.
async function requestOne(
    fetcher: Fetcher,
    name: string,
): Promise<RegistrationLookup | 'not-found'> {
    const outcome = await fetcher.send({
        method: 'GET',
        url: `https://rdap.org/domain/${name}`,
        accept: RDAP_ACCEPT,
    })
    if (outcome.kind === 'failure') return { ok: false, gap: outcome.detail }
    if (outcome.status === 404) return 'not-found'
    if (outcome.status !== 200) {
        return { ok: false, gap: `rdap.org answered ${outcome.status} for ${name}` }
    }
    return parseBody(outcome.bytes, name)
}

function parseBody(bytes: Uint8Array, name: string): RegistrationLookup {
    let body: unknown
    try {
        body = JSON.parse(new TextDecoder().decode(bytes))
    } catch {
        return { ok: false, gap: `rdap.org answered ${name} with a body that is not JSON` }
    }
    if (typeof body !== 'object' || body === null) {
        return { ok: false, gap: `rdap.org answered ${name} with an unexpected body` }
    }
    const record = body as Record<string, unknown>
    const statuses = Array.isArray(record.status)
        ? record.status.filter((entry): entry is string => typeof entry === 'string')
        : []
    const events = Array.isArray(record.events) ? record.events : []
    const expirationEvent = events.find(
        (event): event is Record<string, unknown> =>
            typeof event === 'object' &&
            event !== null &&
            (event as Record<string, unknown>).eventAction === 'expiration',
    )
    const rawDate =
        typeof expirationEvent?.eventDate === 'string' ? expirationEvent.eventDate : null
    const parsedDate = rawDate === null ? null : new Date(rawDate)
    const expirationDate =
        parsedDate !== null && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null
    return { ok: true, registration: { statuses, expirationDate } }
}

// Scan results held in server memory, by id, for a bounded time. The id is random, so one person
// cannot read another's scan by guessing it. Nothing is written to disk.

import type { Finding, MatchMode, SiteSnapshot } from '../lib/types'
import type { PagePair } from '../lib/compare'

/**
 * One finished scan: both snapshots, the findings and pairs, and the authorization the scan ran under.
 * @since 0.1.0
 */
export type HeldScan = {
    id: string
    createdAt: number
    authorizedAt: string
    match: MatchMode
    source: 'auto' | 'rest' | 'sitemap'
    maxPages: number
    a: SiteSnapshot
    b: SiteSnapshot
    findings: Finding[]
    pairs: PagePair[]
}

export const SCAN_TTL_MS = 60 * 60 * 1000

// shortcut: whole scans are held, up to 200 pages a side each; this cap bounds memory at about twenty
// scans. Raise it only with a memory budget, or hold the report instead of the snapshots.
const MAX_SCANS = 20

const scans = new Map<string, HeldScan>()

/**
 * Holds a finished scan and returns its id. Expired scans are dropped first, then the oldest when
 * the cap is reached.
 * @since 0.1.0
 */
export function holdScan(
    scan: Omit<HeldScan, 'id' | 'createdAt'>,
    now: number = Date.now(),
): string {
    for (const [id, held] of scans) {
        if (now - held.createdAt > SCAN_TTL_MS) scans.delete(id)
    }
    while (scans.size >= MAX_SCANS) {
        const oldest = scans.keys().next().value
        if (oldest === undefined) break
        scans.delete(oldest)
    }
    const id = crypto.randomUUID()
    scans.set(id, { ...scan, id, createdAt: now })
    return id
}

/**
 * The held scan with this id, or null when it is unknown or has expired.
 * @since 0.1.0
 */
export function heldScan(id: string, now: number = Date.now()): HeldScan | null {
    const held = scans.get(id)
    if (held === undefined) return null
    if (now - held.createdAt > SCAN_TTL_MS) {
        scans.delete(id)
        return null
    }
    return held
}

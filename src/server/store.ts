// Results held in server memory, by id, for a bounded time. The id is random, so one person cannot
// read another's result by guessing it. Nothing is written to disk. `createStore` carries the
// expiry sweep and the eviction loop once, for every tool that needs one; `holdScan`/`heldScan` and
// `holdCheck`/`heldCheck` are two-line wrappers over their own store.

import type { PerfReport } from '../lib/perf/types'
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

/**
 * One finished speed check: the page it measured and the report it earned, or the message naming
 * why the document could not be read at all. A discriminated union, so a failed check can never be
 * read as a report with no findings.
 * @since 0.2.0
 */
export type HeldCheck =
    | { id: string; createdAt: number; url: string; ok: true; report: PerfReport }
    | { id: string; createdAt: number; url: string; ok: false; message: string }

export const SCAN_TTL_MS = 60 * 60 * 1000
export const CHECK_TTL_MS = 60 * 60 * 1000

// shortcut: whole scans are held, up to 200 pages a side each; this cap bounds memory at about twenty
// scans. Raise it only with a memory budget, or hold the report instead of the snapshots.
const MAX_SCANS = 20
// A check holds one page rather than two 200-page snapshots, so it can afford a higher cap.
const MAX_CHECKS = 50

// The built-in `Omit` is not distributive: over a union such as `HeldCheck` it keeps only the keys
// common to every member, which silently drops `report` and `message` both. Distributing over each
// member first keeps the discriminated shape `createStore` is meant to hold.
type HeldValue<T> = T extends unknown ? Omit<T, 'id' | 'createdAt'> : never

/**
 * A bounded, TTL'd store of one kind of held result: expired entries are dropped first, then the
 * oldest when the cap is reached (a `Map`'s insertion order gives the oldest key for free).
 * @since 0.2.0
 */
export function createStore<T extends { id: string; createdAt: number }>(limits: {
    ttlMs: number
    max: number
}): {
    hold(value: HeldValue<T>, now?: number): string
    held(id: string, now?: number): T | null
} {
    const items = new Map<string, T>()
    return {
        hold(value: HeldValue<T>, now: number = Date.now()): string {
            for (const [id, item] of items) {
                if (now - item.createdAt > limits.ttlMs) items.delete(id)
            }
            while (items.size >= limits.max) {
                const oldest = items.keys().next().value
                if (oldest === undefined) break
                items.delete(oldest)
            }
            const id = crypto.randomUUID()
            // `T` is reconstructed field by field (every key `value` carries, plus `id` and
            // `createdAt`), which is exactly `T`'s shape; the generic constraint just cannot say so
            // structurally, since `T` could in principle be narrowed further than this function
            // knows. The `unknown` step is required because `HeldValue<T>` and `T` do not overlap
            // enough for TypeScript to see it as the same reconstruction.
            items.set(id, { ...value, id, createdAt: now } as unknown as T)
            return id
        },
        held(id: string, now: number = Date.now()): T | null {
            const item = items.get(id)
            if (item === undefined) return null
            if (now - item.createdAt > limits.ttlMs) {
                items.delete(id)
                return null
            }
            return item
        },
    }
}

const scanStore = createStore<HeldScan>({ ttlMs: SCAN_TTL_MS, max: MAX_SCANS })
const checkStore = createStore<HeldCheck>({ ttlMs: CHECK_TTL_MS, max: MAX_CHECKS })

/**
 * Holds a finished scan and returns its id. Expired scans are dropped first, then the oldest when
 * the cap is reached.
 * @since 0.1.0
 */
export function holdScan(
    scan: Omit<HeldScan, 'id' | 'createdAt'>,
    now: number = Date.now(),
): string {
    return scanStore.hold(scan, now)
}

/**
 * The held scan with this id, or null when it is unknown or has expired.
 * @since 0.1.0
 */
export function heldScan(id: string, now: number = Date.now()): HeldScan | null {
    return scanStore.held(id, now)
}

/**
 * Holds a finished speed check and returns its id. Expired checks are dropped first, then the
 * oldest when the cap is reached.
 * @since 0.2.0
 */
export function holdCheck(check: HeldValue<HeldCheck>, now: number = Date.now()): string {
    return checkStore.hold(check, now)
}

/**
 * The held speed check with this id, or null when it is unknown or has expired.
 * @since 0.2.0
 */
export function heldCheck(id: string, now: number = Date.now()): HeldCheck | null {
    return checkStore.held(id, now)
}

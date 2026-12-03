// The held-result stores: the generic cap-and-TTL behaviour that `createStore` carries once, and
// that the scan store and the audit store do not interfere with each other.

import { describe, expect, it } from 'vitest'
import { createStore, heldAudit, heldScan, holdAudit, holdScan } from '../src/server/store'

describe('createStore', () => {
    it('evicts the oldest held value once the cap is reached', () => {
        const store = createStore<{ id: string; createdAt: number; label: string }>({
            ttlMs: 1_000_000,
            max: 2,
        })
        const first = store.hold({ label: 'Gringotts vault 1' }, 0)
        const second = store.hold({ label: 'Gringotts vault 2' }, 1)
        const third = store.hold({ label: 'Gringotts vault 3' }, 2)

        expect(store.held(first, 2)).toBeNull()
        expect(store.held(second, 2)?.label).toBe('Gringotts vault 2')
        expect(store.held(third, 2)?.label).toBe('Gringotts vault 3')
    })

    it('holds a value inside its TTL and drops it once expired', () => {
        const store = createStore<{ id: string; createdAt: number; label: string }>({
            ttlMs: 1_000,
            max: 10,
        })
        const id = store.hold({ label: 'Hogwarts letter' }, 0)

        expect(store.held(id, 999)?.label).toBe('Hogwarts letter')
        expect(store.held(id, 1_001)).toBeNull()
    })

    it('returns null for an id it never held', () => {
        const store = createStore<{ id: string; createdAt: number }>({ ttlMs: 1_000, max: 10 })
        expect(store.held('00000000-0000-4000-8000-000000000000')).toBeNull()
    })
})

describe('the scan store and the check store', () => {
    const scan = {
        authorizedAt: '2026-12-02T10:00:00+07:00',
        match: 'strict' as const,
        source: 'auto' as const,
        maxPages: 5,
        a: { kind: 'wxr' as const, siteUrl: null, pages: [], errors: [], notices: [] },
        b: { kind: 'wxr' as const, siteUrl: null, pages: [], errors: [], notices: [] },
        findings: [],
        pairs: [],
    }

    it('keeps a held scan untouched while 60 audits churn past the audit store cap', () => {
        const scanId = holdScan(scan, 0)

        // The audit store caps at 50; 60 audits push 10 past it, so the oldest ten are evicted
        // from the audit store alone.
        const auditIds = Array.from({ length: 60 }, (_, i) =>
            holdAudit({ url: `https://hogwarts.test/page-${i}`, ok: false, message: 'timeout' }, i),
        )

        expect(heldScan(scanId, 60)?.match).toBe('strict')
        expect(heldAudit(auditIds[0] ?? '', 60)).toBeNull()
        expect(heldAudit(auditIds[59] ?? '', 60)?.url).toBe('https://hogwarts.test/page-59')
        // A lookup by the scan's id against the audit store misses: the two stores hold separate
        // maps, not one keyed by an id a caller could confuse between tools.
        expect(heldAudit(scanId, 60)).toBeNull()
    })
})

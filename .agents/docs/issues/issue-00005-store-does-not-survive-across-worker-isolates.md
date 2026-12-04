---
status: open
created: 2026-12-04T19:59:56+07:00
updated: 2026-12-04T19:59:56+07:00
summary: On Cloudflare Workers, a held scan or audit written by one request can be read by a different, isolate-less request, so the result intermittently vanishes between running a scan/audit and opening its report.
count: 1
---

# Issue 00005: the in-memory store does not survive across Worker isolates

Found while making Cloudflare Workers a deployment target: the store's contract (one process, one
heap) is incompatible with how a Worker actually runs, and the owner knowingly accepted the gap to
ship the deployment.

## Items

- status: open
  area: `src/server/store.ts` (`createStore`, the module-level `scanStore` and `auditStore` maps at
  `src/server/store.ts:95-96`), `src/server/audit/run.ts` (`runAudit` writes with `holdAudit` at
  line 48, `getAudit`/`getAuditReport` read with `heldAudit` at lines 57 and 71), `src/server/scan.ts`
  (`runScan` writes with `holdScan` at line 82, `getScan`/`getPairDiff`/`getReport` read with
  `heldScan` at lines 91, 106, 126).
  summary: `createStore` holds results in a plain `Map` captured in a module-level closure
  (`scanStore`/`auditStore`). That is correct for one long-running Node process, where the write
  request (`runScan`/`runAudit`) and the later read request (`getScan`/`getAudit`/`getReport`/
  `getAuditReport`) are guaranteed to hit the same heap. A Cloudflare Worker runs many isolates in
  parallel across colos, and within one colo an isolate can be evicted and a fresh one spun up at
  any time; isolate reuse across two HTTP requests is an optimization the platform may apply, never
  a contract the platform promises. The form-submit-then-navigate flow both tools use (`runScan`/
  `runAudit` on submit, a navigation to `/compare/$scanId` or `/audit/$auditId` that calls
  `getScan`/`getAudit`) is exactly two separate requests, so on Workers the second request
  intermittently lands on an isolate whose `scanStore`/`auditStore` never saw the write: the scan or
  audit itself succeeded, but its report renders as "unknown or expired" (the same wording an
  actually-expired id produces, per `shape.md`'s description of `audit.$auditId.tsx`), with nothing
  in the UI distinguishing "never happened" from "ran somewhere else". The unit suite cannot catch
  this: `tests/store.test.ts` runs `createStore` in one Vitest process, so a write and a read always
  share the same `Map` by construction — the test's own isolation guarantee is the thing that fails
  in production.
  plan: Not a two-line fix. The shape that preserves today's read-your-own-write consistency (a
  write is immediately visible to the very next read of the same id) is a per-id Durable Object: one
  object instance backs one scan or audit id, so every request for that id is routed to the same
  durable, single-threaded instance regardless of which isolate or colo handled the write. Workers
  KV is not a substitute — it is eventually consistent with up to roughly 60 seconds of global
  propagation, so an immediate read straight after a fresh write (the exact scan-then-view-report
  flow this store exists for) could read stale or absent, trading one intermittent failure mode for
  another. This is a build-and-migrate task, not a config change, so it is out of scope for the
  Workers deployment brief that filed this issue.
  trigger: before the owner relies on the hosted deployment (`tools.bukhori.workers.dev`) for a real
  scan or audit someone other than the owner is expected to complete; a report from a user that a
  freshly-run scan or audit shows "unknown or expired".

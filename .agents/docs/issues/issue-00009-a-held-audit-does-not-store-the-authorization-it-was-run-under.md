---
status: open
created: 2026-12-17T13:30:00+07:00
updated: 2026-12-17T13:30:00+07:00
summary: A held scan stores `authorizedAt`; a held audit stores no equivalent, so the audit half of the project's own "authorization is stored with the result" rule is enforced only at the input validator and leaves no trace on the result.
count: 1
---

# Issue 00009: a held audit does not store the authorization it was run under

Found while adding the MCP server's `audit_site` tool. `rules.md` ("The network boundary") states
that authorization "is asserted before a scan or an audit runs … and the assertion is stored with
the result". The scan half does this: `scanSites` stamps `authorizedAt` on every result
(`src/server/scan.ts`), `HeldScan` carries the field, and `ScanView` surfaces it. The audit half
does not — `HeldAudit` (`src/server/store.ts`) holds the id, the url, the time it was created, and
the report, and nothing about the assertion that permitted it.

Nothing is broken today: `auditInput`'s `z.literal(true)` still refuses an unauthorized request
before it reaches the network, and the MCP tool's own schema does the same. What is missing is the
record. A stored audit cannot be asked, after the fact, whether anyone ever claimed authorization
for it, which is exactly the question the rule exists to answer — and it matters more now that a
second surface can start an audit without a person filling in a form.

Filed rather than fixed in place: changing `HeldAudit`'s shape touches the store, the audit runner,
`AuditView`, and the report page, which is more than the MCP phase that found it should carry.

## Items

- status: open
  area: `src/server/store.ts` (`HeldAudit`, which carries no `authorizedAt`), `src/server/audit/run.ts`
  (`audit`, which returns a result with no field to stamp), `src/server/scan.ts` (`scanSites`, the
  shape the audit half should match), `.agents/docs/rules.md` ("The network boundary", the rule as
  written).
  summary: Give `HeldAudit` an `authorizedAt`, stamped where `scanSites` stamps its own, and surface
  it on `AuditView` as `ScanView` already does. Until then the rule's second clause — stored with
  the result — holds for a scan and not for an audit, and the docs overstate what the tree does.

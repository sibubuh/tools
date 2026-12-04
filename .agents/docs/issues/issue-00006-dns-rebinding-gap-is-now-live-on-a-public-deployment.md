---
status: open
created: 2026-12-04T19:59:56+07:00
updated: 2026-12-04T19:59:56+07:00
summary: The DNS-rebinding gap accepted in architecture.md was accepted conditionally, on the trigger that the tool never becomes a public deployment with a form strangers can submit; making Cloudflare Workers a deployment target fires that trigger.
count: 1
---

# Issue 00006: the DNS-rebinding gap's named trigger has fired

Found while making Cloudflare Workers a deployment target (this is a consequence of that decision,
not a defect introduced by it): the deployment makes the audit and compare forms reachable at
`tools.bukhori.workers.dev` by anyone, which is precisely the condition `architecture.md` named as
the point the accepted trade flips.

## Items

- status: open
  area: `.agents/docs/architecture.md` ("Decision: the fetcher refuses private and loopback
  addresses by default, with a development flag", the "Consequences" bullet "DNS rebinding is
  accepted, not closed"), `src/server/http.ts` (the address-check-then-connect gap the decision
  describes).
  summary: `architecture.md` records that the address check and the request are two separate steps,
  so a resolver that answers a public address for the check and a private address for the actual
  connection is not caught, and it accepts this gap explicitly because "the tool runs as a process
  its owner starts, pointed at sites that owner chose." The same record names an explicit reversal
  condition: "the trade flips if R-4, the deployment target (`roadmap-00001`), lands as a public
  deployment with a form strangers can submit." Making Cloudflare Workers a deployment target is
  exactly that: `tools.bukhori.workers.dev/audit` and `/compare` become forms any visitor can submit
  against any hostname they type, not only hosts the owner chose. An attacker who controls the DNS
  answer for a hostname they themselves point the audit or compare form at (trivial to arrange: it
  is their own domain) can now use this tool as a DNS-rebinding proxy into whatever network the
  Worker runs in, rather than needing to compromise DNS for a host the owner already trusted. The
  gap itself is unchanged code; what changed is who can reach it and under what resolver control.
  plan: `architecture.md` says closing this needs the connection pinned to the address the check
  already resolved, through an approved dispatcher package, and names `undici` as not approved
  (`rules.md`, "Dependencies"). This issue does not propose a fix or a dependency; it records that
  the named trigger fired, so the owner can decide: accept the now-live gap for the deployment, pin
  the connection by evaluating a dispatcher package (a new "Approved for deployment" entry in
  `rules.md`), restrict public form submission some other way, or decline the public deployment.
  Out of scope for the Workers deployment brief that filed this issue: no rebinding fix was
  attempted, per that brief's explicit instruction.
  trigger: already fired, by `tools.bukhori.workers.dev` landing as a public deployment; open until
  the owner decides what to do about the gap now that it is live, not merely accepted-in-principle.

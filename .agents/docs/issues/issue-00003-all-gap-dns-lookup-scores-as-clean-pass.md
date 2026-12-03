---
status: open
created: 2026-12-03T10:30:00+07:00
updated: 2026-12-03T10:30:00+07:00
summary: A DNS lookup where every record field failed produces zero findings and scores 100, indistinguishable from a clean pass. The audit gate ignores measurement failure and treats any non-null record set as a success, breaking the rule that a gap is never a pass.
count: 1
---

# Issue 00003: an all-gap DNS lookup scores as a clean pass

Introduced in phase 5 (`3e7b0e5`, "feat(audit): the dns tab") and found during the phase 6 live run (`5af5d11`, "docs(plan): record the phase 6 commit hash"): a self-scan of a `localhost` target had every DNS field refused, and the DNS tab showed 100/100 with 0 findings.

## Items

- status: open
  area: `src/lib/audit/index.ts:68`
  summary: The DNS category gate checks `if (dns !== null)` and enters regardless of whether any record was actually readable. Because `lookupRecords` in `src/server/dns.ts:51–78` never returns `null` (every field failure degrades that field to a gap object `{ ok: false, gap: "..." }`, never `null`), a lookup where every resolver query failed still passes this gate. Then `dnsFindingsOf` in `src/lib/audit/dns.ts:15–22` correctly skips every gapped field (`if (!field.ok) return []`), so an all-gap record set produces zero findings. `scoreFromFindings([])` in `src/lib/audit/score.ts:28–34` then returns 100 (100 - 0 deduction = 100), and the DNS category contributes a perfect score at weight 10 to the total, indistinguishable from a domain with clean DNS records. Evidence: live run against `localhost` returned `DnsRecords` with all seven fields set to `{ ok: false, gap: "..." }`; the audit report showed DNS tab at 100 with zero findings; `dnsFindingsOf` returned `[]` as intended, since it skips gaps.
  plan: The category needs a way to report "measured but completely unreadable" that is distinct from both "measured and clean" (100) and "not measured at all" (excluded). Currently the gate cannot distinguish them. A design decision is needed on how to represent this state: either the gate checks whether any record was readable before entering the category, or the category's score reports the measurement failure (gap) itself as a finding, or the return type accommodates an unmeasured-failure state separate from zero-findings. The current behavior violates the project's standing rule ("Nothing here is a pass", repeated in the report's own copy) that a gap is never a pass and never an F.
  trigger: none — fix on the next pass over the DNS category's gate logic or `dnsFindingsOf`.

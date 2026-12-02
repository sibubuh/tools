# Issue example

The shape is the lesson. Each item is one finding; the document's `status` is the rollup of its items.

---

```markdown
---
status: open
created: 2026-11-30T11:20:00+07:00
updated: 2026-11-30T11:20:00+07:00
summary: Three false positives from the typo rules on Indonesian copy
count: 3
---

# Issue 00003: typo rules misfire on Indonesian copy

The heuristics were written against English spacing. Three of them fire on correct Indonesian text. Each item carries the fixture that reproduces it.

## Items

- status: open
  area: `src/lib/compare/typos.ts`
  summary: The repeated-word rule fires on reduplication. `anak-anak` and `hati-hati` are one word in Indonesian, not a doubled word, but the rule at `src/lib/compare/typos.ts:64` matches `\b(\w+)[\s-]+\1\b` across the hyphen. Reproduced by `tests/fixtures/gringotts-tentang-kami.html`.
  plan: Restrict the rule to a whitespace separator; a hyphen never separates a doubled word in either language.
  trigger: none — fix on the next pass over `typos.ts`.

- status: open
  area: `src/lib/compare/typos.ts`
  summary: The missing-space-after-punctuation rule fires on decimal separators. `Rp1.500.000` and `3,5 juta` are correct; the rule at `src/lib/compare/typos.ts:91` reads each `.` and `,` as sentence punctuation.
  plan: Skip a `.` or `,` with a digit on both sides.
  trigger: none.

- status: considering
  area: `src/lib/compare/typos.ts`
  summary: The ALL-CAPS rule fires on acronym runs. `PT BPJS KETENAGAKERJAAN` is a legal name, not shouting. The rule at `src/lib/compare/typos.ts:118` reports any run over four words.
  plan: Unclear whether this is worth a rule at all. Measure the hit rate on a real scan before changing the threshold.
  trigger: the first scan against a client site with more than 20 pages.
```

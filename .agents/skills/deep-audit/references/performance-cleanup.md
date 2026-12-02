# Performance, hygiene, operability and tests

## Performance

The scarce resources here are requests against someone else's server, wall time the user waits, and memory held per scan.

### Requests

- Count the requests one scan makes, per site, for each source path. The number must be explainable: one inventory call per 100 items, one page fetch per page, one fixed list of security probes.
- Is anything requested twice? A `HEAD` followed by a `GET` of the same URL when the `GET` alone would do. A security probe for a path already fetched.
- Is the concurrency cap shared across both sites, or per site (making the real cap 12)?
- Does a retry multiply on a site that is down, or is one retry one retry?

### Wall time

- Measure a 50-page scan end to end. Where does the time go: the network, the parse, or the rules?
- The rules are pure and run on text already in memory. If they take a measurable share of a scan, something is quadratic — usually a site-wide duplicate check comparing every page to every other.
- Is anything awaited in series that could be concurrent? The two sites are independent.

### Memory

- A scan holds the full text of every page of two sites. Measure the heap for a 50-page scan and multiply by the number of results the store keeps.
- Is the raw HTML kept after parsing, or only the text and the metadata? Keeping both doubles the footprint for no reader.
- Does the store's TTL actually evict, or does the `Map` only grow?

## Hygiene

- Dead code: an export nobody imports, a branch no input reaches, a type nothing constructs. Verify with `grep` before deleting — a route or a dynamic import is a caller too.
- Duplication: the same URL normalization in three rules. One normalizer, three callers.
- Shims and legacy: this project has no backward compatibility (`AGENTS.md`). A compatibility branch is a finding.
- Stale config: a Biome rule disabled for a file that no longer exists; a script in `package.json` nobody runs.
- Stale docs: a path in `shape.md` that does not resolve, a contract in `typescript.md` the code stopped honouring, an `index.md` row for a moved file. `rules.md` ("Where a fact lives") says which file should have been updated.
- A `shortcut:` comment whose stated upgrade trigger has fired.

## Operability and tests

### Error messages

- Can the user act on each one? "Scan failed" cannot be acted on. "hogwarts.test returned 403 for /wp-json/wp/v2/posts; the REST API may be disabled — the scan fell back to the sitemap" can.
- Does a partial failure read as a partial failure, or does the report look complete when half the pages errored?
- Is the error shown where the user is looking, or only in a server log they will never see?

### Tests

- One test file per pure module. A module without one is a finding.
- Every rule has a negative case. A rule with only positive cases passes a stub that finds a problem in everything.
- No test reaches the network. `grep -rn "fetch\|http" tests/` and check each hit is a stub or a fixture.
- Fixtures are real-shaped WordPress output, not minimal tag soup. A rule is only worth what it catches on a real page.
- Is any test asserting an implementation detail rather than behaviour? Those break on every refactor and get deleted, taking their coverage with them.
- Does any test weaken an assertion to pass? Check the history of a test that changed in the same commit as the code it covers.

# Security

The threat model is unusual: this app is a client that fetches hostile input from sites it does not own, and renders what it found to its own user. Both directions are attack surfaces.

## The network boundary

`rules.md` ("The network boundary") is the contract; `src/server/http.ts` is the only enforcement point. Audit it as the security control it is:

- Is `fetch` called anywhere outside `http.ts`? `grep -rn "fetch(" src/` and account for every hit.
- Is the method check a refusal, or a convention? A `POST` must throw before a request is made.
- Are the caps enforced in code or only in a default argument a caller can override?
- Is the authorization assertion checked on the server, or only in the form? A server function is a public endpoint.
- Does the body size cap actually stop reading, or does it check `content-length` (which a server can lie about) after buffering the whole response?

## SSRF — the scanned URL is attacker-controlled

The user types a URL and the server fetches it. That is SSRF by design, which makes the constraints matter:

- Is a non-`http`/`https` scheme refused? `file://`, `gopher://`, `data:`.
- Is a redirect to a private address followed? `127.0.0.1`, `169.254.169.254` (cloud metadata), `10.0.0.0/8`, `::1`.
- Is a URL with credentials (`https://user:pass@host/`) accepted and the credentials forwarded?
- Is the final URL after redirects re-checked, or only the one the user typed?
- Does an error message leak the response body of an internal address back to the user?

Record a decision in `architecture.md` for whichever of these is deliberately allowed; a dev scanning `http://localhost:8080` is a legitimate use.

## Untrusted markup

- Is a scanned page's HTML ever rendered? `grep -rn "dangerouslySetInnerHTML" src/` must return nothing. The diff view shows text, not markup.
- Is text from a page interpolated into a URL, a selector, or a shell command anywhere?
- Is an entity decoded exactly once? A double decode turns `&amp;lt;script&amp;gt;` into a tag.
- Does the Markdown report escape the page text it quotes? A report is opened in an editor, and a quoted `<script>` in a `.md` rendered as HTML is live.
- Is the XML parser configured without external entity resolution? A WXR upload is a user-supplied XML file; XXE reads local files.
- Is an uploaded WXR file size-capped, and parsed with a bounded depth? A billion-laughs entity expansion is the classic.

## Secrets and leakage

- The project holds no credentials. Confirm that: `grep -rniE "api[_-]?key|password|token|secret" src/`.
- Is a scan result logged? It contains the full text of a client's site.
- Does a finding ever print a secret it found on a scanned site? It must name the location and the kind, never the value (`rules.md`, "Secrets").
- Is the scan store keyed by a guessable id? A sequential id lets one user read another's scan.

## Supply chain

- Every dependency in `package.json` has an entry in `rules.md` ("Dependencies") with its approval date. An unlisted one is a finding.
- `pnpm audit` clean, or each advisory recorded with why it does not apply.
- A transitive dependency that performs network I/O of its own is worth naming: it can bypass `http.ts`.

# Decision record example

A record in `architecture.md`. Four parts: the context that forced a choice, the decision with its date and who made it, what it costs, and what was rejected with the reason. A record without a rejected alternative is usually not a decision — it is a note.

---

```markdown
## Decision: the sitemap adapter tries WP core's path first (owner, 2026-11-30)

### Context

A WordPress site may publish its sitemap at `/wp-sitemap.xml` (core, since 5.5), `/sitemap_index.xml` (Yoast), or `/sitemap.xml` (several other plugins). A site running Yoast serves both core's and Yoast's, and they do not always list the same URLs: Yoast's respects its own noindex settings, core's does not.

### Decision

`src/server/sources/sitemap.ts` tries `/wp-sitemap.xml`, then `/sitemap_index.xml`, then `/sitemap.xml`, and uses the first that parses. Each candidate is one `HEAD` followed by one `GET`, inside the request cap.

### Consequences

- On a Yoast site the inventory comes from core's sitemap, which lists pages Yoast has marked noindex. Those pages then produce a `noindex on a live page` SEO finding — correct, and arguably the point.
- Three candidates means up to three requests before the inventory starts. Within the cap, but it is the slowest path on a site with no sitemap at all.

### Rejected alternatives

- **Trying Yoast's path first.** It matches what the site's SEO plugin considers canonical, but it hides exactly the pages the SEO rules exist to find.
- **Merging every sitemap found.** Duplicate URLs across two sitemaps with different trailing-slash conventions produce two `PageRecord`s for one page, which breaks matching.
- **Reading `/robots.txt` for the `Sitemap:` line first.** It is the correct protocol answer, and it is one more request on every scan for a path that is usually one of the three. Parked: it becomes the right call if a fourth plugin path shows up.
```

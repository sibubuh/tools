# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## What sibubuh-tools is

A suite of tools for the person who looks after a WordPress site: two that read a site and tell you what is worth fixing, two that work on a snippet of code, and one that shrinks an image.

**Compare two sites** (built). You give it two addresses. It reads what each site publishes, compares them page by page, and produces one list of problems: content that drifted, URLs that will cost you traffic, typos, SEO gaps, and security settings that are missing. Every item on the list says where the problem is, quotes the evidence, and names the fix.

**Audit one page** (built). You give it one address. It reads the page and scores it across six categories (security, performance, SEO, DNS lookup, SSL, and domain expiration) and reports one overall score plus findings that each name a fix.

**Format code** (built). You paste source and pick a language. It runs Prettier over it in your browser and shows the result beside what you typed, with every one of Prettier's options there to turn. The code never reaches a server.

**Minify code** (built). You paste CSS or JavaScript and pick a language. It shrinks it in your browser and shows how many bytes that saved, raw and gzipped, beside what you typed. The code never reaches a server.

**Convert images** (built). You drop in one or more images and pick a quality. It converts each to WebP in your browser and shows how many bytes that saved beside what you dropped in. The image never reaches a server.

## Who it is for

The person responsible for a WordPress site who has to answer a question with a deadline attached.

- **Before a launch.** Staging and production should be the same site. Which pages are missing, which copy drifted, which page lost its meta description between the two.
- **After a handover.** A site arrives from another agency. What is on it, what is broken, what is exposed.
- **Against a competitor.** Their site and yours, side by side, on the dimensions that are measurable.
- **Checking one page on its own.** No second site to compare against, just one page whose security, performance, SEO, DNS, certificate, and domain registration each need a number and a list of fixes.

They are not a security researcher and not an SEO consultant. They know WordPress, they are short on time, and they need a list they can work through.

The two code tools are for the same person in a different moment: a snippet to tidy before pasting it into a ticket, a Prettier setting to try before arguing for it in a pull request, or a quick check of how much a theme's `<style>` block or a plugin's footer script would shrink. Nothing to install, and nothing left behind on a server.

## Positioning

Four mechanisms, and the combination is the position. Each one is a thing a neighbouring tool cannot
claim by adding a feature, because each is a decision about what the tool refuses to do.

**Evidence instead of a score.** Every finding quotes the site's own words and names the change. The
reader verifies a finding against the site rather than trusting the tool, so the report survives
disagreement. A tool that reports a grade asks to be believed; this one hands over what it read.

**Two sites paired page by page.** The comparison matches pages across two sites and reports one
merged list. A tool that audits one address at a time cannot answer "did staging drift from
production", because the question is about the pair, not either site.

**Nothing installed on the site.** No plugin, no account on the scanned site, no agent, no login. An
address is the whole input, which means the tool works on a site the user does not control and on a
handover they have not yet been given access to.

**Silence where it could not measure.** A category that failed to measure is left out of the score
instead of counted as zero or as full marks, and the report says it was left out. The number is
therefore about what was actually seen.

## Operating Context

The suite is a hosted web app at `tools.bukhori.workers.dev`, and the same app runs locally. There is
no account, no sign-in, and no history: a visitor arrives at an index of five tools and uses one.

A scan or an audit is a snapshot the user asks for. Its result is held for one hour and then gone;
what survives is the Markdown or JSON the user downloads, which is the artefact that travels into a
ticket, a handover document, or a pull request. Before a scan runs, the user asserts they are
authorized to scan the address.

Two facts shape what a hosted run can report. The SSL category is unavailable on Cloudflare Workers
and is left out of a hosted audit the same way any other unmeasured category is. The playground
sends nothing anywhere: it is the one tool with nothing to authorize, and the only requests it makes
are for its own parsers, one the first time a language is picked.

## Product Principles

**One finding, one fix.** Every item names the page, quotes the evidence, and says what to change. A finding you cannot act on is noise, and noise is what makes a report go unread.

**A low false-positive rate beats broad coverage.** The report is only useful while the reader trusts it. One confident wrong finding costs more attention than five missed ones. A rule that cannot tell a problem from a deliberate choice reports `info`, or does not ship.

**We read; we do not touch.** The tool sends `GET` and `HEAD`, within caps, with a user agent that says who it is. It never logs in, never submits anything, never probes beyond what a site publishes about itself. A scan a site owner would object to is a bug.

**Honest about what it did not see.** A site with its REST API disabled, a page that timed out, an export with no metadata — each is shown as a gap, not quietly dropped. A report that looks complete when it is not is worse than one that admits the hole.

**Every finding is something the reader can act on, and the tool reports what it measured and nothing more.** A comparison reports a difference the reader can decide about; a site audit reports a number backed by what was actually sent, received, resolved, or looked up. Neither tool claims to have seen more than it did.

## What it is not

- **Not a vulnerability scanner.** It reports what a site discloses about its versions and headers. It does not exploit, and it does not claim a site is vulnerable.
- **Not an editor.** It never writes to a scanned site. The fixes are yours to make.
- **Not a monitor.** A scan is a snapshot you ask for, not a watch that runs.
- **Not a ranking tool.** It checks the SEO facts a page states about itself. It does not predict where anything ranks.
- **Not a browser.** The suite never renders a page, so it cannot report a Core Web Vital or anything about what a visitor experiences.
- **Not a replacement for Prettier in your project.** The playground cannot read your `.prettierrc`, so what it shows is Prettier's defaults plus whatever you set in the panel. It settles an argument about a setting; your repository still decides the setting.
- **Not a replacement for the minifier in your build.** The minifier shrinks the one snippet you paste. It does not bundle, resolve an import, read a project's configuration, or produce a source map. It settles "how much would this save"; your build still decides what actually ships.

## Evidence on Hand

What exists and may be used:

- **A live deployment** at `tools.bukhori.workers.dev`, running the same build the repository holds.
- **User documentation** in `docs/`: how to read a report, how to read a site audit, how to use the
  playground, and one page per finding category.
- **Test fixtures** in `tests/fixtures/`, synthetic WordPress markup written to exercise the parsers.
  They imitate a real theme's output, and they are not a real site. A fixture may never be presented
  as one, and its sample data comes from Harry Potter and Dan Brown.

What exists but is not cleared for display: real scan results. The tool has been run against real
sites, and none of those reports has permission to appear as a screenshot, an example, or a quoted
finding. Treat a real report as unavailable until the owner clears a specific one.

What does not exist and must never be invented: users, customer names, testimonials, usage numbers,
benchmarks, comparisons against named competitors, pricing, awards, and press. No surface may imply
adoption the product has not had.

## Accessibility & Inclusion

No formal standard has been adopted. Two requirements are binding anyway:

- **Keyboard and contrast.** Every control must be reachable and operable from the keyboard, and
  text and interface contrast must pass. A control that only works with a pointer is a defect. This
  is a requirement the surfaces are held to, not a result anyone has audited yet.
- **Severity never rests on colour.** A finding's severity is carried by its text label and its
  border treatment, so the report reads the same in black and white, in a printout, and to a reader
  who does not distinguish the colours.

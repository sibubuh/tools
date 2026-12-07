# Product

## What sibubuh-tools is

A suite of tools that read a WordPress site and tell you what is worth fixing, and a code formatter.

**Compare two sites** (built). You give it two addresses. It reads what each site publishes, compares them page by page, and produces one list of problems: content that drifted, URLs that will cost you traffic, typos, SEO gaps, and security settings that are missing. Every item on the list says where the problem is, quotes the evidence, and names the fix.

**Audit one page** (built). You give it one address. It reads the page and scores it across six categories (security, performance, SEO, DNS lookup, SSL, and domain expiration) and reports one overall score plus findings that each name a fix.

**Prettier playground** (built). You paste source code, pick a language, and tune Prettier's formatting options. Formats entirely in your browser. Nothing is uploaded to a server.

## Who it is for

The person responsible for a WordPress site who has to answer a question with a deadline attached, or a developer who wants to format code without leaving the browser.

**WordPress tools** are for the person who:
- **Before a launch** needs to know staging and production are the same site — which pages are missing, which copy drifted, which page lost its meta description between the two.
- **After a handover** receives a site from another agency and needs to know what is on it, what is broken, what is exposed.
- **Checking against a competitor** wants their site and yours, side by side, on dimensions that are measurable.
- **Auditing one page** has no second site to compare against, just one page whose security, performance, SEO, DNS, certificate, and domain registration each need a number and a list of fixes.

They are not a security researcher and not an SEO consultant. They know WordPress, they are short on time, and they need a list they can work through.

**Prettier playground** is for a developer who:
- Wants to format code without installing anything, in any language Prettier supports.
- Is testing Prettier's formatting options to pick the right settings for their project.
- Needs to format a snippet quickly without opening an editor.
- Wants to share a formatted example with a link that carries the code and options in the URL.

## Principles

**One finding, one fix.** Every item names the page, quotes the evidence, and says what to change. A finding you cannot act on is noise, and noise is what makes a report go unread.

**A low false-positive rate beats broad coverage.** The report is only useful while the reader trusts it. One confident wrong finding costs more attention than five missed ones. A rule that cannot tell a problem from a deliberate choice reports `info`, or does not ship.

**We read; we do not touch.** The tool sends `GET` and `HEAD`, within caps, with a user agent that says who it is. It never logs in, never submits anything, never probes beyond what a site publishes about itself. A scan a site owner would object to is a bug.

**Honest about what it did not see.** A site with its REST API disabled, a page that timed out, an export with no metadata — each is shown as a gap, not quietly dropped. A report that looks complete when it is not is worse than one that admits the hole.

**Every finding is something the reader can act on, and the tool reports what it measured and nothing more.** A comparison reports a difference the reader can decide about; a site audit reports a number backed by what was actually sent, received, resolved, or looked up. Neither tool claims to have seen more than it did.

## What it is not

**WordPress tools:**
- **Not a vulnerability scanner.** It reports what a site discloses about its versions and headers. It does not exploit, and it does not claim a site is vulnerable.
- **Not an editor.** It never writes to a scanned site. The fixes are yours to make.
- **Not a monitor.** A scan is a snapshot you ask for, not a watch that runs.
- **Not a ranking tool.** It checks the SEO facts a page states about itself. It does not predict where anything ranks.
- **Not a browser.** The suite never renders a page, so it cannot report a Core Web Vital or anything about what a visitor experiences.

**Prettier playground:**
- **Not a code editor.** It formats; it does not color-highlight, autocomplete, or navigate. Paste your code, pick the formatting options, read the result.
- **Not a full IDE.** It does not debug, refactor, or compile your code.
- **Not a `.prettierrc` reader.** It applies Prettier's defaults and your edits to the options panel; it cannot load a configuration file from your project.

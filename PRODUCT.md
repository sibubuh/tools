# Product

## What sibubuh-tools is

A tool that scans two WordPress sites and tells you how they differ, and what to fix.

You give it two addresses. It reads what each site publishes, compares them page by page, and produces one list of problems: content that drifted, URLs that will cost you traffic, typos, SEO gaps, and security settings that are missing. Every item on the list says where the problem is, quotes the evidence, and names the fix.

## Who it is for

The person responsible for a WordPress site who has to answer a question with a deadline attached.

- **Before a launch.** Staging and production should be the same site. Which pages are missing, which copy drifted, which page lost its meta description between the two.
- **After a handover.** A site arrives from another agency. What is on it, what is broken, what is exposed.
- **Against a competitor.** Their site and yours, side by side, on the dimensions that are measurable.

They are not a security researcher and not an SEO consultant. They know WordPress, they are short on time, and they need a list they can work through.

## Principles

**One finding, one fix.** Every item names the page, quotes the evidence, and says what to change. A finding you cannot act on is noise, and noise is what makes a report go unread.

**A low false-positive rate beats broad coverage.** The report is only useful while the reader trusts it. One confident wrong finding costs more attention than five missed ones. A rule that cannot tell a problem from a deliberate choice reports `info`, or does not ship.

**We read; we do not touch.** The tool sends `GET` and `HEAD`, within caps, with a user agent that says who it is. It never logs in, never submits anything, never probes beyond what a site publishes about itself. A scan a site owner would object to is a bug.

**Honest about what it did not see.** A site with its REST API disabled, a page that timed out, an export with no metadata — each is shown as a gap, not quietly dropped. A report that looks complete when it is not is worse than one that admits the hole.

**The comparison is the product.** Anyone can run a checklist against one site. The value is in the diff: what changed, what is on one side and not the other, and which of those differences matter.

## What it is not

- **Not a vulnerability scanner.** It reports what a site discloses about its versions and headers. It does not exploit, and it does not claim a site is vulnerable.
- **Not an editor.** It never writes to a scanned site. The fixes are yours to make.
- **Not a monitor.** A scan is a snapshot you ask for, not a watch that runs.
- **Not a ranking tool.** It checks the SEO facts a page states about itself. It does not predict where anything ranks.

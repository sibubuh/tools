# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- The comparison tool moved from `/` to `/compare`; `/` is now an index of the tools in this suite.

### Added

- Compare two WordPress sites from a live address or a WordPress export (WXR), with the page inventory from the REST API, the sitemap, or the export.
- Five categories of findings: content, links, typos, SEO, and security, each with its evidence quoted and a suggested fix.
- A result page with a score header, the two sites, the matched pages with a word diff, a security matrix, and filters for category and severity.
- Download a scan's findings as Markdown or JSON.
- Documentation for each category, in `docs/`.
- A delivery check (`/speed`) for one page: measures its server response time, weight, delivery, and images within a fixed request budget, and reports findings for each.
- A delivery score, 0 to 100 with a letter grade, broken down into four weighted aspects; an aspect that could not be measured is left out of the total rather than scored as zero or full marks.
- Download a delivery check's findings as Markdown or JSON.

### Security

- Scans are read-only: `GET` and `HEAD` only, with requests to private and loopback addresses refused.
- Each scan asks for confirmation that the owner is authorized to scan both sites, and the server refuses a scan without it.

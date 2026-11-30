# Security

The security checks read what a site publishes about itself. They send only read requests to the home page, to the plain-http address of the site, to a few paths WordPress publishes, and to a fixed list of files that should never be public. No check tries a password, sends a payload, or probes beyond that list.

Each check says what it found and where. A secret is reported by its location and its kind. The value itself is never copied into the report, so read it in the file it came from.

## The site is served over plain http

The plain-http address of the site does not redirect to https. Every login and form on the site crosses the network unencrypted. This is critical, and it is the first thing to fix.

An address that does not answer at all is not a finding. A site that is https only is correct.

## A site that could not be checked

When the home page of a site cannot be read, the header and disclosure checks have nothing to read. The matrix shows "Not checked" for that site, not "Clear", and a line under the matrix says so. A check that is not marked "Not checked" was run and passed.

## Missing security headers

The home page is checked for these headers: HSTS, Content-Security-Policy, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and Permissions-Policy. HSTS and Content-Security-Policy are warnings. The others are information. HSTS is checked only on an https site, because browsers ignore it over plain http.

## What the site discloses

Some pages name the software and its version: the X-Powered-By and Server headers, the generator tag, and the readme file. A version tells an attacker which weaknesses to try, so the finding asks you to remove or hide it.

The REST API and the author archives can list the site's user names. A list of users is a finding for the same reason.

## Exposed files

A file that should never be public, such as an environment file, a Git repository, a backup of the WordPress configuration, or a debug log, is critical when it answers with its expected content. A page that answers 200 to every path is not reported, because it is not a file.

## Plugins and themes

The tool lists the plugins and themes whose versions appear in the home page. The finding names each version. The tool does not say a version is vulnerable. Compare the version with the vendor's advisories.

## Directory listing

If the uploads folder shows its contents, the finding says so. A listing shows every file a visitor could guess.

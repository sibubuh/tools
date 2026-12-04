# SSL Scanner

The SSL scanner opens one TLS connection to the site and reads its certificate: what it covers, how long it is valid, and how it was issued. Nothing is sent after the handshake, and no request follows it.

## Expired or not yet valid

A certificate whose validity window has already ended, or has not started yet, is critical: every visitor sees a browser warning. The suggestion is to renew it immediately, or to check the server's clock and the certificate's issue date if it has not started yet.

## Expiring soon

A certificate expiring within 14 days is a warning; within 30 days is info. The suggestion is to renew it, or confirm that automatic renewal is actually running.

## The certificate does not cover this address

A certificate that does not list the audited hostname (plain or as a wildcard) among its subject alternative names is critical. A browser will refuse to trust it for this address even though the chain itself may be fine. The suggestion is to reissue the certificate with the hostname included.

## An outdated protocol

A handshake that negotiates TLS 1.0 or 1.1 is a warning: both are deprecated and fail modern compliance checks. The suggestion is to disable them on the server, so only TLS 1.2 and 1.3 are offered.

## Self-signed

A certificate not signed by a certificate authority a browser trusts is a warning, not critical: it is often a deliberate choice on an internal or staging host. The suggestion is to replace it with a certificate from a trusted authority, unless that is the case here.

## What this check cannot see

No cipher-strength or CVE check runs against the certificate: a technically valid but weak cipher is not flagged. The handshake happens once, from one location, so a certificate or cipher that differs by edge or by region is not seen.

On the hosted deployment at `tools.bukhori.workers.dev`, this category is not available at all and is left out of the report, the same way any other unmeasured category is. The other five categories are unaffected.

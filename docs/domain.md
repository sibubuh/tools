# Domain expiration

This check looks up the domain's own registration record (RDAP, the registry's public record of who holds a domain and until when) and reports what it says about expiry and status. It never queries the site.

## Expired

A domain whose registration has already expired is critical. An expired registration can be reclaimed or resold to someone else, which is one of the most common ways a site disappears with no warning on the page itself. The suggestion is to renew it immediately.

## Expiring soon

A registration expiring within 30 days is a warning; within 60 days is info. The suggestion is to renew it, or confirm with the registrar that automatic renewal is set up.

## On hold or pending deletion

A registration status of "client hold" or "pending delete" is a warning: the domain can stop resolving while the status is in place, even before its expiry date arrives. The suggestion is to contact the registrar to have it cleared.

## When there is no answer

Not every domain has a public registration record this check can reach. When that happens, the Domain tab is not scored at all: never a pass, and never an F for something the check could not see.

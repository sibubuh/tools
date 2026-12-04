# DNS Lookup

The DNS lookup reads a domain's own records straight from a resolver, never from the site itself. A slow or unreachable page does not affect this category, and a page that could not be read at all can still show a DNS report.

## A record resolving to a private address

An A or AAAA record that resolves to a private or loopback address is critical. No visitor outside that network can reach it, so the domain is effectively unreachable from the public internet. The suggestion is to point the record at a publicly routable address, or remove it if the host is meant to stay internal.

## No mail record

A domain with no MX record is reported as info: mail addressed to it has nowhere to be delivered. This is correct and expected for a domain that is not meant to receive mail.

## Only one name server

A domain answered by exactly one name server is a warning. If that one server becomes unreachable, the domain stops resolving everywhere. The suggestion is to add a second name server in a different network.

## What is shown without a verdict

The CNAME, TXT (including SPF), and SOA records are listed in the evidence table but never judged. A correct set of these looks different for every domain, and a wrong guess here costs more trust than it is worth.

## A lookup that read nothing at all

When every record type comes back unreadable, the DNS tab is not scored at all. It shows as not checked, never as a clean pass.

## What this check cannot see

The answers come from the resolver this tool runs on. A domain using GeoDNS or split-horizon DNS may answer differently to a visitor elsewhere; this check reports only what it saw from where it ran. DNSSEC is not validated.

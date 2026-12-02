# Links

The link findings are about addresses: which pages share one, which pages lead nowhere, and which pages answer with an error.

## Pages that share one path

Two pages on a site resolve to the same address after normalization. Addresses that differ only in case, a trailing slash, or the encoding of a letter count as one. The finding names the pages.

The suggestion is to keep one address and redirect the others to it with a 301, then update the links that point at the others.

Site-wide problems like this are reported once, with the pages listed. The finding does not repeat for each page.

## A page that leads nowhere

A page links to no other page of the same site, apart from the navigation and footer that every page repeats. A reader who arrives at it has no next step.

The suggestion is to add a link in the body text to the page a reader would go to next.

## A page that answers with an error

A page answers with a status other than success. The finding shows the status. A redirect is followed up to five hops before the status is read.

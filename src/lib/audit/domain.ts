// The Domain expiration category's rules. Pure, like every module here: it takes the registration
// facts `lookupRegistration` already read and judges them against `now`, a value passed in rather
// than read from the clock, so an expiry boundary is tested without a clock mock. A missing RDAP
// answer is never passed here at all — the caller excludes the category from the score instead,
// the same way an unmeasured SSL category is excluded rather than scored.

import type { RdapRegistration } from '../../server/rdap'
import type { AuditFinding } from './types'

const WARNING_DAYS = 30
const INFO_DAYS = 60
// RDAP reports a status as lowercase words with spaces (`client hold`), while the two EPP codes
// this rule looks for are usually written in camelCase; normalised comparison reads either form.
const HELD_STATUSES = new Set(['clienthold', 'pendingdelete'])

/**
 * The Domain expiration category's findings over one registration's already-read facts: an expired
 * domain is `critical`; under 30 days to expiry is `warning`, under 60 is `info`; `clientHold` or
 * `pendingDelete` among the reported statuses is `warning`. No expiration event in the answer
 * leaves the expiry rule silent, rather than guessing a date RDAP did not report.
 * @since 0.2.0
 */
export function domainFindingsOf(registration: RdapRegistration, now: Date): AuditFinding[] {
    return [...expiryFindings(registration, now), ...statusFindings(registration)]
}

function expiryFindings(registration: RdapRegistration, now: Date): AuditFinding[] {
    const { expirationDate } = registration
    if (expirationDate === null) return []
    if (expirationDate.getTime() < now.getTime()) {
        return [
            {
                id: 'domain.expired',
                category: 'domain',
                severity: 'critical',
                title: 'Domain registration has expired',
                detail: `The registration's expiration date was ${expirationDate.toISOString()}.`,
                suggestion:
                    'Renew the domain immediately; an expired registration can be reclaimed or resold to someone else.',
            },
        ]
    }
    const daysLeft = (expirationDate.getTime() - now.getTime()) / 86_400_000
    if (daysLeft < WARNING_DAYS) return [expiringSoonFinding('warning', daysLeft)]
    if (daysLeft < INFO_DAYS) return [expiringSoonFinding('info', daysLeft)]
    return []
}

function expiringSoonFinding(severity: 'warning' | 'info', daysLeft: number): AuditFinding {
    const days = Math.floor(daysLeft)
    return {
        id: 'domain.expiring-soon',
        category: 'domain',
        severity,
        title: 'Domain registration is expiring soon',
        detail: `The registration expires in ${days} day${days === 1 ? '' : 's'}.`,
        suggestion:
            'Renew the domain before it expires, or confirm automatic renewal is set up with the registrar.',
    }
}

function statusFindings(registration: RdapRegistration): AuditFinding[] {
    const held = registration.statuses.some((status) =>
        HELD_STATUSES.has(status.toLowerCase().replace(/[\s-]/g, '')),
    )
    if (!held) return []
    return [
        {
            id: 'domain.registration-held',
            category: 'domain',
            severity: 'warning',
            title: 'Domain registration carries a hold or pending-delete status',
            detail: `RDAP reports: ${registration.statuses.join(', ')}.`,
            suggestion:
                'Contact the registrar to clear the hold before the domain stops resolving.',
        },
    ]
}

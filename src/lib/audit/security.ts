// The Security category's adapter. The checks themselves run in `src/server/security.ts`, which
// does the fetching; this module only reshapes their already-produced findings to fit the audit's
// own shape, dropping `site` rather than stripping it with a regex.

import type { Finding } from '../types'
import type { AuditFinding } from './types'

/**
 * The Security category's findings from `checkSecurity`'s own output, called with `site: null`. Its
 * findings already carry no site suffix and `site: 'both'`, since a one-page audit has only one
 * side to label.
 * @since 0.2.0
 */
export function securityFindingsOf(findings: Finding[]): AuditFinding[] {
    return findings.map(auditFindingOf)
}

function auditFindingOf(finding: Finding): AuditFinding {
    return {
        id: finding.id,
        category: 'security',
        severity: finding.severity,
        title: finding.title,
        detail: finding.detail,
        suggestion: finding.suggestion,
        ...(finding.pageUrl === undefined ? {} : { pageUrl: finding.pageUrl }),
    }
}

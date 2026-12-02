// The speed check's pure half, assembled: one measured page in, one report out.

import { perfFindings } from './rules'
import { perfScore } from './score'
import type { PageMeasurement, PerfReport } from './types'

/**
 * One page's full report: its findings and its delivery score, from one measurement.
 * @since 0.2.0
 */
export function reportOf(m: PageMeasurement): PerfReport {
    return { measurement: m, findings: perfFindings(m), score: perfScore(m) }
}

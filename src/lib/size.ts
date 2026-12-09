// The locale is pinned rather than read from the browser: a route that server-renders this figure
// would otherwise group the same number one way on the server and another in the client, which is
// a hydration mismatch.
const NUMBER = new Intl.NumberFormat('en-US')
// A separate instance because a megabyte figure always carries one decimal, even a trailing zero
// (`1.0 MB`), which `NUMBER`'s own default of zero fraction digits would drop.
const MEGABYTES = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
})

/**
 * How much smaller `after` is than `before`, as a whole percentage. Zero for an empty input, so
 * an empty pane reads "0% smaller" rather than dividing by zero, and never negative — a result
 * that grew reports 0 rather than a minus sign the reader has to decode.
 *
 * @since 0.2.0
 */
export function savingPercent(before: number, after: number): number {
    if (before <= 0 || after >= before) return 0
    return Math.round(((before - after) / before) * 100)
}

/**
 * Renders a byte count for a reader: whole bytes under 1,024, whole kilobytes (1,024 B each) under
 * 1,024 KB, and megabytes with one decimal from there. The unit is chosen from the *rounded* figure,
 * not the raw one, so a count that only reaches its boundary after rounding (1023.6 KB, say) is
 * promoted to the unit above rather than printed as that unit's own impossible maximum (`1,024 KB`).
 *
 * @since 0.2.0
 */
export function formatBytes(count: number): string {
    if (count < 1024) return `${NUMBER.format(count)} B`
    const kb = Math.round(count / 1024)
    if (kb < 1024) return `${NUMBER.format(kb)} KB`
    const mb = Math.round((count / (1024 * 1024)) * 10) / 10
    return `${MEGABYTES.format(mb)} MB`
}

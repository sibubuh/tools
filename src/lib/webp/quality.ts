/** @since 0.2.0 */
export const DEFAULT_QUALITY = 80

/**
 * A whole number in 1–100, clamping `raw` to the range and falling back to `DEFAULT_QUALITY` when
 * `raw` is not a number at all (`NaN`, which a blank or non-numeric slider input parses to).
 *
 * @since 0.2.0
 */
export function clampQuality(raw: number): number {
    if (Number.isNaN(raw)) return DEFAULT_QUALITY
    return Math.round(Math.min(100, Math.max(1, raw)))
}

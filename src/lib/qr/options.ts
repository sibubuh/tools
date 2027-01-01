/**
 * A QR code's error-correction level: how much of the encoded data can be lost (a scratch, a
 * printing smudge) and still decode. A higher level survives more damage at the cost of a larger
 * matrix for the same text.
 *
 * @since 0.2.0
 */
export type EccLevel = 'L' | 'M' | 'Q' | 'H'

/** @since 0.2.0 */
export const ECC_LEVELS: ReadonlyArray<{ readonly value: EccLevel; readonly label: string }> = [
    { value: 'L', label: 'Low — survives up to 7% data loss' },
    { value: 'M', label: 'Medium — survives up to 15% data loss' },
    { value: 'Q', label: 'Quartile — survives up to 25% data loss' },
    { value: 'H', label: 'High — survives up to 30% data loss' },
]

/**
 * uqr's own default is `L`; a printed code is handled and scuffed, so `M` is the level this tool
 * starts a visitor on.
 *
 * @since 0.2.0
 */
export const DEFAULT_ECC: EccLevel = 'M'

/** @since 0.2.0 */
export const PNG_SIZES = [256, 512, 1024] as const

/** @since 0.2.0 */
export const DEFAULT_PNG_SIZE = 512

/**
 * A whole number between the smallest and largest of `PNG_SIZES`, clamping `raw` to that range
 * and falling back to `DEFAULT_PNG_SIZE` when `raw` is not a number at all (`NaN`, which a blank
 * or non-numeric input parses to).
 *
 * @since 0.2.0
 */
export function clampPngSize(raw: number): number {
    if (Number.isNaN(raw)) return DEFAULT_PNG_SIZE
    const min = PNG_SIZES[0]
    const max = PNG_SIZES[2]
    return Math.round(Math.min(max, Math.max(min, raw)))
}

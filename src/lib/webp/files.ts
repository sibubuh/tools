/**
 * The image MIME types `toWebp` accepts. SVG is deliberately excluded: `createImageBitmap` on an
 * SVG blob is not reliable across browsers, so a visitor's SVG is refused before conversion rather
 * than silently failing or rendering wrong in one browser and not another.
 *
 * @since 0.2.0
 */
export const WEBP_INPUT_TYPES = [
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/bmp',
    'image/avif',
    'image/webp',
] as const

/** @since 0.2.0 */
export const MAX_INPUT_BYTES = 25 * 1024 * 1024

/**
 * A sentence a visitor can act on, naming `file`, when it will not convert — or `null` when it
 * will.
 *
 * @since 0.2.0
 */
export function rejectionFor(file: { name: string; type: string; size: number }): string | null {
    if (!WEBP_INPUT_TYPES.includes(file.type as (typeof WEBP_INPUT_TYPES)[number])) {
        return `${file.name} is not a supported image type.`
    }
    if (file.size > MAX_INPUT_BYTES) {
        return `${file.name} is over the 25 MB limit.`
    }
    return null
}

/**
 * The filename a converted file is saved under: the last extension replaced with `.webp`. A name
 * with no extension gains one. A dotfile's leading dot is not read as an extension marker, so the
 * whole name is kept (`.gitignore` becomes `.gitignore.webp`, never `.webp`), and only the last of
 * several extensions goes (`horcrux.tar.gz` becomes `horcrux.tar.webp`). A name already ending
 * `.webp` is returned unchanged.
 *
 * @since 0.2.0
 */
export function webpNameOf(name: string): string {
    if (name.toLowerCase().endsWith('.webp')) return name
    const lastDot = name.lastIndexOf('.')
    if (lastDot <= 0) return `${name}.webp`
    return `${name.slice(0, lastDot)}.webp`
}

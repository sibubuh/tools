/**
 * Splits `text` into its QR lines: one per line of input, trimmed, with a blank line dropped.
 * Every non-blank line becomes its own QR code, so there is no cap — capping the input is the one
 * thing this batch tool refuses to do.
 *
 * @since 0.2.0
 */
export function qrLinesOf(text: string): string[] {
    return text
        .split(/\r\n|\r|\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
}

/**
 * The filename one encoded line is saved under: `qr-<index+1>-<slug>.<extension>`, the slug
 * lowercased from `line` with a run of non-alphanumeric characters collapsed to one `-`, trimmed
 * at both ends, and capped at 40 characters. The `index+1` prefix is what keeps two identical
 * lines from colliding, since both would otherwise slug to the same name; a line with no
 * alphanumeric character at all (`"!!!"`) slugs to nothing, so the name falls back to
 * `qr-<index+1>.<extension>`. Same job as `webpNameOf` (`src/lib/webp/files.ts`).
 *
 * @since 0.2.0
 */
export function qrFileNameOf(line: string, index: number, extension: string): string {
    const slug = line
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 40)
        // Trimmed after the cap, not before: a cut landing mid-separator would otherwise leave
        // the dash dangling on the end of the filename.
        .replace(/^-+|-+$/g, '')
    const base = slug.length > 0 ? `qr-${index + 1}-${slug}` : `qr-${index + 1}`
    return `${base}.${extension}`
}

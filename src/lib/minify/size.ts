/**
 * The byte length of `text` as UTF-8 — what a browser actually downloads, which is not
 * `text.length` for anything outside ASCII.
 *
 * @since 0.2.0
 */
export function byteLength(text: string): number {
    return new TextEncoder().encode(text).length
}

/**
 * The gzipped byte length of `text`, the figure that decides what a visitor's server will really
 * send. Returns `null` rather than throwing where `CompressionStream` is missing, so the size
 * readout loses one segment instead of the page losing the readout.
 *
 * @since 0.2.0
 */
export async function gzipLength(text: string): Promise<number | null> {
    if (typeof CompressionStream !== 'function') return null
    try {
        const compressed = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))
        return (await new Response(compressed).arrayBuffer()).byteLength
    } catch {
        return null
    }
}

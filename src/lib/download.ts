/**
 * Saves `blob` to the visitor's disk as `filename`, through the object-URL-and-anchor dance a
 * browser needs for a file that was never fetched from a URL. The revoke is deferred a second
 * rather than run right after `click()`: some browsers start the download on a later tick, and an
 * immediate revoke would race it.
 *
 * @since 0.2.0
 */
export function saveBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

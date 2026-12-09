import type { ChangeEvent, DragEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { saveBlob } from '../lib/download'
import { formatBytes, savingPercent } from '../lib/size'
import { WEBP_INPUT_TYPES, rejectionFor, webpNameOf } from '../lib/webp/files'
import { DEFAULT_QUALITY, clampQuality } from '../lib/webp/quality'

type Item = {
    id: string
    file: File
    rejected: string | null
    converting: boolean
    blob: Blob | null
    previewUrl: string | null
    width: number | null
    height: number | null
    message: string | null
    convertedQuality: number | null
}

const button = 'rounded bg-ink px-4 py-2 font-semibold text-page disabled:opacity-50'
const secondaryButton =
    'rounded border border-rule bg-card px-3 py-1 text-sm text-ink disabled:opacity-50'

/**
 * Converts images to WebP on the browser's own canvas, one row per file. A file `rejectionFor`
 * refuses appears in the same list with its own reason rather than a separate alert, and the rest
 * of the batch still converts. Conversion runs one file at a time, never through `Promise.all`:
 * twenty 12-megapixel photos decoded at once is how this page runs a phone out of memory.
 * @since 0.2.0
 */
export function WebpConverter() {
    const [items, setItems] = useState<Item[]>([])
    const [quality, setQuality] = useState(DEFAULT_QUALITY)

    // Read inside the conversion effect instead of depending on `items` directly: a conversion's
    // own state update produces a new `items` array, and depending on it would re-debounce every
    // file still waiting behind the one that just finished.
    const itemsRef = useRef<Item[]>(items)
    itemsRef.current = items

    useEffect(() => {
        return () => {
            for (const item of itemsRef.current) {
                if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
            }
        }
    }, [])

    const idsKey = items.map((item) => item.id).join(',')

    useEffect(() => {
        let cancelled = false
        const timer = setTimeout(() => {
            async function run() {
                for (const item of itemsRef.current) {
                    if (cancelled) return
                    if (item.rejected || item.convertedQuality === quality) continue
                    setItems((prev) =>
                        prev.map((i) => (i.id === item.id ? { ...i, converting: true } : i)),
                    )
                    // Guarded the same way `MinifyPlayground.tsx` guards its own dynamic import:
                    // `import.meta.env.SSR` is a compile-time constant Vite folds to `false`, so
                    // the canvas code behind it is dropped from the server build rather than
                    // merely left unreached.
                    if (import.meta.env.SSR) return
                    const { toWebp } = await import('../lib/webp/convert')
                    const result = await toWebp(item.file, quality)
                    if (cancelled) return
                    setItems((prev) =>
                        prev.map((i) => {
                            if (i.id !== item.id) return i
                            if (!result.ok) {
                                // The last good result stays on screen: a failed re-conversion at
                                // a new quality must not blank out an earlier success.
                                return { ...i, converting: false, message: result.message }
                            }
                            // Revoked here, before the replacement is created, so a superseded
                            // preview never outlives the row it belonged to.
                            if (i.previewUrl) URL.revokeObjectURL(i.previewUrl)
                            return {
                                ...i,
                                converting: false,
                                message: null,
                                blob: result.blob,
                                previewUrl: URL.createObjectURL(result.blob),
                                width: result.width,
                                height: result.height,
                                convertedQuality: quality,
                            }
                        }),
                    )
                }
            }
            run()
        }, 250)
        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [idsKey, quality])

    function addFiles(fileList: FileList | null) {
        if (!fileList || fileList.length === 0) return
        const files = Array.from(fileList)
        setItems((prev) => [
            ...prev,
            ...files.map((file) => ({
                id: crypto.randomUUID(),
                file,
                rejected: rejectionFor(file),
                converting: false,
                blob: null,
                previewUrl: null,
                width: null,
                height: null,
                message: null,
                convertedQuality: null,
            })),
        ])
    }

    function onInputChange(e: ChangeEvent<HTMLInputElement>) {
        addFiles(e.target.files)
        // Clearing the value lets the same file be chosen again right after, which otherwise
        // fires no `change` event at all.
        e.target.value = ''
    }

    function onDrop(e: DragEvent<HTMLLabelElement>) {
        e.preventDefault()
        addFiles(e.dataTransfer.files)
    }

    function downloadAll() {
        for (const item of items) {
            const blob = item.blob
            if (blob) saveBlob(blob, webpNameOf(item.file.name))
        }
    }

    const converted = items.filter((item) => item.blob !== null)
    const totalBefore = converted.reduce((sum, item) => sum + item.file.size, 0)
    const totalAfter = converted.reduce((sum, item) => sum + (item.blob?.size ?? 0), 0)

    return (
        <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
            <header>
                <h1 className="text-title text-ink">WebP converter</h1>
                <p className="text-body mt-1 text-muted">
                    Converts images to WebP in your browser. Nothing is uploaded.
                </p>
            </header>

            <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-rule border-dashed bg-card p-6 text-center text-sm text-muted transition-colors hover:border-ink"
            >
                <span>Drop images here, or choose files below.</span>
                <input
                    type="file"
                    multiple
                    accept={WEBP_INPUT_TYPES.join(',')}
                    aria-label="Images to convert"
                    onChange={onInputChange}
                    className="text-sm text-ink"
                />
            </label>

            <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                    <label htmlFor="webp-quality" className="text-label text-ink">
                        Quality
                    </label>
                    <input
                        id="webp-quality"
                        type="range"
                        min={1}
                        max={100}
                        value={quality}
                        onChange={(e) => setQuality(clampQuality(Number(e.target.value)))}
                    />
                    <span className="text-sm text-muted tabular-nums">{quality}</span>
                </div>
                <button
                    type="button"
                    className={`${button} ml-auto`}
                    disabled={converted.length === 0}
                    onClick={downloadAll}
                >
                    Download all
                </button>
            </div>

            {items.length === 0 ? null : (
                <p role="status" className="text-sm text-muted tabular-nums">
                    {converted.length} of {items.length} converted
                    {converted.length > 0
                        ? ` · ${formatBytes(totalBefore)} → ${formatBytes(totalAfter)} · ${savingPercent(totalBefore, totalAfter)}% smaller`
                        : ''}
                </p>
            )}

            {items.length === 0 ? null : (
                <ul className="flex flex-col gap-2">
                    {items.map((item) => (
                        <ItemRow key={item.id} item={item} />
                    ))}
                </ul>
            )}
        </div>
    )
}

function ItemRow({ item }: { item: Item }) {
    if (item.rejected) {
        return (
            <li className="flex items-center gap-3 rounded-lg border border-rule bg-card p-3 text-sm">
                <span className="text-ink">{item.file.name}</span>
                <span className="text-critical">{item.rejected}</span>
            </li>
        )
    }

    const { blob } = item
    return (
        <li className="flex items-center gap-3 rounded-lg border border-rule bg-card p-3 text-sm">
            {item.previewUrl ? (
                // Decorative: the file name beside it already carries the information.
                <img
                    src={item.previewUrl}
                    alt=""
                    width={48}
                    height={48}
                    className="h-12 w-12 shrink-0 rounded object-cover"
                />
            ) : (
                <div className="h-12 w-12 shrink-0 rounded bg-sunken" aria-hidden="true" />
            )}
            <div className="flex flex-1 flex-col gap-1">
                <span className="text-ink">
                    {item.file.name} → {webpNameOf(item.file.name)}
                </span>
                {blob ? (
                    <span className="text-muted tabular-nums">
                        {formatBytes(item.file.size)} → {formatBytes(blob.size)} ·{' '}
                        {savingPercent(item.file.size, blob.size)}% smaller
                        {item.width !== null && item.height !== null
                            ? ` · ${item.width}×${item.height}`
                            : ''}
                    </span>
                ) : item.converting ? (
                    <span className="text-muted">Converting…</span>
                ) : item.message ? (
                    <span className="text-critical">{item.message}</span>
                ) : (
                    <span className="text-muted">Queued…</span>
                )}
                {blob && item.message ? (
                    <span className="text-critical">{item.message}</span>
                ) : null}
            </div>
            {blob ? (
                <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => saveBlob(blob, webpNameOf(item.file.name))}
                >
                    Download
                </button>
            ) : null}
        </li>
    )
}

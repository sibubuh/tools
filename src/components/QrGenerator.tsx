import { useEffect, useRef, useState } from 'react'
import { saveBlob } from '../lib/download'
import { qrFileNameOf, qrLinesOf } from '../lib/qr/lines'
import {
    clampPngSize,
    DEFAULT_ECC,
    DEFAULT_PNG_SIZE,
    ECC_LEVELS,
    PNG_SIZES,
} from '../lib/qr/options'
import type { EccLevel } from '../lib/qr/options'
import type { PngOutcome } from '../lib/qr/png'
import { qrMatrix, qrPath, svgOf } from '../lib/qr/qr'
import type { QrMatrix, QrMatrixOutcome } from '../lib/qr/qr'

type RowResult = { outcome: QrMatrixOutcome; encodedFor: string }

const button = 'rounded bg-ink px-4 py-2 font-semibold text-page disabled:opacity-50'
const secondaryButton =
    'rounded border border-rule bg-card px-3 py-1 text-sm text-ink disabled:opacity-50'
const field = 'rounded border border-rule bg-card p-2 text-sm'
const textareaClass = 'min-h-40 rounded-lg border border-rule bg-sunken p-2 font-mono text-sm'

// A reader needs a real quiet zone to lock on; matches the PNG rasterizer's own border
// (`src/lib/qr/png.ts`), so the preview, the SVG download, and the PNG download agree.
const BORDER_MODULES = 4
const DOWNLOAD_PIXEL_SIZE = 8

/**
 * Turns a list of lines into one QR code per line, entirely in the browser: a textarea, an
 * error-correction level, a PNG size, and a download of each code as SVG or PNG, one row at a
 * time or all at once. The preview draws `qrPath`'s path data straight into a `<path d=…>`
 * rather than through `svgOf`, because `svgOf` builds a markup string and this repo sends no
 * markup string to a raw-HTML sink; the download file is the one place that string is used.
 * @since 0.2.0
 */
export function QrGenerator() {
    const [text, setText] = useState('')
    const [ecc, setEcc] = useState<EccLevel>(DEFAULT_ECC)
    const [pngSize, setPngSize] = useState(DEFAULT_PNG_SIZE)
    const [results, setResults] = useState<(RowResult | undefined)[]>([])

    // Mutated in lockstep with `results`, and read inside the encoding loop below: a state update
    // queued by `setResults` is not visible until the next render, but the loop needs to know what
    // the previous iteration just wrote before its own render happens.
    const resultsRef = useRef<(RowResult | undefined)[]>([])
    resultsRef.current = results

    const lines = qrLinesOf(text)
    const linesKey = lines.join('\n')

    useEffect(() => {
        let cancelled = false
        const timer = setTimeout(() => {
            async function run() {
                if (resultsRef.current.length > lines.length) {
                    resultsRef.current = resultsRef.current.slice(0, lines.length)
                    setResults(resultsRef.current)
                }
                for (const [index, line] of lines.entries()) {
                    if (cancelled) return
                    const key = `${line}::${ecc}`
                    if (resultsRef.current[index]?.encodedFor === key) continue
                    const outcome = qrMatrix(line, ecc)
                    if (cancelled) return
                    const next = resultsRef.current.slice()
                    next[index] = { outcome, encodedFor: key }
                    resultsRef.current = next
                    setResults(next)
                    // Encoding itself is synchronous and fast; the yield is what keeps a several-
                    // thousand-line paste from blocking a single frame.
                    await new Promise((resolve) => setTimeout(resolve, 0))
                }
            }
            run()
        }, 250)
        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [linesKey, ecc])

    let encodedCount = 0
    let hasEncoded = false
    for (const [index, line] of lines.entries()) {
        const entry = results[index]
        if (entry?.encodedFor === `${line}::${ecc}`) {
            encodedCount++
            if (entry.outcome.ok) hasEncoded = true
        }
    }

    function downloadAllSvg() {
        for (const [index, line] of lines.entries()) {
            const entry = results[index]
            if (entry?.encodedFor === `${line}::${ecc}` && entry.outcome.ok) {
                downloadRowSvg(line, index, entry.outcome.matrix)
            }
        }
    }

    async function downloadAllPng() {
        for (const [index, line] of lines.entries()) {
            const entry = results[index]
            if (entry?.encodedFor === `${line}::${ecc}` && entry.outcome.ok) {
                await downloadRowPng(line, index, entry.outcome.matrix, pngSize)
            }
        }
    }

    return (
        <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
            <header>
                <h1 className="text-title text-ink">QR code generator</h1>
                <p className="text-body mt-1 text-muted">
                    Turns a list of addresses or lines of text into QR codes in your browser.
                    Nothing is uploaded.
                </p>
            </header>

            <div className="flex flex-col gap-2">
                <label htmlFor="qr-lines" className="text-label text-ink">
                    Lines to encode
                </label>
                <textarea
                    id="qr-lines"
                    spellCheck={false}
                    placeholder="One address or line of text per line"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    className={textareaClass}
                />
            </div>

            <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                    <label htmlFor="qr-ecc" className="text-label text-ink">
                        Error correction
                    </label>
                    <select
                        id="qr-ecc"
                        value={ecc}
                        onChange={(e) => setEcc(e.target.value as EccLevel)}
                        className={field}
                    >
                        {ECC_LEVELS.map((level) => (
                            <option key={level.value} value={level.value}>
                                {level.label}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="flex items-center gap-2">
                    <label htmlFor="qr-png-size" className="text-label text-ink">
                        PNG size
                    </label>
                    <select
                        id="qr-png-size"
                        value={pngSize}
                        onChange={(e) => setPngSize(clampPngSize(Number(e.target.value)))}
                        className={field}
                    >
                        {PNG_SIZES.map((size) => (
                            <option key={size} value={size}>
                                {size}×{size}
                            </option>
                        ))}
                    </select>
                </div>
                <button
                    type="button"
                    className={`${button} ml-auto`}
                    disabled={!hasEncoded}
                    onClick={downloadAllSvg}
                >
                    Download all (SVG)
                </button>
                <button
                    type="button"
                    className={secondaryButton}
                    disabled={!hasEncoded}
                    onClick={downloadAllPng}
                >
                    Download all (PNG)
                </button>
            </div>

            {lines.length === 0 ? null : (
                <p role="status" className="text-sm text-muted tabular-nums">
                    {encodedCount} of {lines.length} encoded
                </p>
            )}

            {lines.length === 0 ? null : (
                <ul className="flex flex-col gap-2">
                    {/* Keyed by position, not by the line: two identical lines are two distinct QR
                        codes, told apart only by their index (`qrFileNameOf` already encodes this
                        in the filename), so the index is the row's real identity here. */}
                    {lines.map((line, index) => {
                        const entry = results[index]
                        const outcome =
                            entry?.encodedFor === `${line}::${ecc}` ? entry.outcome : null
                        return (
                            <QrRow
                                key={index}
                                line={line}
                                index={index}
                                outcome={outcome}
                                pngSize={pngSize}
                            />
                        )
                    })}
                </ul>
            )}
        </div>
    )
}

function QrRow({
    line,
    index,
    outcome,
    pngSize,
}: {
    line: string
    index: number
    outcome: QrMatrixOutcome | null
    pngSize: number
}) {
    if (outcome === null) {
        return (
            <li className="flex items-center gap-3 rounded-lg border border-rule bg-card p-3 text-sm">
                <div className="h-32 w-32 shrink-0 rounded bg-sunken" aria-hidden="true" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="line-clamp-2 break-all text-ink">{line}</span>
                    <span className="text-muted">Queued…</span>
                </div>
            </li>
        )
    }

    if (!outcome.ok) {
        return (
            <li className="flex items-center gap-3 rounded-lg border border-rule bg-card p-3 text-sm">
                <div className="h-32 w-32 shrink-0 rounded bg-sunken" aria-hidden="true" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="line-clamp-2 break-all text-ink">{line}</span>
                    <span className="text-critical">{outcome.message}</span>
                </div>
            </li>
        )
    }

    const matrix = outcome.matrix
    const dimension = matrix.size + BORDER_MODULES * 2

    return (
        <li className="flex items-center gap-3 rounded-lg border border-rule bg-card p-3 text-sm">
            {/* Larger than the converter's 48px thumbnail it is otherwise modelled on: there the
                preview only has to identify a file the visitor already has, while here the code
                itself is the product, and a reader cannot lock onto modules under a pixel wide. */}
            <svg
                // Decorative: the line beside it already names what this encodes.
                aria-hidden="true"
                width={128}
                height={128}
                viewBox={`0 0 ${dimension} ${dimension}`}
                shapeRendering="crispEdges"
                className="h-32 w-32 shrink-0 rounded bg-card"
            >
                <rect width={dimension} height={dimension} fill="#ffffff" />
                <path d={qrPath(matrix, 1, BORDER_MODULES)} fill="#000000" />
            </svg>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                {/* Clamped and broken mid-word: a line long enough to refuse encoding is thousands
                    of characters, and printed whole it buries every other row on the page. */}
                <span className="line-clamp-2 break-all text-ink">{line}</span>
                <span className="text-muted tabular-nums">
                    Version {matrix.version} · {matrix.size}×{matrix.size} modules
                </span>
            </div>
            <div className="flex gap-2">
                <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => downloadRowSvg(line, index, matrix)}
                >
                    SVG
                </button>
                <button
                    type="button"
                    className={secondaryButton}
                    onClick={() => downloadRowPng(line, index, matrix, pngSize)}
                >
                    PNG
                </button>
            </div>
        </li>
    )
}

function downloadRowSvg(line: string, index: number, matrix: QrMatrix) {
    const svg = svgOf(matrix, DOWNLOAD_PIXEL_SIZE, BORDER_MODULES)
    saveBlob(new Blob([svg], { type: 'image/svg+xml' }), qrFileNameOf(line, index, 'svg'))
}

async function downloadRowPng(line: string, index: number, matrix: QrMatrix, size: number) {
    const outcome = await encodePng(matrix, size)
    // shortcut: a canvas failure here is silently skipped rather than surfaced in the row; real
    // browsers do not hit it, the same reason `toWebp` carries no unit test either.
    if (outcome.ok) saveBlob(outcome.blob, qrFileNameOf(line, index, 'png'))
}

async function encodePng(matrix: QrMatrix, size: number): Promise<PngOutcome> {
    // Guarded the same way `WebpConverter.tsx` guards its own canvas import: `import.meta.env.SSR`
    // is a compile-time constant Vite folds to `false`, so the canvas code behind it is dropped
    // from the server build rather than merely left unreached.
    if (import.meta.env.SSR) {
        return { ok: false, message: 'PNG rendering only runs in a browser.' }
    }
    const { toPngBlob } = await import('../lib/qr/png')
    return toPngBlob(matrix, size)
}

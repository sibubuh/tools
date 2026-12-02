import { useState } from 'react'
import { getReport } from '../server/scan'

type Format = 'md' | 'json'

/**
 * Two buttons that save the scan's findings as a file. The file is made on the server at the click,
 * from the held result, and saved through a Blob the browser releases after the download starts.
 * @since 0.1.0
 */
export function ReportDownload({ scanId }: { scanId: string }) {
    const [pending, setPending] = useState<Format | null>(null)
    const [failed, setFailed] = useState(false)

    async function download(format: Format) {
        setPending(format)
        setFailed(false)
        try {
            const report = await getReport({ data: { id: scanId, format } })
            if (report === null) {
                setFailed(true)
                return
            }
            const url = URL.createObjectURL(new Blob([report.body], { type: report.type }))
            const link = document.createElement('a')
            link.href = url
            link.download = report.filename
            link.click()
            setTimeout(() => URL.revokeObjectURL(url), 1000)
        } catch {
            setFailed(true)
        } finally {
            setPending(null)
        }
    }

    const button =
        'rounded border border-rule bg-card px-3 py-1 text-sm text-ink disabled:opacity-50'
    return (
        <div className="flex flex-wrap items-center gap-2">
            <button
                type="button"
                className={button}
                disabled={pending !== null}
                onClick={() => download('md')}
            >
                {pending === 'md' ? 'Preparing…' : 'Download Markdown'}
            </button>
            <button
                type="button"
                className={button}
                disabled={pending !== null}
                onClick={() => download('json')}
            >
                {pending === 'json' ? 'Preparing…' : 'Download JSON'}
            </button>
            {failed ? (
                <span className="text-sm text-muted" role="alert">
                    The report could not be made. The scan may have expired.
                </span>
            ) : null}
        </div>
    )
}

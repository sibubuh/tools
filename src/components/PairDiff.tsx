import { DIFF_WORD_CAP, type DiffSegment } from '../lib/compare/content'

// Added text is underlined and removed text is struck through, so the change reads without colour
// (see the token set in styles.css). The diff is inline: one text, with changes marked in place.
/**
 * The word diff of one pair, inline. Segments are text children, never markup.
 * @since 0.1.0
 */
export function PairDiff({ segments, truncated }: { segments: DiffSegment[]; truncated: boolean }) {
    if (segments.length === 0) return <p className="text-sm text-muted">Neither page has text.</p>
    return (
        <div className="flex flex-col gap-2">
            {truncated ? (
                <p className="text-sm text-muted">
                    One page is longer than {DIFF_WORD_CAP.toLocaleString('en-US')} words. The diff
                    and the similarity read only its start, so the rest of that page is not
                    compared.
                </p>
            ) : null}
            <div className="whitespace-pre-wrap break-words rounded bg-sunken p-4 font-mono text-sm leading-relaxed text-ink">
                {segments.map((segment, index) => (
                    <span
                        // Segments never reorder: the diff is read once, top to bottom.
                        key={`${index}-${segment.kind}`}
                        className={
                            segment.kind === 'added'
                                ? 'underline text-added'
                                : segment.kind === 'removed'
                                  ? 'line-through text-removed'
                                  : undefined
                        }
                    >
                        {segment.text}
                    </span>
                ))}
            </div>
        </div>
    )
}

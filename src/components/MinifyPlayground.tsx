import type { ChangeEvent } from 'react'
import { useEffect, useState } from 'react'
import {
    DEFAULT_MINIFY_LANGUAGE,
    MINIFY_LANGUAGES,
    isMinifySample,
    minifyLanguageById,
    minifySampleOf,
} from '../lib/minify/languages'
import type { MinifyLanguageId } from '../lib/minify/languages'
import { DEFAULT_MINIFY_VALUES, minifyDefaultLabel, minifyOptionsFor } from '../lib/minify/options'
import type { MinifyOption, MinifyOptionGroup, MinifyOptionValues } from '../lib/minify/options'
import { decodeMinifyShare, encodeMinifyShare } from '../lib/minify/share'
import { byteLength, gzipLength } from '../lib/minify/size'
import { savingPercent } from '../lib/size'

const OPTION_GROUPS: MinifyOptionGroup[] = ['minify', 'output']

const GROUP_LABEL: Record<MinifyOptionGroup, string> = {
    minify: 'Minify',
    output: 'Output',
}

const button = 'rounded bg-ink px-4 py-2 font-semibold text-page disabled:opacity-50'
const secondaryButton =
    'rounded border border-rule bg-card px-3 py-1 text-sm text-ink disabled:opacity-50'
const field = 'rounded border border-rule bg-card p-2 font-mono text-sm'
// rounded-lg, not rounded-xl: a dense monospace block reads wrong at the full card radius.
const pane = 'min-h-96 rounded-lg border border-rule bg-sunken p-2 font-mono text-sm'
const paneLabel = 'text-heading text-ink'

/**
 * esbuild's WebAssembly build, minifying source pasted in the browser. No server function and no
 * store: the source, the language, and the options live in React state, and the share link is the
 * URL hash, so nothing the visitor types ever reaches the network.
 * @since 0.2.0
 */
export function MinifyPlayground() {
    const [language, setLanguage] = useState<MinifyLanguageId>(DEFAULT_MINIFY_LANGUAGE)
    const [values, setValues] = useState<MinifyOptionValues>(DEFAULT_MINIFY_VALUES)
    const [source, setSource] = useState(minifySampleOf(DEFAULT_MINIFY_LANGUAGE))
    const [output, setOutput] = useState('')
    const [minifyError, setMinifyError] = useState<string | null>(null)
    const [minifying, setMinifying] = useState(true)
    const [gzipBytes, setGzipBytes] = useState<number | null>(null)
    const [copyNotice, setCopyNotice] = useState<'output' | 'link' | 'failed' | null>(null)

    useEffect(() => {
        // `location` exists only in the browser; this route also server-renders, where reading it
        // during render (rather than inside an effect) would crash the SSR pass.
        const decoded = decodeMinifyShare(location.hash.slice(1))
        if (!decoded) return
        setLanguage(decoded.language)
        setValues(decoded.values)
        setSource(decoded.source)
    }, [])

    useEffect(() => {
        // Minifying is an async side effect (a dynamic import, a WebAssembly start-up, and a
        // parse), not a value derivable during render. Debounced so a fast typist does not queue
        // a run per keystroke, and cancellable so a superseded run never overwrites a later one.
        let cancelled = false
        // A copy notice describes the output as it was when the button was pressed; the edit that
        // triggered this run makes it stale, so it goes before the new run starts.
        setCopyNotice(null)
        setMinifying(true)
        const timer = setTimeout(() => {
            // The `import.meta.env.SSR` check is not a runtime guard — an effect never runs during
            // server rendering anyway — it is a compile-time constant Vite folds to `false` here,
            // so its dead branch, the dynamic import and the 14 MB WebAssembly binary behind it,
            // is dropped from the server build rather than merely left unreached. Without it, the
            // bundler still discovers the import while building the SSR graph and inlines it.
            if (import.meta.env.SSR) return
            import('../lib/minify/minify').then(({ minifySource }) =>
                minifySource(source, language, values).then(async (result) => {
                    if (cancelled) return
                    setMinifying(false)
                    if (!result.ok) {
                        // The last good output stays on screen: blanking it on every half-typed
                        // keystroke would make the minifier unusable while still mid-edit.
                        setMinifyError(result.message)
                        return
                    }
                    setOutput(result.code)
                    setMinifyError(null)
                    const gzipped = await gzipLength(result.code)
                    if (!cancelled) setGzipBytes(gzipped)
                }),
            )
        }, 250)
        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [source, language, values])

    async function copyOutput() {
        try {
            await navigator.clipboard.writeText(output)
            setCopyNotice('output')
        } catch {
            setCopyNotice('failed')
        }
    }

    async function copyLink() {
        location.hash = encodeMinifyShare({ language, values, source })
        try {
            await navigator.clipboard.writeText(location.href)
            setCopyNotice('link')
        } catch {
            setCopyNotice('failed')
        }
    }

    function reset() {
        setLanguage(DEFAULT_MINIFY_LANGUAGE)
        setValues(DEFAULT_MINIFY_VALUES)
        setSource(minifySampleOf(DEFAULT_MINIFY_LANGUAGE))
        setGzipBytes(null)
        setCopyNotice(null)
        history.replaceState(null, '', location.pathname + location.search)
    }

    // Swapping the source unconditionally would delete a visitor's pasted code the moment they
    // corrected the language picker — the single most common reason to touch this control — so the
    // sample is replaced only while the pane still holds a catalogue sample or nothing at all.
    function onLanguageChange(e: ChangeEvent<HTMLSelectElement>) {
        const next = minifyLanguageById(e.target.value)?.id ?? language
        setSource((previous) => sourceForMinifyLanguage(previous, next))
        setLanguage(next)
    }

    function onOptionChange(option: MinifyOption, raw: string) {
        setValues((previous) => nextMinifyValues(previous, option, raw))
    }

    const activeOptions = minifyOptionsFor(language)
    const sourceBytes = byteLength(source)
    const outputBytes = byteLength(output)

    return (
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
            <header>
                <h1 className="text-title text-ink">Minifier</h1>
                <p className="text-body mt-1 text-muted">
                    Minifies in your browser. Nothing is uploaded.
                </p>
            </header>

            <div className="flex flex-wrap items-center gap-2">
                <select
                    aria-label="Language"
                    value={language}
                    onChange={onLanguageChange}
                    className={field}
                >
                    {MINIFY_LANGUAGES.map((lang) => (
                        <option key={lang.id} value={lang.id}>
                            {lang.label}
                        </option>
                    ))}
                </select>
                <button
                    type="button"
                    className={button}
                    disabled={output === ''}
                    onClick={copyOutput}
                >
                    Copy output
                </button>
                <button type="button" className={secondaryButton} onClick={copyLink}>
                    Copy link
                </button>
                <button type="button" className={`${secondaryButton} ml-auto`} onClick={reset}>
                    Reset
                </button>
            </div>

            {minifyError ? (
                <p role="alert" className="rounded bg-critical-surface p-3 text-sm text-critical">
                    {minifyError}
                </p>
            ) : null}

            {copyNotice === 'failed' ? (
                <p role="alert" className="rounded bg-critical-surface p-3 text-sm text-critical">
                    The clipboard could not be written to. Select the text and copy it by hand.
                </p>
            ) : copyNotice ? (
                <p role="status" className="text-sm text-muted">
                    {copyNotice === 'output'
                        ? 'Minified output copied to the clipboard.'
                        : 'Link copied to the clipboard.'}
                </p>
            ) : null}

            {/* Deliberately not a live region: it changes on every keystroke, and a byte count
                announced each time the typist pauses would bury the rest of the page. */}
            {source.trim() === '' || output === '' ? null : (
                <p className="text-sm text-muted tabular-nums">
                    Original {bytes(sourceBytes)} · Minified {bytes(outputBytes)} ·{' '}
                    {savingPercent(sourceBytes, outputBytes)}% smaller
                    {gzipBytes === null ? null : ` · gzip ${bytes(gzipBytes)}`}
                </p>
            )}

            <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-2">
                    <h2 id="minify-source-label" className={paneLabel}>
                        Source
                    </h2>
                    <textarea
                        aria-labelledby="minify-source-label"
                        spellCheck={false}
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                        className={pane}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <div className="flex items-baseline gap-2">
                        <h2 id="minify-output-label" className={paneLabel}>
                            Minified output
                        </h2>
                        {/* The last good output stays on screen while a new one is prepared, so
                            without this the pane silently shows a result for options or a language
                            the visitor has already moved on from. */}
                        {minifying && output !== '' ? (
                            <span role="status" className="text-sm text-muted">
                                Minifying…
                            </span>
                        ) : null}
                    </div>
                    <section
                        aria-labelledby="minify-output-label"
                        className={`${pane} overflow-auto`}
                    >
                        {source.trim() === '' ? (
                            <p className="text-sm text-muted">
                                Nothing to minify. Add some source and the result appears here.
                            </p>
                        ) : output === '' && !minifyError ? (
                            <p className="text-sm text-muted">Minifying…</p>
                        ) : (
                            <pre className="whitespace-pre-wrap break-words">{output}</pre>
                        )}
                    </section>
                </div>
            </div>

            {/* items-start: without it a grid row stretches every fieldset to the tallest one, so
                a group with two options renders as a box of empty space next to one with three. */}
            <div className="grid items-start gap-4 sm:grid-cols-2">
                {OPTION_GROUPS.map((group) => {
                    const groupOptions = activeOptions.filter((option) => option.group === group)
                    if (groupOptions.length === 0) return null
                    return (
                        <fieldset
                            key={group}
                            // Each option is itself a pair — its label row and its control — so the
                            // space between two options has to beat the space inside one, or the
                            // group reads as one ladder of interchangeable rows.
                            className="flex flex-col gap-4 rounded-xl border border-rule bg-card p-3 shadow-card"
                        >
                            <legend className="text-heading text-ink">{GROUP_LABEL[group]}</legend>
                            {groupOptions.map((option) => (
                                <OptionField
                                    key={option.key}
                                    option={option}
                                    value={values[option.key]}
                                    onChange={(raw) => onOptionChange(option, raw)}
                                />
                            ))}
                        </fieldset>
                    )
                })}
            </div>
        </div>
    )
}

// The locale is pinned rather than read from the browser: the server renders this page too, and a
// figure grouped one way on the server and another in the client is a hydration mismatch.
const BYTES = new Intl.NumberFormat('en-US')

function bytes(count: number): string {
    return `${BYTES.format(count)} B`
}

function OptionField({
    option,
    value,
    onChange,
}: {
    option: MinifyOption
    value: string | boolean
    onChange: (raw: string) => void
}) {
    const id = `minify-option-${option.key}`
    if (option.kind === 'bool') {
        return (
            <label htmlFor={id} className="text-label flex items-center gap-2 text-ink">
                <input
                    id={id}
                    type="checkbox"
                    checked={value === true}
                    onChange={(e) => onChange(e.target.checked ? 'true' : 'false')}
                />
                {option.label}
                <span className="ml-auto text-muted">default {minifyDefaultLabel(option)}</span>
            </label>
        )
    }
    return (
        <label htmlFor={id} className="flex flex-col gap-1 text-sm text-ink">
            <span className="flex items-baseline justify-between gap-2">
                {option.label}
                <span className="text-muted">default {minifyDefaultLabel(option)}</span>
            </span>
            <select
                id={id}
                value={String(value)}
                onChange={(e) => onChange(e.target.value)}
                className={field}
            >
                {option.choices.map((choice) => (
                    <option key={choice.value} value={choice.value}>
                        {choice.value === option.fallback
                            ? `${choice.label} (default)`
                            : choice.label}
                    </option>
                ))}
            </select>
        </label>
    )
}

/**
 * Decides what the Source pane holds after the picker is changed to `next`: the new language's own
 * sample when `previous` is still a catalogue sample or blank, `previous` untouched otherwise.
 * @since 0.2.0
 */
export function sourceForMinifyLanguage(previous: string, next: MinifyLanguageId): string {
    return isMinifySample(previous) || previous.trim() === '' ? minifySampleOf(next) : previous
}

/**
 * Coerces one option field's raw input to the option's own type, keeping the previous value when
 * the raw string is neither of a boolean's two words nor one of a choice's own values — the same
 * rule a share link follows, so a control and a link can never disagree about what is valid.
 * @since 0.2.0
 */
export function nextMinifyValues(
    values: MinifyOptionValues,
    option: MinifyOption,
    raw: string,
): MinifyOptionValues {
    switch (option.kind) {
        case 'bool': {
            if (raw !== 'true' && raw !== 'false') return values
            return { ...values, [option.key]: raw === 'true' }
        }
        case 'choice': {
            if (!option.choices.some((choice) => choice.value === raw)) return values
            return { ...values, [option.key]: raw }
        }
    }
}

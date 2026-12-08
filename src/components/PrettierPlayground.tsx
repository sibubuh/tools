import type { ChangeEvent } from 'react'
import { useEffect, useState } from 'react'
import {
    DEFAULT_LANGUAGE,
    LANGUAGES,
    isSample,
    languageById,
    sampleOf,
} from '../lib/prettier/languages'
import type { LanguageId } from '../lib/prettier/languages'
import {
    DEFAULT_OPTION_VALUES,
    type OptionGroup,
    defaultLabel,
    optionsFor,
} from '../lib/prettier/options'
import type { OptionValues, PlaygroundOption } from '../lib/prettier/options'
import { decodeShare, encodeShare, isShareLinkLong } from '../lib/prettier/share'

const OPTION_GROUPS: OptionGroup[] = ['global', 'javascript', 'markup', 'experimental']

const GROUP_LABEL: Record<OptionGroup, string> = {
    global: 'Global',
    javascript: 'JavaScript',
    markup: 'Markup',
    experimental: 'Experimental',
}

const button = 'rounded bg-ink px-4 py-2 font-semibold text-page disabled:opacity-50'
const secondaryButton =
    'rounded border border-rule bg-card px-3 py-1 text-sm text-ink disabled:opacity-50'
const field = 'rounded border border-rule bg-card p-2 font-mono text-sm'
// rounded-lg, not rounded-xl: a dense monospace block reads wrong at the full card radius.
const pane = 'min-h-96 rounded-lg border border-rule bg-sunken p-2 font-mono text-sm'
const paneLabel = 'text-heading text-ink'

/**
 * Prettier's standalone build, formatting source pasted in the browser. No server function and no
 * store: the source, the language, and the options live in React state, and the share link is the
 * URL hash, so nothing the visitor types ever reaches the network.
 * @since 0.2.0
 */
export function PrettierPlayground() {
    const [language, setLanguage] = useState<LanguageId>(DEFAULT_LANGUAGE)
    const [values, setValues] = useState<OptionValues>(DEFAULT_OPTION_VALUES)
    const [source, setSource] = useState(sampleOf(DEFAULT_LANGUAGE))
    const [output, setOutput] = useState('')
    const [formatError, setFormatError] = useState<string | null>(null)
    const [formatting, setFormatting] = useState(true)
    const [shareWarning, setShareWarning] = useState(false)
    const [copyNotice, setCopyNotice] = useState<'output' | 'link' | 'failed' | null>(null)

    useEffect(() => {
        // `location` exists only in the browser; this route also server-renders, where reading it
        // during render (rather than inside an effect) would crash the SSR pass.
        const decoded = decodeShare(location.hash.slice(1))
        if (!decoded) return
        setLanguage(decoded.language)
        setValues(decoded.values)
        setSource(decoded.source)
    }, [])

    useEffect(() => {
        // The one legitimate effect here: formatting is an async side effect (a dynamic import and
        // a parse), not a value derivable during render. Debounced so a fast typist does not queue
        // a format per keystroke, and cancellable so a superseded run never overwrites a later one.
        let cancelled = false
        // A copy notice describes the output as it was when the button was pressed; the edit that
        // triggered this run makes it stale, so it goes before the new run starts.
        setCopyNotice(null)
        setFormatting(true)
        const timer = setTimeout(() => {
            // The `import.meta.env.SSR` check is not a runtime guard — an effect never runs during
            // server rendering anyway — it is a compile-time constant Vite folds to `false` here,
            // so its dead branch, the dynamic import and every parser it would pull in, is dropped
            // from the server build rather than merely left unreached. Without it, the bundler
            // still discovers the import while building the SSR graph and ships the chunk anyway.
            if (import.meta.env.SSR) return
            import('../lib/prettier/format').then(({ formatSource }) =>
                formatSource(source, language, values).then((result) => {
                    if (cancelled) return
                    setFormatting(false)
                    if (result.ok) {
                        setOutput(result.code)
                        setFormatError(null)
                    } else {
                        // The last good output stays on screen: blanking it on every half-typed
                        // keystroke would make the formatter unusable while still mid-edit.
                        setFormatError(result.message)
                    }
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
        const encoded = encodeShare({ language, values, source })
        location.hash = encoded
        setShareWarning(isShareLinkLong(encoded))
        try {
            await navigator.clipboard.writeText(location.href)
            setCopyNotice('link')
        } catch {
            setCopyNotice('failed')
        }
    }

    function reset() {
        setLanguage(DEFAULT_LANGUAGE)
        setValues(DEFAULT_OPTION_VALUES)
        setSource(sampleOf(DEFAULT_LANGUAGE))
        setShareWarning(false)
        setCopyNotice(null)
        history.replaceState(null, '', location.pathname + location.search)
    }

    // Swapping the source unconditionally would delete a visitor's pasted code the moment they
    // corrected the language picker — the single most common reason to touch this control — so the
    // sample is replaced only while the pane still holds a catalogue sample or nothing at all.
    function onLanguageChange(e: ChangeEvent<HTMLSelectElement>) {
        const next = languageById(e.target.value)?.id ?? language
        setSource((previous) => sourceForLanguage(previous, next))
        setLanguage(next)
    }

    function onOptionChange(option: PlaygroundOption, raw: string) {
        setValues((previous) => nextValues(previous, option, raw))
    }

    const activeOptions = optionsFor(language)

    return (
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
            <header>
                <h1 className="text-title text-ink">Prettier playground</h1>
                <p className="text-body mt-1 text-muted">
                    Formats in your browser. Nothing is uploaded.
                </p>
            </header>

            <div className="flex flex-wrap items-center gap-2">
                <select
                    aria-label="Language"
                    value={language}
                    onChange={onLanguageChange}
                    className={field}
                >
                    {LANGUAGES.map((lang) => (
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

            {formatError ? (
                <p role="alert" className="rounded bg-critical-surface p-3 text-sm text-critical">
                    {formatError}
                </p>
            ) : null}

            {copyNotice === 'failed' ? (
                <p role="alert" className="rounded bg-critical-surface p-3 text-sm text-critical">
                    The clipboard could not be written to. Select the text and copy it by hand.
                </p>
            ) : copyNotice ? (
                <p role="status" className="text-sm text-muted">
                    {copyNotice === 'output'
                        ? 'Formatted output copied to the clipboard.'
                        : 'Link copied to the clipboard.'}
                </p>
            ) : null}

            {shareWarning ? (
                <p className="text-sm text-muted">
                    This link is long and may be truncated by some chat clients or shorteners.
                </p>
            ) : null}

            <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-2">
                    <h2 id="prettier-source-label" className={paneLabel}>
                        Source
                    </h2>
                    <textarea
                        aria-labelledby="prettier-source-label"
                        spellCheck={false}
                        value={source}
                        onChange={(e) => setSource(e.target.value)}
                        className={pane}
                    />
                </div>
                <div className="flex flex-col gap-2">
                    <div className="flex items-baseline gap-2">
                        <h2 id="prettier-output-label" className={paneLabel}>
                            Formatted output
                        </h2>
                        {/* The last good output stays on screen while a new one is prepared, so
                            without this the pane silently shows a result for options or a language
                            the visitor has already moved on from. */}
                        {formatting && output !== '' ? (
                            <span role="status" className="text-sm text-muted">
                                Formatting…
                            </span>
                        ) : null}
                    </div>
                    <section
                        aria-labelledby="prettier-output-label"
                        className={`${pane} overflow-auto`}
                    >
                        {source.trim() === '' ? (
                            <p className="text-sm text-muted">
                                Nothing to format. Add some source and the result appears here.
                            </p>
                        ) : output === '' && !formatError ? (
                            <p className="text-sm text-muted">Formatting…</p>
                        ) : (
                            <pre className="whitespace-pre-wrap break-words">{output}</pre>
                        )}
                    </section>
                </div>
            </div>

            {/* items-start: without it a grid row stretches every fieldset to the tallest one, so
                a group with two options renders as a box of empty space next to one with nine. */}
            <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

function OptionField({
    option,
    value,
    onChange,
}: {
    option: PlaygroundOption
    value: string | number | boolean
    onChange: (raw: string) => void
}) {
    const id = `prettier-option-${option.key}`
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
                <span className="ml-auto text-muted">default {defaultLabel(option)}</span>
            </label>
        )
    }
    if (option.kind === 'int') {
        return (
            <label htmlFor={id} className="text-label flex flex-col gap-1 text-ink">
                <span className="flex items-baseline justify-between gap-2">
                    {option.label}
                    <span className="text-muted">default {defaultLabel(option)}</span>
                </span>
                <input
                    id={id}
                    type="number"
                    min={option.min}
                    max={option.max}
                    value={String(value)}
                    onChange={(e) => onChange(e.target.value)}
                    className={field}
                />
            </label>
        )
    }
    return (
        <label htmlFor={id} className="flex flex-col gap-1 text-sm text-ink">
            <span className="flex items-baseline justify-between gap-2">
                {option.label}
                <span className="text-muted">default {defaultLabel(option)}</span>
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
export function sourceForLanguage(previous: string, next: LanguageId): string {
    return isSample(previous) || previous.trim() === '' ? sampleOf(next) : previous
}

/**
 * Coerces one option field's raw input to the option's own type, keeping the previous value when
 * the raw string does not parse or an `int` falls outside its `min`/`max`. Never clamps — a share
 * link drops an out-of-range value for the same reason (`share.ts`): landing on a boundary nobody
 * chose is worse than ignoring the keystroke.
 * @since 0.2.0
 */
export function nextValues(
    values: OptionValues,
    option: PlaygroundOption,
    raw: string,
): OptionValues {
    switch (option.kind) {
        case 'int': {
            if (!/^-?\d+$/.test(raw)) return values
            const parsed = Number(raw)
            if (parsed < option.min || parsed > option.max) return values
            return { ...values, [option.key]: parsed }
        }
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
